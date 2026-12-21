#!/usr/bin/env python3
"""Zarządzanie biblioteką edukacyjną Pixela 8a (kids-library) i synchronizacja przez ADB.

Punkt wejścia CLI i jedno miejsce importu. Implementacja leży w modułach:
  kids_core       stałe, układ biblioteki, walidacja library.json
  kids_analytics  raporty i anomalie z telemetrii
  kids_media      import filmów i nagrań
  kids_sync       ADB i synchronizacja z telefonem
Moduły nie importują kids_lib. Atrapę w teście podstaw w module, który używa danej funkcji.
"""

from __future__ import annotations

import argparse
from datetime import date
from pathlib import Path
import sys

# Moduły obok tego pliku mają się wczytać także przy `from kids import kids_lib` z katalogu repo.
if (_HERE := str(Path(__file__).resolve().parent)) not in sys.path:
    sys.path.insert(0, _HERE)

# Pełny dotychczasowy interfejs kids_lib: używają go testy i skrypty.
from kids_analytics import (  # noqa: E402, F401
    _available_episodes,
    _board,
    _count_pl,
    _hint_use,
    _load_report_inputs,
    _report_events,
    _scored_attempt,
    _sessions,
    build_coach_brief,
    build_game_insights,
    cmd_anomalies,
    cmd_coach,
    cmd_insights,
    cmd_report,
    cmd_timeline,
    detect_telemetry_anomalies,
    diagnose_game_difficulty,
    format_anomalies_report,
    format_insights_report,
    format_insights_table,
    format_timeline,
    summarize_events,
)
from kids_core import (  # noqa: E402, F401
    AUDIO_GROUPS,
    ALLOWED_GAME_GROUPS,
    ALLOWED_GAME_TIERS,
    CACHEDIR_SIG,
    DEFAULT_LIBRARY,
    DEFAULT_SERIAL,
    REMOTE_BASE,
    REMOTE_LIBRARY,
    REMOTE_STATE,
    SKIP_SYNC_NAMES,
    SYNC_MANIFEST,
    ensure_cachedir_tag,
    init_library_layout,
    is_canonical_rel,
    load_manifest,
    run_cmd,
    safe_rel_path,
    slugify,
    validate_manifest,
    write_json_atomic,
)
from kids_media import (  # noqa: E402, F401
    cmd_import_audio,
    cmd_import_video,
    next_numbered_stem,
    probe_duration_sec,
    probe_is_mobile_h264_aac,
)
from kids_sync import (  # noqa: E402, F401
    MAX_SHELL_CHARS,
    MAX_SHELL_ITEMS,
    adb_run,
    adb_shell_batched,
    chunk_shell_args,
    cmd_adb_target,
    cmd_sync,
    collect_sync_files,
    compute_sync_plan,
    merge_jsonl_lines,
    parse_adb_devices,
    parse_mdns_endpoint,
    pull_reports,
    resolve_adb_target,
    sha256_file,
    verify_reload_status,
)


def cmd_init(args: argparse.Namespace) -> int:
    path = init_library_layout(args.library)
    print(f"Gotowe: {path}")
    return 0


def cmd_validate(args: argparse.Namespace) -> int:
    try:
        data = load_manifest(args.library)
    except ValueError as exc:
        print(f"BŁĄD: {exc}", file=sys.stderr)
        return 1
    allow_missing = bool(getattr(args, "allow_missing_media", False))
    errors = validate_manifest(args.library, data, allow_missing_media=allow_missing)
    if errors:
        for err in errors:
            print(f"BŁĄD: {err}", file=sys.stderr)
        return 1
    videos = data.get("videos", [])
    episodes = sum(len(s.get("episodes", [])) for s in videos)
    audio = data.get("audio", [])
    tracks = sum(len(s.get("tracks", [])) for s in audio)
    games = data.get("games", [])
    music = data.get("music", [])
    ext = [a for a in data.get("externalApps", []) if a.get("enabled", True)]
    print(
        f"OK: {len(videos)} serii wideo ({episodes} odc.), "
        f"{len(audio)} historii audio ({tracks} nagrań), "
        f"{len(games)} gier HTML5, {len(music)} utworów muzyki w tle, {len(ext)} aktywnych apek zewnętrznych"
    )
    return 0


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description="Biblioteka edukacyjna Pixela 8a")
    p.add_argument("--library", type=Path, default=DEFAULT_LIBRARY, help="Katalog kids-library")
    p.add_argument("--serial", default=DEFAULT_SERIAL, help="Numer seryjny Pixela")
    sub = p.add_subparsers(dest="cmd", required=True)

    sub.add_parser("adb-target", help="Znajdź Pixela po USB lub Wi-Fi mDNS").set_defaults(func=cmd_adb_target)
    sub.add_parser("init", help="Utwórz strukturę kids-library").set_defaults(func=cmd_init)
    val_p = sub.add_parser("validate", help="Sprawdź library.json i pliki")
    val_p.add_argument(
        "--allow-missing-media",
        action="store_true",
        help="Dopuść brak gitignorowanych plików videos/audio/music (np. na czystym klonie repo)",
    )
    val_p.set_defaults(func=cmd_validate)
    sub.add_parser("sync", help="Zsynchronizuj bibliotekę z Pixelem i pobierz raporty").set_defaults(func=cmd_sync)

    iv = sub.add_parser("import-video", help="Pobierz/konwertuj film 720p do serii lub inbox")
    iv.add_argument("series", help="ID serii (np. numberblocks)")
    iv.add_argument("source", help="URL YouTube lub lokalny plik wideo")
    iv.add_argument("--title", help="Tytuł odcinka")
    iv.add_argument("--series-title", help="Nazwa nowej serii")
    iv.add_argument("--lang", default="en", help="Język (domyślnie en)")
    iv.add_argument("--color", help="Kolor kafelka (np. #E85D5D)")
    iv.add_argument("--unlock-mode", choices=("sequential", "all"), default="sequential")
    iv.add_argument("--unlock-per-day", type=int, default=2)
    iv.add_argument("--inbox", action="store_true", help="Zapisz tylko w inbox/ bez dopisywania do library.json")
    iv.set_defaults(func=cmd_import_video)

    ia = sub.add_parser("import-audio", help="Pobierz (YouTube) lub konwertuj nagranie audio do historii")
    ia.add_argument("story", help="ID historii (np. kropla-wody)")
    ia.add_argument("source", help="URL YouTube lub lokalny plik audio")
    ia.add_argument("--title", help="Tytuł odcinka/rozdziału")
    ia.add_argument("--story-title", help="Nazwa nowej historii")
    ia.add_argument("--lang", default="pl", help="Język (domyślnie pl)")
    ia.add_argument("--color", help="Kolor kafelka (np. #4A8FE7)")
    ia.add_argument("--group", choices=AUDIO_GROUPS, help="Rodzaj na półce słuchania (domyślnie bajki/english)")
    ia.add_argument("--unlock-date", type=lambda v: date.fromisoformat(v).isoformat(),
                    help="Premiera nowej historii na półce (RRRR-MM-DD)")
    ia.set_defaults(func=cmd_import_audio)

    rep = sub.add_parser("report", help="Podsumowanie aktywności z raportów telefonu")
    rep.add_argument("--days", type=int, default=7)
    rep.set_defaults(func=cmd_report)

    coach = sub.add_parser("coach", help="Zabawa poza ekranem i obserwacje z ostatnich dni dla rodzica")
    coach.add_argument("--days", type=int, default=7)
    coach.set_defaults(func=cmd_coach)

    ins = sub.add_parser("insights", help="Tabela zachowań dziecka: powroty, gadatliwość lektora, lejek porzuceń i werdykt")
    ins.add_argument("--days", type=int, default=7)
    ins.set_defaults(func=cmd_insights)

    anom = sub.add_parser("anomalies", help="Automatycznie wykryj anomalie w telemetrii (farma podpowiedzi, ściany, zgadywanie)")
    anom.add_argument("--days", type=int, default=7)
    anom.set_defaults(func=cmd_anomalies)

    tl = sub.add_parser("timeline", help="Chronologiczny przebieg sesji i ruchów (replay z events.jsonl)")
    tl.add_argument("--days", type=int, default=2)
    tl.add_argument("--game", help="Filtruj po ID gry (np. wyjedz-autkiem)")
    tl.add_argument("--detail", action="store_true", help="Pokaż każde dotknięcie, przesunięcie i czas namysłu")
    tl.add_argument("--limit", type=int, default=250, help="Maks. liczba ostatnich wierszy (0 = wszystkie)")
    tl.set_defaults(func=cmd_timeline)

    return p


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
