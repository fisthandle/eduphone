"""Wspólny rdzeń biblioteki kids-library: stałe, ścieżki, library.json i uruchamianie poleceń."""

from __future__ import annotations

from datetime import date
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
import unicodedata

def _load_local_env() -> None:
    """Ładuje opcjonalne lokalne zmienne (np. KIDS_SERIAL) z ~/.config/misiofon/env."""
    env_override = os.environ.get("KIDS_ENV_FILE")
    if env_override == "":
        return
    env_path = Path(env_override).expanduser() if env_override else Path.home() / ".config" / "misiofon" / "env"
    if not env_path.is_file():
        return
    try:
        for raw in env_path.read_text(encoding="utf-8").splitlines():
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, val = line.split("=", 1)
            key = key.strip()
            val = val.strip()
            if len(val) >= 2 and val[0] == val[-1] and val[0] in ("'", '"'):
                val = val[1:-1]
            if key and key not in os.environ:
                os.environ[key] = val
    except OSError:
        pass


_load_local_env()

DEFAULT_SERIAL = os.environ.get("KIDS_SERIAL", "")
DEFAULT_LIBRARY = Path(
    os.environ.get(
        "KIDS_LIBRARY_DIR",
        str(Path(__file__).resolve().parent.parent / "kids-library"),
    )
)
REMOTE_BASE = "/sdcard/Android/data/pl.devices.kids/files"
REMOTE_LIBRARY = f"{REMOTE_BASE}/library"
REMOTE_STATE = f"{REMOTE_BASE}/state"
SYNC_MANIFEST = ".sync-manifest.json"
CACHEDIR_SIG = "Signature: 8a477f597d28d172789f06886806bc55\n"

SKIP_SYNC_NAMES = {"CACHEDIR.TAG", ".DS_Store", "Thumbs.db", ".nomedia", SYNC_MANIFEST}
ALLOWED_GAME_GROUPS = ("logika", "matematyka", "swiat")
ALLOWED_GAME_TIERS = ("core", "starter")


def slugify(text: str) -> str:
    norm = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", norm.lower()).strip("-")
    return slug[:60] or "item"


def ensure_cachedir_tag(directory: Path, note: str) -> None:
    directory.mkdir(parents=True, exist_ok=True)
    tag = directory / "CACHEDIR.TAG"
    if not tag.exists():
        tag.write_text(f"{CACHEDIR_SIG}# {note}\n", encoding="utf-8")


def init_library_layout(library_dir: Path) -> Path:
    for sub in ("curriculum", "inbox", "videos", "audio", "music", "games", "reports"):
        (library_dir / sub).mkdir(parents=True, exist_ok=True)
    ensure_cachedir_tag(
        library_dir / "videos",
        "Duże pliki wideo dla Misiofonu — wykluczone z restic --exclude-caches.",
    )
    ensure_cachedir_tag(
        library_dir / "inbox",
        "Poczekalnia/staging multimediów dla Misiofonu — wykluczona z restic --exclude-caches.",
    )
    ensure_cachedir_tag(
        library_dir / "music",
        "Muzyka klasyczna w tle dla Misiofonu — wykluczona z restic --exclude-caches.",
    )
    manifest_path = library_dir / "library.json"
    if not manifest_path.exists():
        default = {
            "version": 1,
            "videos": [],
            "audio": [],
            "games": [],
            "externalApps": [
                {
                    "package": "com.google.android.apps.youtube.kids",
                    "title": "YouTube Kids",
                    "category": "video",
                    "home": False,
                    "enabled": False,
                },
                {
                    "package": "org.khankids.android",
                    "title": "Khan Academy Kids",
                    "category": "game",
                    "home": False,
                    "enabled": True,
                },
            ],
        }
        write_json_atomic(manifest_path, default)
    return manifest_path


def write_json_atomic(path: Path, data: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(prefix=".tmp-", suffix=".json", dir=path.parent)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            json.dump(data, fh, ensure_ascii=False, indent=2)
            fh.write("\n")
        os.replace(tmp_name, path)
    except Exception:
        if os.path.exists(tmp_name):
            os.unlink(tmp_name)
        raise


def is_canonical_rel(rel: str) -> bool:
    if not isinstance(rel, str) or not rel or rel != rel.strip() or rel.startswith("/") or "\\" in rel or "//" in rel:
        return False
    parts = rel.split("/")
    if any(p in ("", ".", "..") for p in parts):
        return False
    return Path(rel).as_posix() == rel


def safe_rel_path(library_dir: Path, rel: str) -> Path:
    if not is_canonical_rel(rel):
        raise ValueError(f"nieprawidłowa lub niekanoniczna ścieżka względna: {rel!r}")
    root = library_dir.resolve()
    full = (root / rel).resolve()
    try:
        full.relative_to(root)
    except ValueError as exc:
        raise ValueError(f"ścieżka wychodzi poza bibliotekę: {rel!r}") from exc
    return full


def load_manifest(library_dir: Path) -> dict:
    manifest_path = library_dir / "library.json"
    if not manifest_path.is_file():
        raise ValueError(f"brak pliku {manifest_path}")
    try:
        data = json.loads(manifest_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise ValueError(f"niepoprawny JSON w {manifest_path}: {exc}") from exc
    if not isinstance(data, dict):
        raise ValueError("library.json musi być obiektem JSON")
    return data


# Rodzaje nagrań rotowane na półce słuchania (RotationRules.AUDIO_GROUPS).
AUDIO_GROUPS = ("bajki", "powiesci", "wiersze", "swiat", "english")


def validate_manifest(library_dir: Path, data: dict, *, allow_missing_media: bool = False) -> list[str]:
    errors: list[str] = []
    if data.get("version") != 1:
        errors.append("version musi wynosić 1")

    for key in ("videos", "audio", "games", "externalApps", "music"):
        val = data.get(key, [])
        if not isinstance(val, list):
            errors.append(f"pole {key!r} musi być listą")

    if errors:
        return errors

    if "maxVisibleGames" in data:
        mvg = data["maxVisibleGames"]
        if isinstance(mvg, bool) or not isinstance(mvg, int) or mvg < 3:
            errors.append("maxVisibleGames musi być liczbą całkowitą >= 3")

    media_prefixes = ("videos/", "audio/", "music/")

    def check_file(rel: str | None, label: str, required: bool) -> None:
        if not rel:
            if required:
                errors.append(f"{label}: brak ścieżki pliku")
            return
        try:
            full = safe_rel_path(library_dir, rel)
        except ValueError as exc:
            errors.append(f"{label}: {exc}")
            return
        if not full.is_file():
            if allow_missing_media and isinstance(rel, str) and rel.startswith(media_prefixes):
                return
            errors.append(f"{label}: brak pliku {rel}")

    seen_series: set[str] = set()
    seen_episodes: set[str] = set()
    for idx, series in enumerate(data.get("videos", [])):
        label = f"videos[{idx}]"
        if not isinstance(series, dict):
            errors.append(f"{label}: musi być obiektem")
            continue
        sid = series.get("id")
        if not isinstance(sid, str) or not sid:
            errors.append(f"{label}: brak id")
        elif sid in seen_series:
            errors.append(f"{label}: duplikat id serii {sid!r}")
        else:
            seen_series.add(sid)
        if not series.get("title"):
            errors.append(f"{label}: brak title")
        mode = series.get("unlockMode", "sequential")
        if mode not in ("sequential", "all"):
            errors.append(f"{label}: nieznany unlockMode {mode!r}")
        upd = series.get("unlockPerDay", 2)
        if isinstance(upd, bool) or not isinstance(upd, int) or upd < 1:
            errors.append(f"{label}: unlockPerDay musi być liczbą >= 1")
        check_file(series.get("cover"), f"{label}.cover", required=False)
        episodes = series.get("episodes", [])
        if not isinstance(episodes, list):
            errors.append(f"{label}.episodes musi być listą")
            continue
        for eidx, ep in enumerate(episodes):
            elabel = f"{label}.episodes[{eidx}]"
            if not isinstance(ep, dict):
                errors.append(f"{elabel}: musi być obiektem")
                continue
            eid = ep.get("id")
            if not isinstance(eid, str) or not eid:
                errors.append(f"{elabel}: brak id")
            elif eid in seen_episodes:
                errors.append(f"{elabel}: duplikat id odcinka {eid!r}")
            else:
                seen_episodes.add(eid)
            if not ep.get("title"):
                errors.append(f"{elabel}: brak title")
            check_file(ep.get("file"), f"{elabel}.file", required=True)
            check_file(ep.get("thumb"), f"{elabel}.thumb", required=False)

    seen_stories: set[str] = set()
    seen_tracks: set[str] = set()
    for idx, story in enumerate(data.get("audio", [])):
        label = f"audio[{idx}]"
        if not isinstance(story, dict):
            errors.append(f"{label}: musi być obiektem")
            continue
        aid = story.get("id")
        if not isinstance(aid, str) or not aid:
            errors.append(f"{label}: brak id")
        elif aid in seen_stories:
            errors.append(f"{label}: duplikat id historii {aid!r}")
        else:
            seen_stories.add(aid)
        if not story.get("title"):
            errors.append(f"{label}: brak title")
        check_file(story.get("cover"), f"{label}.cover", required=False)
        if story.get("group", "bajki") not in AUDIO_GROUPS:
            errors.append(f"{label}: nieznany group {story.get('group')!r} (dozwolone: {', '.join(AUDIO_GROUPS)})")
        story_unlock = story.get("unlockDate")
        if story_unlock is not None:
            try:
                if not isinstance(story_unlock, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", story_unlock):
                    raise ValueError
                date.fromisoformat(story_unlock)
            except ValueError:
                errors.append(f"{label}: unlockDate musi być prawdziwą datą RRRR-MM-DD (jest {story_unlock!r})")
        tracks = story.get("tracks", [])
        if not isinstance(tracks, list):
            errors.append(f"{label}.tracks musi być listą")
            continue
        for tidx, tr in enumerate(tracks):
            tlabel = f"{label}.tracks[{tidx}]"
            if not isinstance(tr, dict):
                errors.append(f"{tlabel}: musi być obiektem")
                continue
            tid = tr.get("id")
            if not isinstance(tid, str) or not tid:
                errors.append(f"{tlabel}: brak id")
            elif tid in seen_tracks:
                errors.append(f"{tlabel}: duplikat id nagrania {tid!r}")
            else:
                seen_tracks.add(tid)
            if not tr.get("title"):
                errors.append(f"{tlabel}: brak title")
            check_file(tr.get("file"), f"{tlabel}.file", required=True)

    seen_games: set[str] = set()
    for idx, game in enumerate(data.get("games", [])):
        label = f"games[{idx}]"
        if not isinstance(game, dict):
            errors.append(f"{label}: musi być obiektem")
            continue
        gid = game.get("id")
        if not isinstance(gid, str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,64}", gid):
            errors.append(f"{label}: nieprawidłowe id gry {gid!r} (dozwolone [A-Za-z0-9_-]{{1,64}})")
        elif gid in seen_games:
            errors.append(f"{label}: duplikat id gry {gid!r}")
        else:
            seen_games.add(gid)
        if not game.get("title"):
            errors.append(f"{label}: brak title")
        entry = game.get("entry")
        check_file(entry, f"{label}.entry", required=True)
        if isinstance(entry, str) and not entry.startswith("games/"):
            errors.append(f"{label}.entry musi leżeć w games/: {entry!r}")
        check_file(game.get("icon"), f"{label}.icon", required=False)
        unlock_date = game.get("unlockDate")
        if unlock_date is not None:
            if not isinstance(unlock_date, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", unlock_date):
                errors.append(f"{label}: unlockDate musi mieć format YYYY-MM-DD (jest {unlock_date!r})")
            else:
                try:
                    date.fromisoformat(unlock_date)
                except ValueError:
                    errors.append(f"{label}: nieprawidłowa data kalendarzowa unlockDate ({unlock_date!r})")
        if "group" in game:
            if not isinstance(game["group"], str) or game["group"] not in ALLOWED_GAME_GROUPS:
                errors.append(
                    f"{label}: nieznana grupa {game['group']!r} (dozwolone: {', '.join(ALLOWED_GAME_GROUPS)})"
                )
        if "tier" in game:
            if not isinstance(game["tier"], str) or game["tier"] not in ALLOWED_GAME_TIERS:
                errors.append(
                    f"{label}: nieznany tier {game['tier']!r} (dozwolone: {', '.join(ALLOWED_GAME_TIERS)})"
                )
        learning = game.get("learning")
        if learning is not None:
            if not isinstance(learning, dict):
                errors.append(f"{label}.learning: musi być obiektem")
            else:
                st = learning.get("stage")
                if "listening" in learning and not isinstance(learning["listening"], bool):
                    errors.append(f"{label}.learning.listening: oczekiwano true lub false")
                if st is not None and (not isinstance(st, int) or isinstance(st, bool) or not (1 <= st <= 4)):
                    errors.append(f"{label}.learning.stage: oczekiwano liczby całkowitej 1..4 (jest {st!r})")
                req = learning.get("requiresAny")
                if req is not None and (not isinstance(req, list) or not all(isinstance(x, str) and x for x in req)):
                    errors.append(f"{label}.learning.requiresAny: musi być listą niepustych ID gier")
                lesson_fields = ("goal", "home", "challenge", "observe")
                if any(key in learning for key in lesson_fields):
                    for key in lesson_fields:
                        if not isinstance(learning.get(key), str) or not learning[key].strip():
                            errors.append(f"{label}.learning.{key}: brak tekstu karty dla rodzica")

    # Walidacja spójności grafu nauki (referencje requiresAny i brak cykli)
    req_graph: dict[str, list[str]] = {}
    for idx, game in enumerate(data.get("games", [])):
        if not isinstance(game, dict):
            continue
        gid = game.get("id")
        learning = game.get("learning")
        if isinstance(gid, str) and isinstance(learning, dict):
            req = learning.get("requiresAny")
            if isinstance(req, list):
                valid_reqs: list[str] = []
                for dep in req:
                    if not isinstance(dep, str) or dep not in seen_games:
                        errors.append(f"games[{idx}].learning.requiresAny: nieznane ID gry {dep!r}")
                    elif dep == gid:
                        errors.append(f"games[{idx}].learning.requiresAny: gra {gid!r} wymaga samej siebie")
                    else:
                        valid_reqs.append(dep)
                req_graph[gid] = valid_reqs
    visit_state: dict[str, int] = {}
    def _has_cycle(node: str) -> bool:
        st = visit_state.get(node, 0)
        if st == 1:
            return True
        if st == 2:
            return False
        visit_state[node] = 1
        for nxt in req_graph.get(node, []):
            if _has_cycle(nxt):
                return True
        visit_state[node] = 2
        return False
    for gid in sorted(req_graph):
        if _has_cycle(gid):
            errors.append(f"learning.requiresAny: wykryto cykl zależności obejmujący grę {gid!r}")
            break

    # Walidacja opcjonalnych wypraw tematycznych (gra + film + słuchowisko)
    expeditions = data.get("expeditions")
    if expeditions is not None:
        if not isinstance(expeditions, list):
            errors.append("expeditions: musi być listą")
        else:
            seen_exp: set[str] = set()
            for idx, exp in enumerate(expeditions):
                elabel = f"expeditions[{idx}]"
                if not isinstance(exp, dict):
                    errors.append(f"{elabel}: musi być obiektem")
                    continue
                eid = exp.get("id")
                if not isinstance(eid, str) or not eid:
                    errors.append(f"{elabel}: brak id")
                elif eid in seen_exp:
                    errors.append(f"{elabel}: duplikat id wyprawy {eid!r}")
                else:
                    seen_exp.add(eid)
                if not exp.get("title"):
                    errors.append(f"{elabel}: brak title")
                egame = exp.get("gameId")
                if not isinstance(egame, str) or egame not in seen_games:
                    errors.append(f"{elabel}.gameId: nieznana gra {egame!r}")
                eep = exp.get("episodeId")
                if eep is not None and (not isinstance(eep, str) or eep not in seen_episodes):
                    errors.append(f"{elabel}.episodeId: nieznany odcinek {eep!r}")
                etr = exp.get("trackId")
                if etr is not None and (not isinstance(etr, str) or etr not in seen_tracks):
                    errors.append(f"{elabel}.trackId: nieznane słuchowisko {etr!r}")

    adv = data.get("adventure")
    if adv is not None:
        if not isinstance(adv, dict):
            errors.append("adventure: musi być obiektem")
        else:
            aid = adv.get("id")
            if not isinstance(aid, str) or aid not in seen_games:
                errors.append(f"adventure: id {aid!r} musi wskazywać istniejącą grę w games")
            if not adv.get("title"):
                errors.append("adventure: brak title")
            check_file(adv.get("icon"), "adventure.icon", required=False)
            ahash = adv.get("hash")
            if ahash is not None and (not isinstance(ahash, str) or not re.fullmatch(r"[A-Za-z0-9_-]{0,32}", ahash)):
                errors.append(f"adventure: nieprawidłowy hash {ahash!r}")

    seen_pkgs: set[str] = set()
    for idx, app in enumerate(data.get("externalApps", [])):
        label = f"externalApps[{idx}]"
        if not isinstance(app, dict):
            errors.append(f"{label}: musi być obiektem")
            continue
        pkg = app.get("package")
        if not isinstance(pkg, str) or not re.fullmatch(r"[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)+", pkg):
            errors.append(f"{label}: nieprawidłowa nazwa pakietu {pkg!r}")
        elif pkg in seen_pkgs:
            errors.append(f"{label}: duplikat pakietu {pkg!r}")
        else:
            seen_pkgs.add(pkg)
        if not app.get("title"):
            errors.append(f"{label}: brak title")
        if "enabled" in app and not isinstance(app["enabled"], bool):
            errors.append(f"{label}: enabled musi być wartością logiczną (true/false)")
        if "home" in app and not isinstance(app["home"], bool):
            errors.append(f"{label}: home musi być wartością logiczną (true/false)")
        if "category" in app and not isinstance(app["category"], str):
            errors.append(f"{label}: category musi być tekstem")

    for idx, item in enumerate(data.get("music", [])):
        mlabel = f"music[{idx}]"
        if isinstance(item, str):
            mfile = item
        elif isinstance(item, dict):
            mfile = item.get("file")
        else:
            errors.append(f"{mlabel}: musi być ścieżką lub obiektem z polem file")
            continue
        check_file(mfile, f"{mlabel}.file", required=True)
        if isinstance(mfile, str) and not mfile.startswith("music/"):
            errors.append(f"{mlabel}.file musi leżeć w music/: {mfile!r}")

    return errors


def run_cmd(cmd: list[str], *, check: bool = True, capture: bool = True) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        cmd,
        check=check,
        text=True,
        stdout=subprocess.PIPE if capture else None,
        stderr=subprocess.PIPE if capture else None,
    )
