"""Synchronizacja kids-library z Pixelem przez ADB i pobieranie raportów z telefonu."""

from __future__ import annotations

import argparse
from collections.abc import Iterable, Iterator
from datetime import datetime
import hashlib
import json
import os
from pathlib import Path
import re
import shlex
import shutil
import subprocess
import sys
import tempfile

from kids_analytics import _load_report_inputs, detect_telemetry_anomalies, format_anomalies_report
from kids_core import (
    DEFAULT_SERIAL,
    REMOTE_LIBRARY,
    REMOTE_STATE,
    SKIP_SYNC_NAMES,
    SYNC_MANIFEST,
    is_canonical_rel,
    load_manifest,
    run_cmd,
    safe_rel_path,
    validate_manifest,
)


def collect_sync_files(library_dir: Path, data: dict) -> dict[str, Path]:
    files: dict[str, Path] = {"library.json": (library_dir / "library.json").resolve()}

    def add_rel(rel: str | None) -> None:
        if not rel:
            return
        full = safe_rel_path(library_dir, rel)
        files[rel] = full

    for series in data.get("videos", []):
        add_rel(series.get("cover"))
        for ep in series.get("episodes", []):
            add_rel(ep.get("file"))
            add_rel(ep.get("thumb"))

    for story in data.get("audio", []):
        add_rel(story.get("cover"))
        for tr in story.get("tracks", []):
            add_rel(tr.get("file"))

    for item in data.get("music", []):
        if isinstance(item, str):
            add_rel(item)
        elif isinstance(item, dict):
            add_rel(item.get("file"))

    adv = data.get("adventure")
    if isinstance(adv, dict):
        add_rel(adv.get("icon"))

    root = library_dir.resolve()
    shared_dir = root / "games" / "_shared"
    if shared_dir.is_dir():
        for path in sorted(shared_dir.rglob("*")):
            if not path.is_file():
                continue
            if path.name in SKIP_SYNC_NAMES or any(part.startswith(".") for part in path.relative_to(shared_dir).parts):
                continue
            rel = path.resolve().relative_to(root).as_posix()
            files[rel] = path.resolve()
    for game in data.get("games", []):
        add_rel(game.get("icon"))
        entry_full = safe_rel_path(library_dir, game["entry"])
        game_dir = entry_full.parent
        # Dołącz wszystkie pliki z katalogu gry (js/css/obrazki/dźwięki).
        for path in sorted(game_dir.rglob("*")):
            if not path.is_file():
                continue
            if path.name in SKIP_SYNC_NAMES or any(part.startswith(".") for part in path.relative_to(game_dir).parts):
                continue
            rel = path.resolve().relative_to(root).as_posix()
            files[rel] = path.resolve()

    return files


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as fh:
        while chunk := fh.read(1024 * 1024):
            digest.update(chunk)
    return digest.hexdigest()


def compute_sync_plan(
    local_hashes: dict[str, str],
    remote_hashes: dict[str, str],
    remote_existing: set[str] | None = None,
) -> tuple[list[str], list[str]]:
    effective_remote = (
        {k: v for k, v in remote_hashes.items() if k in remote_existing}
        if remote_existing is not None
        else dict(remote_hashes)
    )
    to_push = sorted(k for k, v in local_hashes.items() if effective_remote.get(k) != v)
    known_remote = set(remote_hashes) | (remote_existing or set())
    to_delete = sorted(
        k for k in known_remote if k not in local_hashes and Path(k).name not in SKIP_SYNC_NAMES
    )
    return to_push, to_delete


def merge_jsonl_lines(existing_text: str, incoming_text: str) -> str:
    seen: set[str] = set()
    merged: list[str] = []
    for raw in existing_text.splitlines() + incoming_text.splitlines():
        line = raw.strip()
        if not line or line in seen:
            continue
        seen.add(line)
        merged.append(line)
    return ("\n".join(merged) + "\n") if merged else ""


# --- ADB ---


def parse_adb_devices(output: str) -> list[tuple[str, str]]:
    devices: list[tuple[str, str]] = []
    for line in output.splitlines()[1:]:
        parts = line.split()
        if len(parts) >= 2:
            devices.append((parts[0], parts[1]))
    return devices


def parse_mdns_endpoint(output: str, serial: str = "") -> str | None:
    prefix = f"adb-{serial}-" if serial else "adb-"
    endpoints: list[str] = []
    for line in output.splitlines():
        parts = line.split()
        if len(parts) >= 3 and parts[0].startswith(prefix) and parts[1] == "_adb-tls-connect._tcp":
            if serial:
                return parts[2]
            endpoints.append(parts[2])
    return endpoints[0] if len(endpoints) == 1 else None


def resolve_adb_target(serial: str = DEFAULT_SERIAL) -> str:
    forced = os.environ.get("KIDS_ADB_SERIAL")
    if forced:
        return forced

    serial = (serial or os.environ.get("KIDS_SERIAL", "")).strip()
    devices = parse_adb_devices(run_cmd(["adb", "devices"]).stdout)
    online = [dev for dev, state in devices if state == "device"]

    if not serial:
        if len(online) == 1:
            return online[0]
        mdns = run_cmd(["adb", "mdns", "services"], check=False)
        endpoint = parse_mdns_endpoint(mdns.stdout, "") if mdns.returncode == 0 else None
        if endpoint:
            if endpoint in online:
                return endpoint
            conn = run_cmd(["adb", "connect", endpoint], check=False)
            if conn.returncode == 0 and ("connected to" in conn.stdout or "already connected" in conn.stdout):
                return endpoint
        raise RuntimeError(
            "Nie znaleziono jednoznacznego urządzenia ADB. "
            "Podłącz telefon przez USB/Wi-Fi mDNS albo ustaw KIDS_SERIAL (np. w ~/.config/misiofon/env)."
        )

    if serial in online:
        return serial

    mdns = run_cmd(["adb", "mdns", "services"], check=False)
    endpoint = parse_mdns_endpoint(mdns.stdout, serial) if mdns.returncode == 0 else None
    if endpoint:
        if endpoint in online:
            return endpoint
        conn = run_cmd(["adb", "connect", endpoint], check=False)
        if conn.returncode == 0 and ("connected to" in conn.stdout or "already connected" in conn.stdout):
            return endpoint

    for dev in online:
        prop = run_cmd(["adb", "-s", dev, "shell", "getprop", "ro.serialno"], check=False)
        if prop.returncode == 0 and prop.stdout.strip() == serial:
            return dev

    raise RuntimeError(
        f"Nie znaleziono urządzenia ({serial}) ani po USB, ani przez Wi-Fi mDNS. "
        "Sprawdź, czy telefon jest włączony w domowej sieci Wi-Fi lub podpięty kablem."
    )


def adb_run(target: str, *args: str, check: bool = True, capture: bool = True) -> subprocess.CompletedProcess[str]:
    return run_cmd(["adb", "-s", target, *args], check=check, capture=capture)


MAX_SHELL_ITEMS = 100
MAX_SHELL_CHARS = 8000


def chunk_shell_args(
    paths: Iterable[str], max_items: int = MAX_SHELL_ITEMS, max_chars: int = MAX_SHELL_CHARS
) -> Iterator[list[str]]:
    """Dzieli ścieżki na paczki do jednego polecenia. max_chars liczy argumenty po shlex.quote i spacje między nimi.

    Pojedyncza ścieżka dłuższa niż max_chars trafia do osobnej paczki.
    """
    chunk: list[str] = []
    used = 0
    for path in paths:
        size = len(shlex.quote(path))
        if chunk and (len(chunk) >= max_items or used + 1 + size > max_chars):
            yield chunk
            chunk, used = [], 0
        used += size + (1 if chunk else 0)
        chunk.append(path)
    if chunk:
        yield chunk


def adb_shell_batched(target: str, command: str, paths: Iterable[str]) -> None:
    """Wykonuje polecenie na wielu ścieżkach w paczkach, żeby nie przekroczyć limitu długości adb shell."""
    for chunk in chunk_shell_args(paths, max_chars=MAX_SHELL_CHARS - len(command) - 1):
        adb_run(target, "shell", f"{command} " + " ".join(shlex.quote(p) for p in chunk))


def cmd_adb_target(args: argparse.Namespace) -> int:
    try:
        print(resolve_adb_target(args.serial))
        return 0
    except RuntimeError as exc:
        print(str(exc), file=sys.stderr)
        return 1


def played_games(progress: dict) -> int:
    return sum(1 for meta in progress.get("rotation", {}).get("games", {}).values() if meta.get("sessions"))


def keep_richer_progress(reports_dir: Path, incoming: dict) -> None:
    """Po ponownej instalacji telefon ma pusty postęp. Zanim zastąpi zapis z laptopa, odkłada go do folderu z datą."""
    current = reports_dir / "progress.json"
    try:
        before = played_games(json.loads(current.read_text(encoding="utf-8")))
    except (FileNotFoundError, json.JSONDecodeError):
        return
    after = played_games(incoming)
    if after >= before:
        return
    kept = reports_dir / f"postep-{datetime.now():%Y-%m-%d_%H%M%S}"
    kept.mkdir()
    shutil.copy2(current, kept)
    if (reports_dir / "games").is_dir():
        shutil.copytree(reports_dir / "games", kept / "games")
    print(f"⚠️  Telefon pamięta mniej gier niż laptop ({after} zamiast {before}), jak po ponownej instalacji.")
    print(f"   Poprzedni postęp zostaje w {kept}")


def pull_reports(target: str, library_dir: Path) -> None:
    reports_dir = library_dir / "reports"
    reports_dir.mkdir(parents=True, exist_ok=True)

    prog = adb_run(target, "shell", f"cat {shlex.quote(REMOTE_STATE + '/progress.json')} 2>/dev/null || true")
    prog_raw = prog.stdout.strip()
    if prog_raw.startswith("{"):
        try:
            progress = json.loads(prog_raw)
        except json.JSONDecodeError:
            progress = None
        if isinstance(progress, dict):
            keep_richer_progress(reports_dir, progress)
            (reports_dir / "progress.json").write_text(prog_raw + "\n", encoding="utf-8")

    local_events = reports_dir / "events.jsonl"
    existing = local_events.read_text(encoding="utf-8") if local_events.exists() else ""
    merged = existing
    for remote_name in ("events.prev.jsonl", "events.jsonl"):
        ev = adb_run(target, "shell", f"cat {shlex.quote(REMOTE_STATE + '/' + remote_name)} 2>/dev/null || true")
        if ev.stdout.strip():
            merged = merge_jsonl_lines(merged, ev.stdout)
    if merged and merged != existing:
        local_events.write_text(merged, encoding="utf-8")

    # Pobierz też zapisany postęp poszczególnych gier (poziomy / gwiazdki).
    games_ls = adb_run(
        target,
        "shell",
        f"ls -1 {shlex.quote(REMOTE_STATE + '/games')} 2>/dev/null || true",
    ).stdout
    local_games_dir = reports_dir / "games"
    for name in games_ls.splitlines():
        fname = name.strip()
        if not re.fullmatch(r"[A-Za-z0-9_-]{1,64}\.json", fname):
            continue
        raw = adb_run(
            target,
            "shell",
            f"cat {shlex.quote(REMOTE_STATE + '/games/' + fname)} 2>/dev/null || true",
        ).stdout.strip()
        if raw.startswith("{"):
            try:
                if isinstance(json.loads(raw), dict):
                    local_games_dir.mkdir(parents=True, exist_ok=True)
                    (local_games_dir / fname).write_text(raw + "\n", encoding="utf-8")
            except json.JSONDecodeError:
                pass


def cmd_sync(args: argparse.Namespace) -> int:
    library_dir: Path = args.library
    try:
        data = load_manifest(library_dir)
    except ValueError as exc:
        print(f"BŁĄD: {exc}", file=sys.stderr)
        return 1
    errors = validate_manifest(library_dir, data)
    if errors:
        for err in errors:
            print(f"BŁĄD: {err}", file=sys.stderr)
        return 1

    try:
        target = resolve_adb_target(args.serial)
    except RuntimeError as exc:
        print(f"BŁĄD: {exc}", file=sys.stderr)
        return 1

    print(f"Pixel 8a: {target}")
    pull_reports(target, library_dir)
    # Automatyczna detekcja anomalii na świeżo pobranej telemetrii (np. farma podpowiedzi, ślepe klikanie).
    try:
        ev_text, _, mf_data, _ = _load_report_inputs(library_dir)
        alerts = detect_telemetry_anomalies(ev_text, days=7, manifest=mf_data)
        anom_path = library_dir / "reports" / "anomalies.md"
        anom_path.parent.mkdir(parents=True, exist_ok=True)
        anom_path.write_text(format_anomalies_report(alerts, days=7), encoding="utf-8")
        if alerts:
            print(f"🚨 Wykryto {len(alerts)} anomalii w telemetrii (szczegóły: kidsctl.sh anomalies):")
            for al in alerts[:4]:
                print(f"   {al['icon']} [{al['game']}] {al['summary']}")
    except Exception:
        pass

    local_files = collect_sync_files(library_dir, data)
    local_hashes = {rel: sha256_file(path) for rel, path in local_files.items()}

    # Nie tworzymy REMOTE_STATE jako shell — katalog state/ tworzy aplikacja swoim UID,
    # żeby mogła zapisywać progress.json i events.jsonl na Androidzie 17 (FUSE).
    adb_run(
        target,
        "shell",
        f"mkdir -p {shlex.quote(REMOTE_LIBRARY)} "
        f"&& touch {shlex.quote(REMOTE_LIBRARY + '/.nomedia')}",
    )

    remote_manifest_raw = adb_run(
        target,
        "shell",
        f"cat {shlex.quote(REMOTE_LIBRARY + '/' + SYNC_MANIFEST)} 2>/dev/null || true",
    ).stdout.strip()
    remote_hashes: dict[str, str] = {}
    if remote_manifest_raw.startswith("{"):
        try:
            parsed = json.loads(remote_manifest_raw)
            if isinstance(parsed, dict):
                remote_hashes = {
                    str(k): str(v) for k, v in parsed.items() if is_canonical_rel(str(k))
                }
        except json.JSONDecodeError:
            remote_hashes = {}

    find_out = adb_run(
        target,
        "shell",
        f"cd {shlex.quote(REMOTE_LIBRARY)} && find . -type f 2>/dev/null || true",
    ).stdout
    remote_existing: set[str] = set()
    for line in find_out.splitlines():
        rel = line.strip().removeprefix("./")
        if rel and is_canonical_rel(rel) and Path(rel).name not in SKIP_SYNC_NAMES:
            remote_existing.add(rel)

    to_push, to_delete = compute_sync_plan(local_hashes, remote_hashes, remote_existing)

    # Publikuj library.json dopiero na końcu, po wgraniu wszystkich zasobów i ustawieniu uprawnień FUSE.
    push_assets = [rel for rel in to_push if rel != "library.json"]
    push_manifest = "library.json" in to_push

    if push_assets:
        dirs = sorted({str(Path(rel).parent) for rel in push_assets if str(Path(rel).parent) != "."})
        adb_shell_batched(target, "mkdir -p", [f"{REMOTE_LIBRARY}/{d}" for d in dirs])
        for rel in push_assets:
            local_path = local_files[rel]
            remote_path = f"{REMOTE_LIBRARY}/{rel}"
            size_kb = max(1, local_path.stat().st_size // 1024)
            print(f"  + {rel} ({size_kb} KB)")
            adb_run(target, "push", str(local_path), remote_path, capture=True)

    # Katalogi tworzone przez shell mają grupę ext_data_rw bez a+rX; udostępnij zasoby przed publikacją manifestu.
    adb_run(target, "shell", f"chmod -R a+rX {shlex.quote(REMOTE_LIBRARY)}")

    if push_manifest:
        local_manifest = local_files["library.json"]
        size_kb = max(1, local_manifest.stat().st_size // 1024)
        print(f"  + library.json ({size_kb} KB)")
        tmp_remote = f"{REMOTE_LIBRARY}/.library.json.tmp"
        final_remote = f"{REMOTE_LIBRARY}/library.json"
        adb_run(target, "push", str(local_manifest), tmp_remote, capture=True)
        adb_run(
            target,
            "shell",
            f"chmod 644 {shlex.quote(tmp_remote)} && mv -f {shlex.quote(tmp_remote)} {shlex.quote(final_remote)}",
        )

    safe_delete = [rel for rel in to_delete if is_canonical_rel(rel)]
    if safe_delete:
        for rel in safe_delete:
            print(f"  - {rel}")
        adb_shell_batched(target, "rm -f", [f"{REMOTE_LIBRARY}/{rel}" for rel in safe_delete])
        adb_run(
            target,
            "shell",
            f"find {shlex.quote(REMOTE_LIBRARY)} -mindepth 1 -type d -empty -delete 2>/dev/null || true",
        )

    with tempfile.NamedTemporaryFile("w", encoding="utf-8", suffix=".json", delete=False) as tmp:
        json.dump(local_hashes, tmp, ensure_ascii=False, indent=2, sort_keys=True)
        tmp.write("\n")
        tmp_path = tmp.name
    try:
        adb_run(target, "push", tmp_path, f"{REMOTE_LIBRARY}/{SYNC_MANIFEST}", capture=True)
    finally:
        os.unlink(tmp_path)

    reload_res = adb_run(
        target,
        "shell",
        "am broadcast -n pl.devices.kids/.ConfigReceiver --es cmd reload",
        check=False,
    )
    status_match = re.search(r'data="(.*)"', reload_res.stdout)
    status_str = status_match.group(1) if status_match else ""
    reload_errors = (
        [f"kod wyjścia ADB={reload_res.returncode}"]
        if reload_res.returncode != 0
        else verify_reload_status(status_str, data)
    )
    if reload_errors:
        print(
            "BŁĄD: telefon nie potwierdził poprawnego przeładowania biblioteki ("
            + "; ".join(reload_errors)
            + f"): {reload_res.stdout.strip() or reload_res.stderr.strip()}",
            file=sys.stderr,
        )
        return 1
    print(f"Sync OK: +{len(to_push)} / -{len(safe_delete)} (łącznie {len(local_hashes)} plików)")
    print(f"Telefon: {status_str}")
    return 0


def verify_reload_status(status_str: str, expected_data: dict) -> list[str]:
    """Sprawdza odpowiedź ConfigReceiver reload: owner=true, brak loadError i zgodność liczby zasobów."""
    tokens: dict[str, str] = {}
    for tok in status_str.split():
        if "=" in tok:
            k, v = tok.split("=", 1)
            tokens[k] = v
    errors: list[str] = []
    if tokens.get("owner") != "true":
        errors.append(f"owner={tokens.get('owner', 'brak')}")
    if "loadError" in tokens:
        errors.append(f"loadError={tokens['loadError']}")
    videos = expected_data.get("videos", [])
    episodes = sum(len(s.get("episodes", [])) for s in videos if isinstance(s, dict))
    audio = expected_data.get("audio", [])
    games = expected_data.get("games", [])
    expected_lib = f"{len(videos)}s/{episodes}v/{len(audio)}a/{len(games)}g"
    actual_lib = tokens.get("library")
    if actual_lib != expected_lib:
        errors.append(f"library={actual_lib or 'brak'} (oczekiwano {expected_lib})")
    return errors
