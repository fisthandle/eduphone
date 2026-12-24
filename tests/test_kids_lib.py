import argparse
from array import array
import base64
import contextlib
from datetime import datetime, timedelta, timezone
import io
import json
import math
import os
from pathlib import Path
import re
import shlex
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest import mock
import wave

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "kids"))

import kids_lib  # noqa: E402
import radio_pack  # noqa: E402
import voice_pack  # noqa: E402

# Udaje telefon: /sdcard leży w $FAKE_PHONE, a zbyt długie polecenie kończy się błędem jak w adb shell.
FAKE_ADB = r"""#!/usr/bin/env bash
set -euo pipefail
[[ $1 == -s && $2 == fake ]]
case "$3" in
  push) cp -- "$4" "${5//\/sdcard/$FAKE_PHONE/sdcard}" ;;
  shell)
    printf '%s\0' "$4" >> "$FAKE_PHONE/shell.log"
    (( ${#4} <= 8000 )) || { echo "command too long" >&2; exit 1; }
    if [[ $4 == "am broadcast"* ]]; then
      printf 'Broadcast completed: result=0, data="owner=true library=0s/0v/0a/1g"\n'
    else
      sh -c "${4//\/sdcard/$FAKE_PHONE/sdcard}"
    fi ;;
  *) exit 1 ;;
esac
"""


class KidsLibTest(unittest.TestCase):
    def test_init_layout_creates_cachedir_tags_and_valid_manifest(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            lib = Path(tmp) / "kids-library"
            manifest_path = kids_lib.init_library_layout(lib)
            self.assertTrue(manifest_path.is_file())
            for sub in ("videos", "inbox", "music"):
                tag = lib / sub / "CACHEDIR.TAG"
                self.assertTrue(tag.is_file())
                self.assertTrue(tag.read_text(encoding="utf-8").startswith(kids_lib.CACHEDIR_SIG))
            data = kids_lib.load_manifest(lib)
            self.assertEqual(kids_lib.validate_manifest(lib, data), [])

    def test_validate_rejects_traversal_missing_files_and_duplicates(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            lib = Path(tmp) / "kids-library"
            kids_lib.init_library_layout(lib)
            (lib / "videos/s1").mkdir(parents=True)
            (lib / "videos/s1/ep1.mp4").write_bytes(b"mp4")
            bad = {
                "version": 1,
                "videos": [
                    {
                        "id": "s1",
                        "title": "Seria",
                        "unlockMode": "invalid",
                        "unlockPerDay": True,
                        "episodes": [
                            {"id": "e1", "title": "A", "file": "videos/./s1/ep1.mp4"},
                            {"id": "e1", "title": "B", "file": "../secret.mp4"},
                        ],
                    }
                ],
                "audio": [],
                "games": [
                    {"id": "g1", "title": "Gra", "entry": "videos/s1/ep1.mp4"},
                ],
                "externalApps": [
                    {"package": "badpkg", "title": "Bad", "enabled": 0, "home": "yes", "category": 5},
                ],
            }
            errors = kids_lib.validate_manifest(lib, bad)
            joined = "\n".join(errors)
            self.assertIn("unlockMode", joined)
            self.assertIn("unlockPerDay", joined)
            self.assertIn("duplikat id odcinka", joined)
            self.assertIn("niekanoniczna ścieżka", joined)
            self.assertIn("musi leżeć w games/", joined)
            self.assertIn("nieprawidłowa nazwa pakietu", joined)
            self.assertIn("enabled musi być wartością logiczną", joined)
            self.assertIn("home musi być wartością logiczną", joined)
            self.assertIn("category musi być tekstem", joined)

    def test_collect_sync_files_includes_game_assets_and_skips_tags(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            lib = Path(tmp) / "kids-library"
            kids_lib.init_library_layout(lib)
            (lib / "videos/s1").mkdir(parents=True)
            (lib / "videos/s1/001.mp4").write_bytes(b"video")
            (lib / "music").mkdir(parents=True, exist_ok=True)
            (lib / "music/001-mozart.m4a").write_bytes(b"m4a")
            (lib / "games/_shared").mkdir(parents=True)
            (lib / "games/_shared/common.js").write_text("// shared", encoding="utf-8")
            (lib / "games/g1").mkdir(parents=True)
            (lib / "games/g1/index.html").write_text("<html></html>", encoding="utf-8")
            (lib / "games/g1/app.js").write_text("console.log(1)", encoding="utf-8")
            (lib / "games/g1/.hidden").write_text("skip", encoding="utf-8")
            (lib / "games/g1/CACHEDIR.TAG").write_text("skip", encoding="utf-8")

            data = {
                "version": 1,
                "videos": [
                    {
                        "id": "s1",
                        "title": "S1",
                        "episodes": [{"id": "e1", "title": "E1", "file": "videos/s1/001.mp4"}],
                    }
                ],
                "audio": [],
                "music": [{"title": "Mozart", "file": "music/001-mozart.m4a"}],
                "games": [{"id": "g1", "title": "G1", "entry": "games/g1/index.html"}],
                "externalApps": [],
            }
            kids_lib.write_json_atomic(lib / "library.json", data)
            self.assertEqual(kids_lib.validate_manifest(lib, data), [])
            files = kids_lib.collect_sync_files(lib, data)
            self.assertEqual(
                set(files.keys()),
                {"library.json", "videos/s1/001.mp4", "music/001-mozart.m4a", "games/_shared/common.js", "games/g1/index.html", "games/g1/app.js"},
            )

    def test_compute_sync_plan_delta_delete_and_self_heal(self) -> None:
        local = {"library.json": "h1", "games/g1/index.html": "h2", "videos/s1/a.mp4": "h3"}
        remote_manifest = {"library.json": "h1", "games/g1/index.html": "old", "videos/s1/a.mp4": "h3", "stale.mp4": "h9"}
        # videos/s1/a.mp4 brakuje fizycznie na telefonie -> musi zostać dopchany mimo hasha w manifeście.
        remote_existing = {"library.json", "games/g1/index.html", "stale.mp4", "orphan.tmp"}
        to_push, to_delete = kids_lib.compute_sync_plan(local, remote_manifest, remote_existing)
        self.assertEqual(to_push, ["games/g1/index.html", "videos/s1/a.mp4"])
        self.assertEqual(to_delete, ["orphan.tmp", "stale.mp4"])

    def test_parse_mdns_endpoint(self) -> None:
        sample = (
            "List of discovered mdns services\n"
            "adb-OTHER-abc\t_adb-tls-connect._tcp\t192.0.2.50:12345\n"
            "adb-TESTSERIAL0001-mock01\t_adb-tls-connect._tcp\t192.0.2.10:36049\n"
        )
        self.assertEqual(kids_lib.parse_mdns_endpoint(sample, "TESTSERIAL0001"), "192.0.2.10:36049")
        self.assertIsNone(kids_lib.parse_mdns_endpoint(sample, "MISSING"))
        # Auto-wybór przy braku serialu działa tylko, gdy w sieci jest jedno urządzenie.
        self.assertIsNone(kids_lib.parse_mdns_endpoint(sample, ""))
        single = "adb-TESTSERIAL0001-mock01\t_adb-tls-connect._tcp\t192.0.2.10:36049\n"
        self.assertEqual(kids_lib.parse_mdns_endpoint(single, ""), "192.0.2.10:36049")

    def test_merge_jsonl_and_summarize_events(self) -> None:
        now = datetime(2026, 12, 19, 14, 0, tzinfo=timezone.utc)
        old_line = json.dumps({"ts": "2026-12-01T10:00:00+00:00", "type": "video", "watchedSec": 300})
        v_line = json.dumps({
            "ts": "2026-12-19T12:00:00+00:00",
            "type": "video",
            "title": "One",
            "watchedSec": 180,
            "completed": True,
        })
        g_line = json.dumps({
            "ts": "2026-12-19T12:10:00+00:00",
            "type": "game",
            "title": "Policz",
            "durationSec": 240,
            "score": 8,
            "completed": True,
        })
        a_line = json.dumps({
            "ts": "2026-12-19T13:00:00+00:00",
            "type": "audio",
            "title": "Kropla",
            "listenedSec": 300,
            "durationSec": 150,
        })
        merged = kids_lib.merge_jsonl_lines(old_line + "\n" + v_line + "\n", v_line + "\n" + g_line + "\n" + a_line)
        self.assertEqual(len(merged.splitlines()), 4)

        summary = kids_lib.summarize_events(merged, {"completedVideos": {"e1": "2026-12-19"}}, days=7, now=now)
        self.assertIn("Filmy: 3.0 min (1 sesja)", summary)
        self.assertIn("Gry: 4.0 min (1 sesja)", summary)
        self.assertIn("Słuchanie: 5.0 min (1 sesja)", summary)
        self.assertIn("• Kropla: 5.0 min przy długości 2.5 min (×2.0)", summary)
        self.assertIn("wynik: ostatni=8, maks=8", summary)
        self.assertIn("Łącznie ukończonych odcinków wideo: 1", summary)

    def test_difficulty_diagnosis_and_game_level_analytics(self) -> None:
        now = datetime(2026, 12, 19, 14, 0, tzinfo=timezone.utc)
        easy = [
            {"ts": "2026-12-19T13:00:00+00:00", "type": "game_level", "id": "g_easy", "title": "Łatwa",
             "level": i, "success": True, "mistakes": 0, "hints": 0, "moves": 3, "timeSec": 6}
            for i in range(1, 5)
        ]
        hard = [
            {"ts": "2026-12-19T13:10:00+00:00", "type": "game_level", "id": "g_hard", "title": "Trudna",
             "level": 5, "success": False, "mistakes": 4, "hints": 2, "moves": 12, "timeSec": 45},
            {"ts": "2026-12-19T13:12:00+00:00", "type": "game_level", "id": "g_hard", "title": "Trudna",
             "level": 5, "success": True, "mistakes": 3, "hints": 1, "moves": 10, "timeSec": 38},
        ]
        flow = [
            {"ts": "2026-12-19T13:20:00+00:00", "type": "game_level", "id": "g_flow", "title": "W sam raz",
             "level": 3, "success": True, "mistakes": 1, "hints": 0, "moves": 6, "timeSec": 22},
        ]
        raw = "\n".join(json.dumps(x) for x in easy + hard + flow)
        summary = kids_lib.summarize_events(
            raw, {}, days=7, now=now,
            catalog_games=[{"id": "g_easy", "title": "Łatwa"}, {"id": "g_new", "title": "Nowa"}],
            game_states={"g_easy": {"maxUnlocked": 4}},
        )
        self.assertIn("Szybkie rozwiązania", summary)
        self.assertIn("Powtarzające się błędy", summary)
        self.assertIn("Jedna próba", summary)
        self.assertIn("odblokowany poz. 5", summary)
        self.assertIn("Bez sesji w tym okresie: Nowa", summary)

    def test_report_uses_the_visible_step_only_during_its_round(self) -> None:
        now = datetime(2026, 12, 20, 11, 0, tzinfo=timezone.utc)
        robot = {"id": "pomoz-robotowi", "level": 20}
        train = {"id": "pociag-glosek", "level": 18}
        events = [
            {**robot, "type": "game_action", "action": "level_start", "detail": {"level": 20, "step": 163}},
            {**robot, "type": "game_action", "action": "mistake", "detail": {"step": 1}},
            {**robot, "type": "game_level", "success": True, "mistakes": 1},
            {**robot, "type": "game_action", "action": "level_start", "detail": {"level": 20, "step": 163}},
            {**robot, "type": "game_level", "success": False, "reason": "exit"},
            {**robot, "type": "game", "durationSec": 80},
            {**train, "type": "game_action", "action": "level_start",
             "detail": {"level": 18, "step": 4, "track": "Sylaby", "word": 2}},
            {**train, "type": "game_level", "success": True},
            {**train, "type": "game_start"},
            {**train, "type": "game_level", "success": False, "reason": "exit"},
        ]
        raw = "\n".join(json.dumps({"ts": now.isoformat(), **ev}) for ev in events)
        states = {robot["id"]: {"maxUnlocked": 19}}
        summary = kids_lib.summarize_events(raw, {}, 7, now, game_states=states)
        self.assertNotIn("odblokowany poz. 20", summary)
        rows = {r["game_id"]: r for r in kids_lib.build_game_insights(raw, 7, now, game_states=states)}
        self.assertEqual(rows[robot["id"]]["independent_levels"], [163])
        self.assertEqual(rows[robot["id"]]["dropoff"], "poz. 163 (1×)")
        self.assertEqual(rows[train["id"]]["dropoff"], "poz. 18 (1×)")
        self.assertIn("Sylaby 4", kids_lib.build_coach_brief(raw, {}, 7, now))
        self.assertIn("poz.163", kids_lib.format_timeline(raw, now=now))
        # W starszym zapisie Pociągu step to numer słowa od zera, także po wznowieniu.
        old = [
            {"type": "game_action", "action": "level_start", "detail": {"level": 10, "step": 2}},
            {"type": "game_level", "level": 10, "success": True},
        ]
        raw = "\n".join(json.dumps({"ts": now.isoformat(), "id": train["id"], **ev}) for ev in old)
        self.assertEqual(kids_lib.build_game_insights(raw, 7, now)[0]["independent_levels"], [10])

    def test_granular_telemetry_taps_bounces_and_blocked(self) -> None:
        now = datetime(2026, 12, 19, 14, 0, tzinfo=timezone.utc)
        evs = [
            {"ts": "2026-12-19T13:00:00.123+00:00", "type": "screen_view", "screen": "home", "orientation": "port"},
            {"ts": "2026-12-19T13:00:01.000+00:00", "type": "ui_touch", "screen": "home", "x": 300, "y": 500},
            {"ts": "2026-12-19T13:00:01.050+00:00", "type": "ui_tap", "screen": "home", "target": "locked_episode:ep2", "title": "Odcinek 2", "blocked": True},
            {"ts": "2026-12-19T13:00:05.000+00:00", "type": "game_tap", "id": "sudoku-mario", "kind": "tap", "x": 500, "y": 500, "target": "button.cell"},
            {"ts": "2026-12-19T13:00:06.000+00:00", "type": "game_action", "id": "sudoku-mario", "action": "hint"},
            {"ts": "2026-12-19T13:00:09.000+00:00", "type": "game", "id": "sudoku-mario", "title": "Obrazkowe Sudoku", "durationSec": 4, "taps": 1, "completed": False},
        ]
        raw = "\n".join(json.dumps(x) for x in evs)
        summary = kids_lib.summarize_events(raw, {}, days=7, now=now)
        self.assertIn("1 szybkie wyjście", summary)
        self.assertIn("1 dotknięcie", summary)
        self.assertIn("Telemetria surowa: 2 dotknięcia, 1 kliknięcie UI, 1 akcja w grze, 1 otwarcie ekranu", summary)
        self.assertIn("Próby wejścia w zablokowane (1): Odcinek 2", summary)

    def test_anomalies_identify_repeated_taps_in_one_part_of_one_board(self) -> None:
        now = datetime(2026, 12, 19, 14, 0, tzinfo=timezone.utc)
        tap = {"ts": now.isoformat(), "type": "game_tap", "id": "pomoz-robotowi", "kind": "tap",
               "level": 5, "target": "body:5 / 20", "x": 100, "y": 120}
        scattered = [dict(tap, x=x, y=y) for x in (100, 500, 900) for y in (100, 500, 900)]
        events = scattered + [dict(tap, kind="drag"), dict(tap, kind="cancel"), dict(tap, level=6),
                              dict(tap, level=0), dict(tap, x=None), dict(tap, target="button#go")]

        def alerts():
            return kids_lib.detect_telemetry_anomalies("\n".join(map(json.dumps, events)), 7, now)

        self.assertFalse(alerts())
        events += [dict(tap, x=105 + i, target="body:zmiana tekstu") for i in range(5)]
        [alert] = alerts()
        self.assertEqual(alert["code"], "dead_tap_hotspot")
        self.assertIn("poziom 5", alert["summary"])
        self.assertIn("u góry po lewej", alert["summary"])
        self.assertIn("6×", alert["summary"])
        self.assertNotIn("body", alert["summary"])

    def test_video_and_audio_use_watched_and_listened_not_media_duration(self) -> None:
        now = datetime(2026, 12, 19, 14, 0, tzinfo=timezone.utc)
        evs = [
            {"ts": "2026-12-19T13:00:00+00:00", "type": "video", "id": "v1", "title": "Odc 1",
             "watchedSec": 60, "durationSec": 1200, "positionSec": 60, "completed": False},
            {"ts": "2026-12-19T13:10:00+00:00", "type": "audio", "id": "a1", "title": "Bajka 1",
             "listenedSec": 120, "durationSec": 1800, "positionSec": 120, "completed": False},
        ]
        summary = kids_lib.summarize_events("\n".join(json.dumps(x) for x in evs), {}, days=7, now=now)
        self.assertIn("Filmy: 1.0 min (1 sesja)", summary)
        self.assertIn("Słuchanie: 2.0 min (1 sesja)", summary)
        self.assertNotIn("20.0 min", summary)
        self.assertNotIn("Słuchanie: 30.0 min", summary)
        self.assertNotIn("Filmy: 30.0 min", summary)

    def test_validate_rejects_invalid_game_id_characters(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            lib = Path(td)
            kids_lib.init_library_layout(lib)
            gfile = lib / "games" / "bad" / "index.html"
            gfile.parent.mkdir(parents=True)
            gfile.write_text("<html></html>", encoding="utf-8")
            manifest = {
                "version": 1,
                "videos": [],
                "audio": [],
                "games": [{"id": "sudoku.mario", "title": "Złe ID", "entry": "games/bad/index.html"}],
                "externalApps": [],
            }
            errs = kids_lib.validate_manifest(lib, manifest)
            self.assertTrue(any("nieprawidłowe id gry" in e for e in errs))

    def test_coach_brief_generates_actionable_recommendations(self) -> None:
        now = datetime(2026, 12, 19, 14, 0, tzinfo=timezone.utc)
        evs = [
            {"ts": "2026-12-19T13:00:00+00:00", "type": "game_level", "id": "wyjedz-autkiem", "title": "Wyjedź autkiem",
             "level": 1, "success": True, "mistakes": 0, "hints": 0, "moves": 3, "timeSec": 6},
            {"ts": "2026-12-19T13:01:00+00:00", "type": "game_level", "id": "wyjedz-autkiem", "title": "Wyjedź autkiem",
             "level": 2, "success": True, "mistakes": 0, "hints": 0, "moves": 4, "timeSec": 7},
            {"ts": "2026-12-19T13:02:00+00:00", "type": "game_level", "id": "wyjedz-autkiem", "title": "Wyjedź autkiem",
             "level": 3, "success": True, "mistakes": 0, "hints": 0, "moves": 4, "timeSec": 8},
            {"ts": "2026-12-19T13:05:00+00:00", "type": "game", "id": "wyjedz-autkiem", "title": "Wyjedź autkiem",
             "durationSec": 360, "levelsCleared": 3, "completed": False},
            {"ts": "2026-12-19T13:10:00+00:00", "type": "video", "id": "v1", "title": "Jak działa koparka",
             "watchedSec": 180, "durationSec": 300, "completed": False},
        ]
        brief = kids_lib.build_coach_brief(
            "\n".join(json.dumps(x) for x in evs),
            {},
            days=7,
            now=now,
            manifest={
                "games": [
                    {"id": "wyjedz-autkiem", "title": "Wyjedź autkiem"},
                    {"id": "szachy-mario", "title": "Szachy Odkrywcy", "unlockDate": "2026-12-19"},
                    {"id": "geografia-mario", "title": "Podróże po Świecie", "unlockDate": "2026-12-22"},
                ]
            },
            game_states={"wyjedz-autkiem": {"maxUnlocked": 3}},
        )
        self.assertIn("Szybkie rozwiązania", brief)
        self.assertIn("Dostępne bez sesji w tym okresie** — Szachy Odkrywcy", brief)
        self.assertIn("co drugi dzień jedna** — Szachy Odkrywcy, Podróże po Świecie\n", brief)
        self.assertIn("Jak działa koparka", brief)
        self.assertIn("Zabawa poza ekranem", brief)
        self.assertIn("Telefon nie podał jeszcze, ile plansz jest zaliczonych.", brief)
        self.assertIn("Zapis gier obejmuje tylko jeden dzień", brief)
        self.assertNotIn("Za półmetkiem", brief)

    def test_coach_opens_with_the_game_where_child_got_stuck(self) -> None:
        now = datetime.now(timezone.utc)
        card = {"goal": "Cel.", "observe": "Patrz.", "challenge": "Trudniej."}
        manifest = {"games": [
            {"id": gid, "title": title, "learning": {**card, "home": f"Dom: {title}."}}
            for gid, title in (("most", "Mosty"), ("waga", "Waga"), ("rzeka", "Rzeka"), ("farby", "Farby"))
        ]}

        def ev(minute: int, gid: str, **rest) -> dict:
            return {"ts": (now - timedelta(minutes=90 - minute)).isoformat(), "id": gid, **rest}

        def board(minute: int, gid: str, level: int, success: bool, **rest) -> dict:
            return ev(minute, gid, type="game_level", level=level, success=success, **rest)

        def top(events: list[dict]) -> str:
            brief = kids_lib.build_coach_brief("\n".join(map(json.dumps, events)), {}, 7, now, manifest)
            return brief.split("## 2.")[0]

        lost = [e for m in (1, 2, 3) for e in (ev(m, "most", type="game_action", action="level_start"), board(m, "most", 3, False))]
        solo = [board(10 + n, "waga", n, True, moves=3, timeSec=20) for n in (1, 2, 3)]
        first = top(lost + solo)
        self.assertIn("Dom: Mosty.", first)
        self.assertIn("Plansza 3: 3 podejścia z rzędu bez wygranej", first)
        self.assertIn("Radzi sobie samo** — Waga (3 plansze)", first)
        # Późniejsza wygrana na tej planszy kończy sprawę: wraca ostatnia gra.
        self.assertIn("Dom: Waga.", top(lost + [board(4, "most", 3, True)] + solo))
        # Plansza porzucona trzy razy po dłuższej zabawie też jest trudna. Wyjście po nieudanym sprawdzeniu to nadal to samo podejście.
        def quits(sec: int) -> list[dict]:
            return [board(m, "most", 3, False, scored=False, reason=why, timeSec=sec) for m, why in ((1, "switch"), (2, "exit"), (3, "exit"))]

        quit_after = quits(35)
        starts = [ev(m, "most", type="game_action", action="level_start") for m in (1, 2, 3)]
        self.assertIn("Plansza 3: 3 podejścia z rzędu bez wygranej", top([e for pair in zip(starts, quit_after) for e in pair] + solo))
        self.assertNotIn("Plansza 3:", top([e for pair in zip(starts, quits(6)) for e in pair] + solo), "krótkie zajrzenie to nie próba")
        self.assertIn("Dom: Waga.", top([e for m in (0, 1) for e in (starts[m], board(m + 1, "most", 3, False), quit_after[m])] + solo))
        # Trzy wejścia bez ukończonej planszy to też utknięcie, ale nie w zabawie bez plansz.
        visits = [ev(m, gid, type="game", durationSec=20) for gid in ("rzeka", "farby") for m in (20, 21, 22)]
        left = [board(m, "rzeka", 1, False, reason="exit") for m in (20, 21, 22)]
        first = top(solo + left + visits)
        self.assertIn("Dom: Rzeka.", first)
        self.assertIn("3 wejścia i żadnej ukończonej planszy", first)
        self.assertNotIn("Farby (", first)

        # Terminal pokazuje samą górę. Reszta zostaje w pliku, bo inaczej wypychała ją poza ekran.
        with tempfile.TemporaryDirectory() as td:
            lib = Path(td)
            (lib / "reports").mkdir()
            (lib / "library.json").write_text(json.dumps({"version": 1, **manifest}), encoding="utf-8")
            (lib / "reports" / "events.jsonl").write_text("\n".join(map(json.dumps, lost + solo)), encoding="utf-8")
            with contextlib.redirect_stdout(io.StringIO()) as shown:
                kids_lib.cmd_coach(argparse.Namespace(library=lib, days=7))
            self.assertIn("Dom: Mosty.", shown.getvalue())
            self.assertNotIn("## 2.", shown.getvalue())
            self.assertIn("## 2.", (lib / "reports" / "coach-brief.md").read_text(encoding="utf-8"))

    def test_reports_distinguish_returns_attempts_and_progress(self) -> None:
        now = datetime(2026, 12, 19, 14, 0, tzinfo=timezone.utc)
        events = [
            {"type": "game_start", "ts": "2026-12-18T23:59:30+01:00"},
            {"type": "game_level", "level": 0, "success": True, "hints": 3},
            {"type": "game_level", "level": 8, "success": True, "scored": False, "hints": 4},
            {"type": "game_level", "level": 2, "success": False, "mistakes": 1},
            {"type": "game_level", "level": 2, "success": False, "reason": "switch", "hints": 1},
            {"type": "game_level", "level": "błąd", "success": True},
            {"type": "game_level", "level": 9, "success": "false"},
            {"type": "game_level", "level": 3, "success": True, "timeSec": "kilka"},
            {"type": "game_action", "action": "help_open"},
            {"type": "game_action", "action": "intro_close"},
            {"type": "game", "durationSec": []},
            {"type": "game", "durationSec": 40},
            {"type": "game", "durationSec": 900, "id": "inne", "profile": "gosc", "voiceClips": 200},
            {"type": "game", "durationSec": 900, "id": "inne", "profile": "siostra"},
            {"type": "game", "durationSec": 900, "id": "inne", "ts": None, "tsMs": 1},
            {"type": "game", "durationSec": 900, "id": "inne", "ts": "2027-01-01T10:00:00Z"},
        ]
        raw = "\n".join(json.dumps({"id": "gra", "ts": "2026-12-19T00:00:10+01:00", **ev}) for ev in events)
        summary = kids_lib.summarize_events(raw, {}, 7, now)
        self.assertIn("Gry: 0.7 min (1 sesja)", summary)
        self.assertIn("poziomy: 0/1", summary)
        self.assertNotIn("inne", summary)
        self.assertFalse(kids_lib.detect_telemetry_anomalies(raw, 7, now))
        [row] = kids_lib.build_game_insights(raw, 7, now, game_states={"gra": {"maxUnlocked": 6}})
        self.assertEqual((row["wins"], row["fails"], row["max_level"]), (0, 1, 0))
        self.assertEqual((row["return_days"], row["dropoff"], row["verdict"]), (0, "—", "Jedna próba"))
        self.assertEqual(row["help_opens"], 1)
        brief = kids_lib.build_coach_brief(raw, {}, 7, now)
        self.assertIn("Zapis gier obejmuje tylko jeden dzień", brief)
        self.assertNotIn("pominięto wstęp", brief)
        raw += '\n{"type":"game","id":"gra","ts":"2026-12-19T12:00:00+01:00","durationSec":20}'
        raw += '\n{"type":"game_level","id":"gra","ts":"2026-12-19T13:00:00+01:00","level":4,"success":false,"scored":false,"reason":"exit","mistakes":3}'
        [again] = kids_lib.build_game_insights(raw, 7, now)
        self.assertEqual(again["return_days"], 1)
        self.assertEqual((again["dropoff"], again["fails"]), ("poz. 4 (1×)", 1))
        self.assertNotIn("tylko jeden dzień", kids_lib.build_coach_brief(raw, {}, 7, now))

    def test_reports_distinguish_hint_clicks_from_assistance_and_repeated_checks(self) -> None:
        now = datetime(2026, 12, 19, 16, 0, tzinfo=timezone.utc)
        # Rury po resecie nadal pamiętają pierwszą wskazówkę. Mosty raportują kolejne
        # próby obciążeniowe jednej konstrukcji z narastającym licznikiem błędów.
        tube = {"id": "wieza-rur", "level": 1}
        bridge = {"id": "mosty-i-kratownice", "level": 5}
        mission = {"id": "misje-poza-ekranem", "level": 0}
        events = [
            {**tube, "type": "game_action", "action": "hint"},
            {**tube, "type": "game_level", "success": False, "hints": 1},
            {**tube, "type": "game_action", "action": "level_start"},
            {**tube, "type": "game_action", "action": "hint"},
            {**tube, "type": "game_level", "success": True, "hints": 2},
            {**tube, "type": "game_action", "action": "hint", "level": 0},
            {**tube, "type": "game_level", "success": False, "scored": False, "reason": "switch"},
            {**tube, "type": "game", "durationSec": 70, "attemptsWithMistakes": 0, "hints": 2},
            {**bridge, "type": "game_action", "action": "level_start"},
            *[{**bridge, "type": "game_level", "success": False, "mistakes": n} for n in (1, 2, 3)],
            *[{**mission, "type": "game_action", "action": "hint_blocked"} for _ in range(6)],
            {**mission, "type": "game_level", "success": True},
            {**tube, "type": "game_action", "action": "hint", "profile": "gosc"},
        ]
        raw = "\n".join(json.dumps({"ts": "2026-12-19T15:00:00Z", **ev}) for ev in events)
        self.assertFalse(kids_lib.detect_telemetry_anomalies(raw, 7, now))
        summary = kids_lib.summarize_events(raw, {}, 7, now)
        self.assertIn("użycia 💡=2", summary)
        self.assertIn("próby z błędami=3", summary)
        rows = {r["game_id"]: r for r in kids_lib.build_game_insights(raw, 7, now)}
        self.assertEqual(rows["wieza-rur"]["hint_uses"], 2)
        self.assertEqual(rows["wieza-rur"]["assisted_wins"], 1)
        self.assertEqual(rows["mosty-i-kratownice"]["attempts_with_mistakes"], 3)
        table = "\n".join(kids_lib.format_insights_table(list(rows.values())))
        self.assertIn("z pomocą 1", table)
        timeline = kids_lib.format_timeline(raw, now=now)
        self.assertNotIn("❌ wieza-rur poz.1 (switch)", timeline)
        self.assertNotIn("✅ misje-poza-ekranem", timeline)
        self.assertEqual(timeline.count("[hint]"), 3)

        blocked = [{"type": "game_action", "action": "hint_blocked"}] * 5
        blocked.append({"type": "game_level", "success": False, "hints": 2})
        raw = "\n".join(json.dumps({"ts": now.isoformat(), **tube, **ev}) for ev in blocked)
        [alert] = kids_lib.detect_telemetry_anomalies(raw, 7, now)
        self.assertIn("po wykorzystaniu limitu", alert["summary"])
        self.assertIn("5×", alert["summary"])
        self.assertNotIn("0 z 0", alert["summary"])
        self.assertNotIn("Częste podpowiedzi", alert["summary"])
        self.assertEqual("medium", alert["severity"])
        raw = json.dumps({"ts": now.isoformat(), **tube, "type": "game_level", "success": False, "hints": 3})
        [alert] = kids_lib.detect_telemetry_anomalies(raw, 7, now)
        self.assertIn("nieukończonej próbie", alert["summary"])
        self.assertNotIn("0 z 0", alert["summary"])

    def test_coach_uses_phone_snapshot_and_picks_related_unlocked_expedition(self) -> None:
        now = datetime(2026, 12, 19, 14, 0, tzinfo=timezone.utc)
        snapshot = {"course": {"g1": [12, 24], "g2": [3, 40, 1], "g3": [0, 15], "dawna-gra": [9, 9]},
                    "rotation": {"games": {"g2": {"lastPlayed": "2026-12-18"}}}}
        manifest = {
            "games": [
                {"id": "g1", "title": "Pierwsza"},
                {"id": "g2", "title": "Druga", "unlockDate": "2027-01-10", "learning": {"requiresAny": ["g1"]}},
                {"id": "g3", "title": "Trzecia", "unlockDate": "2027-01-11", "learning": {"requiresAny": ["g2"]}},
            ],
            "expeditions": [
                {"gameId": "g3", "title": "Późniejsza wyprawa"},
                {"gameId": "g2", "title": "Właściwa wyprawa", "episodeId": "e2", "trackId": "t1"},
            ],
            "videos": [{"unlockPerDay": 1, "episodes": [
                {"id": "e1", "title": "Pierwszy odcinek"},
                {"id": "e2", "title": "Film o rzece"},
            ]}],
            "audio": [{"tracks": [{"id": "t1", "title": "Szum wody"}]}],
        }
        brief = kids_lib.build_coach_brief("", snapshot, 7, now, manifest)
        self.assertIn("Za półmetkiem** — Pierwsza (12 z 24)\n- **W drodze** — Druga (3 z 40, w tym przeczytane: 1)\n", brief)
        self.assertIn("Właściwa wyprawa", brief)
        self.assertNotIn("Późniejsza wyprawa", brief)
        self.assertIn("co drugi dzień jedna** — Trzecia\n", brief)
        self.assertIn("Szum wody", brief)
        self.assertNotIn("Film o rzece", brief)
        snapshot["completedVideos"] = {"e1": "2026-12-19"}
        self.assertNotIn("Film o rzece", kids_lib.build_coach_brief("", snapshot, 7, now, manifest))
        snapshot["completedVideos"] = {"e1": "2026-12-18"}
        self.assertIn("Film o rzece", kids_lib.build_coach_brief("", snapshot, 7, now, manifest))
        snapshot["completedVideos"]["e2"] = "2026-12-19"
        self.assertIn("Film o rzece", kids_lib.build_coach_brief("", snapshot, 7, now, manifest))

    def test_validate_rejects_bad_unlock_date_and_unknown_group(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            lib = Path(td)
            kids_lib.init_library_layout(lib)
            gfile = lib / "games" / "g1" / "index.html"
            gfile.parent.mkdir(parents=True)
            gfile.write_text("<html></html>", encoding="utf-8")
            for bad_date in ("19-12-2026", "2026-99-99", "2026-02-30"):
                manifest = {
                    "version": 1,
                    "videos": [],
                    "audio": [],
                    "games": [{"id": "g1", "title": "Gra", "entry": "games/g1/index.html", "unlockDate": bad_date}],
                    "externalApps": [],
                }
                errs = kids_lib.validate_manifest(lib, manifest)
                self.assertTrue(any("unlockDate" in e for e in errs), f"Expected error for {bad_date}")

            bad_group = {
                "version": 1,
                "maxVisibleGames": 2,
                "adventure": {"id": "missing", "title": "", "hash": "../bad"},
                "videos": [],
                "audio": [],
                "games": [{"id": "g1", "title": "Gra", "entry": "games/g1/index.html", "group": "kosmos", "tier": "hardcore"}],
                "externalApps": [],
            }
            errs = kids_lib.validate_manifest(lib, bad_group)
            self.assertTrue(any("nieznana grupa" in e for e in errs))
            self.assertTrue(any("nieznany tier" in e for e in errs))
            self.assertTrue(any("maxVisibleGames" in e for e in errs))
            self.assertTrue(any("adventure: id" in e for e in errs))
            self.assertTrue(any("adventure: nieprawidłowy hash" in e for e in errs))

    def test_verify_reload_status_rejects_load_error_owner_false_and_mismatch(self) -> None:
        manifest = {
            "videos": [{"id": "s1", "episodes": [{"id": "e1"}, {"id": "e2"}]}],
            "audio": [{"id": "a1"}],
            "games": [{"id": "g1"}, {"id": "g2"}, {"id": "g3"}],
        }
        self.assertEqual(
            kids_lib.verify_reload_status("owner=true usageAccess=true library=1s/2v/1a/3g pin=true", manifest),
            [],
        )
        errs_err = kids_lib.verify_reload_status("owner=true library=0s/0v/0a/0g loadError=invalid_manifest", manifest)
        self.assertTrue(any("loadError=invalid_manifest" in e for e in errs_err))
        self.assertTrue(any("oczekiwano 1s/2v/1a/3g" in e for e in errs_err))
        errs_owner = kids_lib.verify_reload_status("owner=false library=1s/2v/1a/3g", manifest)
        self.assertTrue(any("owner=false" in e for e in errs_owner))

    def test_neutral_exit_not_diagnosed_as_too_hard(self) -> None:
        attempts = [
            {"level": 1, "success": False, "reason": "exit", "mistakes": 0, "hints": 0, "timeSec": 62},
        ]
        self.assertEqual(kids_lib.diagnose_game_difficulty(attempts), "")
        mixed = [
            {"level": 1, "success": True, "mistakes": 0, "hints": 0, "timeSec": 20},
            {"level": 2, "success": False, "reason": "exit", "mistakes": 0, "hints": 0, "timeSec": 2},
        ]
        self.assertEqual(kids_lib.diagnose_game_difficulty(mixed), "Jedna próba")
        struggled_exit = [
            {"level": 1, "success": False, "reason": "exit", "mistakes": 3, "hints": 0, "timeSec": 50},
        ]
        self.assertEqual(kids_lib.diagnose_game_difficulty(struggled_exit), "Przerwano po błędach")

    def test_format_timeline_reconstructs_moves_hints_and_taps(self) -> None:
        now = datetime(2026, 12, 19, 15, 0, tzinfo=timezone.utc)
        evs = [
            {"ts": "2026-12-19T14:55:07+00:00", "tsMs": 1797692107000, "type": "game_level", "id": "wyjedz-autkiem", "level": 5, "success": True, "mistakes": 0, "hints": 2, "moves": 4, "timeSec": 7},
            {"ts": "2026-12-19T14:55:00+00:00", "tsMs": 1797692100000, "type": "game_start", "id": "wyjedz-autkiem", "title": "Wyjedź autkiem", "orientation": "port"},
            {"ts": "2026-12-19T14:55:01+00:00", "tsMs": 1797692101000, "type": "ui_tap", "screen": "home", "target": "category:game", "title": "Gry"},
            {"ts": "2026-12-19T14:55:02+00:00", "tsMs": 1797692102000, "type": "game_action", "id": "wyjedz-autkiem", "action": "hint_blocked", "detail": {"level": 5, "hintsUsed": 2}, "msSincePrev": 900},
            {"ts": "2026-12-19T14:55:05+00:00", "tsMs": 1797692105000, "type": "game_tap", "id": "wyjedz-autkiem", "kind": "drag", "level": 5, "x": 400, "y": 500, "dx": 180, "dy": 0, "durMs": 150, "target": "div.block[block=0]:🚗", "msSincePrev": 1200},
            {"ts": "2026-12-19T14:55:06+00:00", "tsMs": 1797692106000, "type": "game_action", "id": "wyjedz-autkiem", "action": "auto_exit", "detail": {"level": 5, "from": 1, "to": 3}},
        ]
        raw = "\n".join(json.dumps(x) for x in evs)
        summary_tl = kids_lib.format_timeline(raw, days=2, game_filter="wyjedz-autkiem", detail=False, now=now)
        self.assertIn("hint_blocked", summary_tl)
        self.assertIn("auto_exit", summary_tl)
        self.assertIn("poz.5", summary_tl)
        self.assertNotIn("div.block[block=0]", summary_tl)
        self.assertLess(summary_tl.index("START GRY"), summary_tl.index("poz.5"))
        detail_tl = kids_lib.format_timeline(raw, days=2, game_filter="wyjedz-autkiem", detail=True, now=now)
        self.assertIn("div.block[block=0]", detail_tl)
        self.assertIn("+1200ms", detail_tl)
        all_detail = kids_lib.format_timeline(raw, days=2, game_filter=None, detail=True, now=now)
        self.assertIn("UI home -> category:game (Gry)", all_detail)

    def test_voice_pack_key_contract_matches_java(self) -> None:
        import importlib.util
        vp_path = Path(__file__).resolve().parent.parent / "kids" / "voice_pack.py"
        spec = importlib.util.spec_from_file_location("voice_pack", vp_path)
        assert spec and spec.loader
        vp = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(vp)

        cleaned = vp.clean_text("🎉  Brawo! 💡 Świetny plan ⬅️  ")
        self.assertEqual(cleaned, "Brawo! Świetny plan")
        self.assertEqual(vp.norm_lang(None), "pl-PL")
        self.assertEqual(vp.norm_lang("en-GB"), "en-US")
        k1 = vp.clip_key("pl-PL", "🎉 Brawo!  Świetny plan")
        k2 = vp.clip_key("pl", "brawo! świetny plan")
        self.assertEqual(len(k1), 32)
        self.assertEqual(k1, k2)
        self.assertNotEqual(k1, vp.clip_key("en-US", "Brawo! Świetny plan"))
        self.assertTrue(vp.SAFE_NAME_RE.match(vp.clip_filename("pl-PL", k1)))
        self.assertFalse(vp.SAFE_NAME_RE.match("../evil.m4a"))

    def test_detect_telemetry_anomalies_catches_hint_abuse_stuck_wall_and_cruise(self) -> None:
        now = datetime(2026, 12, 19, 16, 0, tzinfo=timezone.utc)
        evs = [
            # Farma podpowiedzi w klocki-mario
            {"ts": "2026-12-19T15:00:00+00:00", "type": "game_level", "id": "klocki-mario", "level": 1, "success": True, "mistakes": 0, "hints": 3, "moves": 4, "timeSec": 12},
            {"ts": "2026-12-19T15:01:00+00:00", "type": "game_level", "id": "klocki-mario", "level": 2, "success": True, "mistakes": 0, "hints": 2, "moves": 4, "timeSec": 15},
            {"ts": "2026-12-19T15:02:00+00:00", "type": "game_action", "id": "klocki-mario", "action": "hint_blocked"},
            # Ściana trudności w wieza-rur (2 nieudane próby z błędami)
            {"ts": "2026-12-19T15:05:00+00:00", "type": "game_level", "id": "wieza-rur", "level": 1, "success": False, "mistakes": 4, "hints": 1, "moves": 12, "timeSec": 45},
            {"ts": "2026-12-19T15:06:00+00:00", "type": "game_level", "id": "wieza-rur", "level": 1, "success": False, "mistakes": 4, "hints": 0, "moves": 10, "timeSec": 40},
            # Zbyt łatwe tempo w waga-z-klockami (4 szybkie bezbłędne z rzędu)
            {"ts": "2026-12-19T15:10:00+00:00", "type": "game_level", "id": "waga-z-klockami", "level": 1, "success": True, "mistakes": 0, "hints": 0, "moves": 2, "timeSec": 5},
            {"ts": "2026-12-19T15:10:10+00:00", "type": "game_level", "id": "waga-z-klockami", "level": 2, "success": True, "mistakes": 0, "hints": 0, "moves": 2, "timeSec": 6},
            {"ts": "2026-12-19T15:10:20+00:00", "type": "game_level", "id": "waga-z-klockami", "level": 3, "success": True, "mistakes": 0, "hints": 0, "moves": 2, "timeSec": 4},
            {"ts": "2026-12-19T15:10:30+00:00", "type": "game_level", "id": "waga-z-klockami", "level": 4, "success": True, "mistakes": 0, "hints": 0, "moves": 2, "timeSec": 7},
            # Przypadkowe cofanie gestem
            {"ts": "2026-12-19T15:15:00+00:00", "type": "game_action", "id": "wyjedz-autkiem", "action": "back_swipe_blocked"},
            {"ts": "2026-12-19T15:15:10+00:00", "type": "game_action", "id": "wyjedz-autkiem", "action": "back_swipe_blocked"},
        ]
        raw = "\n".join(json.dumps(x) for x in evs)
        alerts = kids_lib.detect_telemetry_anomalies(raw, days=7, now=now)
        by_key = {(a["game_id"], a["code"]) for a in alerts}
        self.assertIn(("klocki-mario", "hint_abuse"), by_key)
        self.assertIn(("wieza-rur", "stuck_wall"), by_key)
        self.assertIn(("waga-z-klockami", "too_easy_cruise"), by_key)
        self.assertIn(("wyjedz-autkiem", "edge_back_friction"), by_key)
        rep = kids_lib.format_anomalies_report(alerts, days=7)
        self.assertIn("Częste podpowiedzi", rep)
        self.assertIn("Powtarzające się próby z błędami", rep)

    def test_anomaly_edge_cases_single_fail_avg_moves_and_improvement_trend(self) -> None:
        now = datetime(2026, 12, 19, 16, 0, tzinfo=timezone.utc)
        evs = [
            # Pojedynczy trudny start NIE powinien wywoływać stuck_wall
            {"ts": "2026-12-19T15:00:00+00:00", "type": "game_level", "id": "pierwsza-proba", "level": 1, "success": False, "mistakes": 6, "hints": 0, "moves": 15, "timeSec": 30},
            # avg_moves liczone tylko po wygranych: 5 czystych wygranych po 8 ruchów + 1 porażka ze 120 ruchami != brute_force
            {"ts": "2026-12-19T15:01:00+00:00", "type": "game_level", "id": "doprowadz-wode", "level": 1, "success": False, "mistakes": 1, "hints": 0, "moves": 120, "timeSec": 50},
            *[
                {"ts": f"2026-12-19T15:0{i+1}:00+00:00", "type": "game_level", "id": "doprowadz-wode", "level": i, "success": True, "mistakes": 0, "hints": 0, "moves": 8, "timeSec": 15}
                for i in range(1, 6)
            ],
            # Trend poprawy: stara farma podpowiedzi, potem 4 czyste wygrane bez podpowiedzi -> severity "low"
            {"ts": "2026-12-19T15:10:00+00:00", "type": "game_level", "id": "wyjedz-autkiem", "level": 1, "success": True, "mistakes": 0, "hints": 3, "moves": 5, "timeSec": 15},
            *[
                {"ts": f"2026-12-19T15:1{i}:00+00:00", "type": "game_level", "id": "wyjedz-autkiem", "level": i + 1, "success": True, "mistakes": 0, "hints": 0, "moves": 6, "timeSec": 16}
                for i in range(1, 5)
            ],
        ]
        alerts = kids_lib.detect_telemetry_anomalies("\n".join(json.dumps(x) for x in evs), days=7, now=now)
        by_key = {(a["game_id"], a["code"]): a for a in alerts}
        self.assertNotIn(("pierwsza-proba", "stuck_wall"), by_key)
        self.assertNotIn(("doprowadz-wode", "brute_force_mashing"), by_key)
        self.assertIn(("wyjedz-autkiem", "hint_abuse"), by_key)
        self.assertEqual(by_key[("wyjedz-autkiem", "hint_abuse")]["severity"], "low")
        self.assertIn("poprawa", by_key[("wyjedz-autkiem", "hint_abuse")]["summary"])

    def test_validate_allow_missing_media_for_clean_clone(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            lib = Path(td)
            kids_lib.init_library_layout(lib)
            gfile = lib / "games" / "g1" / "index.html"
            gfile.parent.mkdir(parents=True)
            gfile.write_text("<html></html>", encoding="utf-8")
            manifest = {
                "version": 1,
                "videos": [{"id": "s1", "title": "S", "episodes": [{"id": "e1", "title": "E", "file": "videos/s1/e1.mp4"}]}],
                "audio": [{"id": "a1", "title": "A", "tracks": [{"id": "t1", "title": "T", "file": "audio/a1/t1.m4a"}]}],
                "music": [{"title": "Mozart", "file": "music/001.m4a"}],
                "games": [{"id": "g1", "title": "Gra", "entry": "games/g1/index.html"}],
                "externalApps": [],
            }
            self.assertTrue(len(kids_lib.validate_manifest(lib, manifest)) >= 3)
            self.assertEqual(kids_lib.validate_manifest(lib, manifest, allow_missing_media=True), [])
            # Brak pliku gry nadal musi być błędem nawet przy allow_missing_media=True!
            manifest["games"].append({"id": "g2", "title": "Brak", "entry": "games/g2/index.html"})
            errs = kids_lib.validate_manifest(lib, manifest, allow_missing_media=True)
            self.assertTrue(any("games/g2/index.html" in e for e in errs))

    def test_validate_learning_graph_cycles_and_expeditions(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            lib = Path(td)
            kids_lib.init_library_layout(lib)
            for gid in ("g1", "g2"):
                p = lib / "games" / gid / "index.html"
                p.parent.mkdir(parents=True)
                p.write_text("<html></html>", encoding="utf-8")
            manifest = {
                "version": 1,
                "videos": [{"id": "s1", "title": "S", "episodes": [{"id": "e1", "title": "E", "file": "videos/s1/e1.mp4"}]}],
                "audio": [{"id": "a1", "title": "A", "tracks": [{"id": "t1", "title": "T", "file": "audio/a1/t1.m4a"}]}],
                "games": [
                    {"id": "g1", "title": "G1", "entry": "games/g1/index.html", "learning": {"domain": "maszyny", "stage": 1, "requiresAny": []}},
                    {"id": "g2", "title": "G2", "entry": "games/g2/index.html", "learning": {"domain": "maszyny", "stage": 2, "requiresAny": ["g1"]}},
                ],
                "expeditions": [{"id": "exp1", "title": "Wyprawa", "gameId": "g1", "episodeId": "e1", "trackId": "t1"}],
                "externalApps": [],
            }
            self.assertEqual(kids_lib.validate_manifest(lib, manifest, allow_missing_media=True), [])

            # Cykl g1 -> g2 -> g1 musi zostać odrzucony
            manifest["games"][0]["learning"]["requiresAny"] = ["g2"]
            errs = kids_lib.validate_manifest(lib, manifest, allow_missing_media=True)
            self.assertTrue(any("cykl" in e for e in errs), errs)

            # Nieznana gra i zły odcinek w wyprawie muszą zostać odrzucone
            manifest["games"][0]["learning"]["requiresAny"] = ["ghost-game"]
            manifest["expeditions"][0]["episodeId"] = "no-such-ep"
            errs2 = kids_lib.validate_manifest(lib, manifest, allow_missing_media=True)
            self.assertTrue(any("ghost-game" in e for e in errs2), errs2)
            self.assertTrue(any("no-such-ep" in e for e in errs2), errs2)

    def test_voice_pack_v2_extracts_arbitrary_lines_and_catches_mismatch(self) -> None:
        import importlib.util
        vp_path = Path(__file__).resolve().parent.parent / "kids" / "voice_pack.py"
        spec = importlib.util.spec_from_file_location("voice_pack", vp_path)
        assert spec and spec.loader
        vp = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(vp)

        sample = """
        const LINES = {
          // komentarz testowy
          pl: {
            title: "Test",
            m1_intro: "Witaj! " + "Zaczynamy!",
            win: 'Brawo!'
          },
          en: {
            title: "Test",
            m1_intro: "Hello! Let's start!",
            win: "Bravo!"
          },
        };
        """
        tbl = vp.extract_lines_table(sample)
        self.assertEqual(tbl["pl"]["m1_intro"], "Witaj! Zaczynamy!")
        self.assertEqual(tbl["pl"]["win"], "Brawo!")
        self.assertEqual(tbl["en"]["win"], "Bravo!")

        with tempfile.TemporaryDirectory() as td:
            hp = Path(td) / "index.html"
            hp.write_text('const LINES = { pl: { a: "Raz", b: "Dwa" }, en: { a: "One" } };', encoding="utf-8")
            _, issues = vp.extract_game_phrases("demo", hp)
            self.assertTrue(any("b" in iss for iss in issues), issues)

            hp.write_text("""
                const FIRST_GOAL = "Dokończ obrazek jak w lustrze.";
                // UNIFIED_VOICE_JS_START
                const help = {"speech": "Posłuchaj.", "legend": [{"say": "Dotknij, żeby cofnąć."}]};
                // UNIFIED_VOICE_JS_END
            """, encoding="utf-8")
            phrases, issues = vp.extract_game_phrases("demo", hp)
            self.assertFalse(issues)
            self.assertEqual(phrases, [
                ("pl-PL", "Dokończ obrazek jak w lustrze."),
                ("pl-PL", "Posłuchaj."),
                ("pl-PL", "Dotknij, żeby cofnąć."),
            ])

    def test_chunk_shell_args_respects_item_and_quoted_length_limits(self) -> None:
        paths = [f"a{i}" for i in range(250)]
        chunks = list(kids_lib.chunk_shell_args(paths))
        self.assertEqual([len(c) for c in chunks], [100, 100, 50])
        self.assertEqual(sum(chunks, []), paths)
        self.assertEqual(list(kids_lib.chunk_shell_args([])), [])

        # Apostrofy wydłużają polecenie dopiero po shlex.quote.
        quoted = ["it's" * 20] * 10
        chunks = list(kids_lib.chunk_shell_args(quoted, max_chars=400))
        self.assertEqual(sum(chunks, []), quoted)
        self.assertGreater(len(chunks), 2)
        self.assertTrue(all(len(shlex.join(c)) <= 400 for c in chunks))

        # Ścieżka dłuższa od limitu nie ginie ani nie blokuje pozostałych.
        self.assertEqual(list(kids_lib.chunk_shell_args(["a", "b" * 50, "c"], max_chars=10)), [["a"], ["b" * 50], ["c"]])

    def _sync(self, lib: Path, phone: Path) -> str:
        """Uruchamia prawdziwe `kids_lib.py sync` z atrapą adb i zwraca wypisany tekst."""
        bindir = phone.parent / "bin"
        bindir.mkdir(exist_ok=True)
        (bindir / "adb").write_text(FAKE_ADB, encoding="utf-8")
        (bindir / "adb").chmod(0o755)
        env = {
            **os.environ,
            "PATH": f"{bindir}:{os.environ['PATH']}",
            "KIDS_ADB_SERIAL": "fake",
            "FAKE_PHONE": str(phone),
            "PYTHONDONTWRITEBYTECODE": "1",
        }
        res = subprocess.run(
            [sys.executable, str(ROOT / "kids" / "kids_lib.py"), "--library", str(lib), "sync"],
            env=env, capture_output=True, text=True,
        )
        self.assertEqual(res.returncode, 0, res.stdout[-500:] + res.stderr)
        return res.stdout

    def test_sync_splits_mass_delete_and_mkdir_into_small_adb_commands(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            lib, phone = root / "lib", root / "phone"
            kids_lib.init_library_layout(lib)
            game = lib / "games" / "demo"
            for i in range(150):
                (game / f"d{i:03d} it's new").mkdir(parents=True)
                (game / f"d{i:03d} it's new" / "a.txt").write_text(str(i), encoding="utf-8")
            (game / "index.html").write_text("<html></html>", encoding="utf-8")
            data = kids_lib.load_manifest(lib)
            data["games"] = [{"id": "demo", "title": "Demo", "entry": "games/demo/index.html"}]
            kids_lib.write_json_atomic(lib / "library.json", data)

            remote = Path(f"{phone}{kids_lib.REMOTE_LIBRARY}")
            stale_dir = remote / "games" / "_shared" / "voice"
            stale_dir.mkdir(parents=True)
            stale = [stale_dir / f"pl_{i:04d}_{'x' * 60}'s.m4a" for i in range(260)]
            for path in stale:
                path.write_bytes(b"old")

            self._sync(lib, phone)

            commands = (phone / "shell.log").read_text(encoding="utf-8").split("\0")
            for prefix, total in (("rm -f ", 260), ("mkdir -p ", 151)):
                batches = [c for c in commands if c.startswith(prefix) and "&&" not in c]
                sizes = [len(shlex.split(c)) - 2 for c in batches]
                self.assertGreater(len(batches), 1)
                self.assertEqual(sum(sizes), total)
                self.assertLessEqual(max(sizes), kids_lib.MAX_SHELL_ITEMS)
                self.assertLessEqual(max(map(len, batches)), kids_lib.MAX_SHELL_CHARS)

            self.assertFalse([p for p in stale if p.exists()])
            self.assertFalse(stale_dir.exists())
            expected = {
                rel: kids_lib.sha256_file(path) for rel, path in kids_lib.collect_sync_files(lib, data).items()
            }
            self.assertEqual(len(expected), 152)
            saved = json.loads((remote / kids_lib.SYNC_MANIFEST).read_text(encoding="utf-8"))
            self.assertEqual(saved, expected)
            self.assertTrue(all((remote / rel).is_file() for rel in expected))

    def test_sync_keeps_progress_when_reinstalled_phone_comes_back_empty(self) -> None:
        def progress(*games: str) -> str:
            return json.dumps({"rotation": {"games": {gid: {"sessions": 2} for gid in games}}})

        with tempfile.TemporaryDirectory() as td:
            lib, phone = Path(td) / "lib", Path(td) / "phone"
            kids_lib.init_library_layout(lib)
            (lib / "games" / "demo").mkdir(parents=True)
            (lib / "games" / "demo" / "index.html").write_text("<html></html>", encoding="utf-8")
            data = kids_lib.load_manifest(lib)
            data["games"] = [{"id": "demo", "title": "Demo", "entry": "games/demo/index.html"}]
            kids_lib.write_json_atomic(lib / "library.json", data)
            reports, state = lib / "reports", Path(f"{phone}{kids_lib.REMOTE_STATE}")
            for folder in (reports, state):
                (folder / "games").mkdir(parents=True, exist_ok=True)
                (folder / "progress.json").write_text(progress("demo", "inna"), encoding="utf-8")
                (folder / "games" / "demo.json").write_text('{"done": [1, 2, 3]}', encoding="utf-8")

            self.assertNotIn("mniej gier", self._sync(lib, phone))
            self.assertEqual(list(reports.glob("postep-*")), [])

            (state / "progress.json").write_text(progress("demo"), encoding="utf-8")
            (state / "games" / "demo.json").write_text('{"done": [1]}', encoding="utf-8")
            self.assertIn("mniej gier", self._sync(lib, phone))
            [kept] = reports.glob("postep-*")
            for folder, games, done in ((kept, ("demo", "inna"), [1, 2, 3]), (reports, ("demo",), [1])):
                self.assertEqual((folder / "progress.json").read_text(encoding="utf-8").strip(), progress(*games))
                self.assertEqual(json.loads((folder / "games" / "demo.json").read_text(encoding="utf-8")), {"done": done})

            self.assertNotIn("mniej gier", self._sync(lib, phone))
            self.assertEqual(list(reports.glob("postep-*")), [kept])

    def test_voice_pack_credentials_come_only_from_env_and_user_config(self) -> None:
        source = (ROOT / "kids" / "voice_pack.py").read_text(encoding="utf-8")
        self.assertNotIn("/home/", source)
        self.assertNotIn("/Users/", source)
        with tempfile.TemporaryDirectory() as td:
            key = Path(td) / "key.json"
            key.write_text("{}", encoding="utf-8")
            with mock.patch.dict(os.environ, {"HOME": td}, clear=True):
                self.assertIsNone(voice_pack.find_google_credentials())
                os.environ["GOOGLE_TTS_CREDENTIALS"] = str(key)
                self.assertEqual(voice_pack.find_google_credentials(), key)
                self.assertEqual(
                    [c for c in voice_pack.google_cred_candidates() if c],
                    [str(key), str(Path(td) / ".config" / "misiofon" / "gcp-tts.json")],
                )

    @contextlib.contextmanager
    def _voice_build(self):
        """Biblioteka z jedną grą. Synteza, sieć i procesy zgłaszają błąd, a środowisko nie ma klucza."""
        with tempfile.TemporaryDirectory() as td:
            lib = Path(td) / "lib"
            game = lib / "games" / "demo"
            game.mkdir(parents=True)
            (game / "index.html").write_text(
                'const LINES = { pl: { a: "Raz dwa trzy cztery" }, en: { a: "One two three four" } };',
                encoding="utf-8",
            )
            kids_lib.write_json_atomic(
                lib / "library.json",
                {"version": 1, "games": [{"id": "demo", "title": "Demo", "entry": "games/demo/index.html"}]},
            )
            blocked = AssertionError("build nie może tu nic uruchamiać ani wysyłać")

            def run(*argv: str) -> tuple[int, str, str]:
                out, err = io.StringIO(), io.StringIO()
                with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
                    code = voice_pack.main(["build", "--library", str(lib), *argv])
                return code, out.getvalue(), err.getvalue()

            with (
                mock.patch.dict(os.environ, {"HOME": td}, clear=True),
                mock.patch.object(voice_pack, "synthesize_one", side_effect=blocked) as synth,
                mock.patch("urllib.request.urlopen", side_effect=blocked),
                mock.patch("subprocess.run", side_effect=blocked),
                mock.patch("subprocess.check_output", side_effect=blocked),
            ):
                before = sorted(Path(td).rglob("*"))
                yield lib, run
                synth.assert_not_called()
                self.assertEqual(sorted(Path(td).rglob("*")), before)

    def test_voice_build_dry_run_counts_without_network_or_writes(self) -> None:
        with self._voice_build() as (lib, run):
            phrases = voice_pack.enumerate_phrases(lib)
            chars = sum(len(text) for _, _, text in phrases)
            self.assertIn("Raz dwa trzy cztery", [text for _, _, text in phrases])
            for engine in ("edge", "google"):
                code, out, err = run("--engine", engine, "--dry-run")
                self.assertEqual(code, 0, err)
                self.assertIn(f"silnik {engine}, klipów: {len(phrases)}, total_chars={chars}", out)
                self.assertIn("Szacunek dla Google", out)
            code, out, _ = run("--engine", "google", "--dry-run", "--max-chars", "20")
            self.assertEqual(code, 0)
            self.assertIn("limit 20 znaków", out)

    def test_voice_build_refuses_over_char_limit_before_credentials(self) -> None:
        with self._voice_build() as (lib, run):
            chars = sum(len(text) for _, _, text in voice_pack.enumerate_phrases(lib))
            with mock.patch.object(voice_pack, "find_google_credentials", side_effect=AssertionError("klucz")):
                code, _, err = run("--engine", "google", "--max-chars", "20")
                self.assertNotEqual(code, 0)
                self.assertIn(f"jest {chars} znaków", err)
                self.assertIn("to 20", err)
                self.assertIn("--max-chars", err)
                code, _, _ = run("--engine", "edge", "--max-chars", "20")
                self.assertNotEqual(code, 0)

            # Poniżej limitu i przy 0 (bez limitu) build dochodzi do szukania klucza i podaje instrukcję.
            for limit in ("0", str(chars)):
                code, _, err = run("--engine", "google", "--max-chars", limit)
                self.assertNotEqual(code, 0)
                self.assertIn("GOOGLE_TTS_CREDENTIALS=", err)
                self.assertIn("~/.config/misiofon/gcp-tts.json", err)

    def test_voice_build_default_limit_covers_google_chosen_by_auto(self) -> None:
        with self._voice_build() as (lib, run):
            key = lib / "library.json"  # dowolny istniejący plik udaje klucz
            os.environ["GOOGLE_TTS_CREDENTIALS"] = str(key)
            with mock.patch.dict(voice_pack.DEFAULT_MAX_CHARS, {"google": 20}):
                for engine in ("auto", "google"):
                    code, _, err = run("--engine", engine, "--force")
                    self.assertNotEqual(code, 0)
                    self.assertIn("limit dla silnika google to 20", err)
        self.assertEqual(voice_pack.DEFAULT_MAX_CHARS, {"google": 50_000, "edge": 0})

    def test_radio_pack_reaches_library_only_complete_and_with_real_voice(self) -> None:
        def run(*argv: object) -> str:
            out = io.StringIO()
            with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
                code = radio_pack.main([str(arg) for arg in argv])
            self.assertEqual(code, 0, out.getvalue())
            return out.getvalue()

        # Prawdziwe scenariusze: każda rola ma głos, a każda wskazówka dźwięku wpis ze źródłem i licencją.
        self.assertEqual(len(re.findall(r"(?m)^\d\d ", run("check"))), 9)
        # Nazwa pliku wskazuje Wyprawę, do której trafi nagranie.
        expeditions = [exp["id"] for exp in kids_lib.load_manifest(ROOT / "kids-library")["expeditions"]]
        self.assertEqual([path.stem[3:] for path in sorted((ROOT / "kids-library/radio").glob("0*.md"))], expeditions)
        if not (shutil.which("ffmpeg") and shutil.which("espeak-ng")):
            self.skipTest("złożenie nagrania wymaga ffmpeg i espeak-ng")

        def tone(seconds: float, rate: int = 24_000) -> bytes:
            buf = io.BytesIO()
            with wave.open(buf, "wb") as wav:
                wav.setparams((1, 2, rate, 0, "NONE", ""))
                wav.writeframes(array("h", (int(9000 * math.sin(i / 8)) for i in range(int(seconds * rate)))).tobytes())
            return buf.getvalue()

        def google(request, timeout=None) -> io.BytesIO:
            body = json.loads(request.data)
            sent.append((body["voice"]["name"], body["input"]["text"]))
            audio = base64.b64encode(tone(0.05 * len(sent[-1][1]))).decode()
            return io.BytesIO(json.dumps({"audioContent": audio}).encode())

        sent: list[tuple[str, str]] = []
        with tempfile.TemporaryDirectory() as tmp:
            lib = Path(tmp) / "kids-library"
            for folder in ("radio", "audio/_dzwieki", "audio/stare", "games/g"):
                (lib / folder).mkdir(parents=True)
            (lib / "audio/stare/001.m4a").write_bytes(b"stare")
            (lib / "games/g/index.html").write_text("<html></html>", encoding="utf-8")
            (lib / "audio/_dzwieki/stuk.wav").write_bytes(tone(1.0))
            (lib / "radio/cover.jpg").write_bytes(b"okladka")
            (lib / "radio/01-pierwsza.md").write_text(
                "# 01. Stuk\n\n## Scenariusz\n\n[dźwięk: stuk]\n\nNARRATORKA: Coś stuknęło w szafie.\n\n"
                "[cisza: 3 s]\n\nMIŚ: To tylko moja latarka.\n\n## Fakty\n",
                encoding="utf-8",
            )
            second = lib / "radio/02-druga.md"
            second.write_text("# 02. Cisza\n\n## Scenariusz\n\nOLA: Teraz jest cicho.\n\n## Fakty\n", encoding="utf-8")
            kids_lib.write_json_atomic(lib / "radio/dzwieki.json", {
                "wskazowki": {"stuk": {"sam": 1.0, "warstwy": [{"plik": "stuk.wav", "od": 0, "do": 1, "glosnosc": -6}]}},
                "pliki": {"stuk.wav": {"adres": "https://example.org/1", "autor": "Autor", "licencja": "CC BY 4.0"}},
            })
            kids_lib.write_json_atomic(lib / "library.json", {
                "version": 1,
                "games": [{"id": "g", "title": "G", "entry": "games/g/index.html"}],
                "audio": [{"id": "stare", "title": "S", "tracks": [{"id": "s1", "title": "S1", "file": "audio/stare/001.m4a"}]}],
                "expeditions": [
                    {"id": "pierwsza", "title": "P", "gameId": "g"},
                    {"id": "druga", "title": "D", "gameId": "g", "trackId": "s1"},
                ],
            })
            untouched = (lib / "library.json").read_bytes(), sorted(lib.rglob("*"))
            env = {"HOME": tmp, "GOOGLE_TTS_CREDENTIALS": str(lib / "library.json")}  # dowolny plik udaje klucz
            with (
                mock.patch.dict(os.environ, env),
                mock.patch.object(voice_pack, "_get_google_access_token", return_value="token"),
                mock.patch("urllib.request.urlopen", side_effect=google),
            ):
                run("--library", lib, "build")
                trial = Path(tmp) / ".cache/misiofon/radio/proba-espeak/01-stuk.flac"
                decoded = subprocess.run(
                    ["ffmpeg", "-v", "error", "-i", trial, "-f", "s16le", "-"], check=True, capture_output=True
                )
                samples = array("h", decoded.stdout)
                peaks = [max(map(abs, samples[i : i + 441])) / 32768 for i in range(0, len(samples), 441)]
                quiet = max(map(len, re.findall("0+", "".join("0" if peak < 0.001 else "1" for peak in peaks))))
                self.assertAlmostEqual(quiet / 100, 3.0, delta=0.15)  # cisza z tekstu, a nie urwane nagranie
                self.assertTrue(6 < len(peaks) / 100 < 12, len(peaks))
                self.assertLess(max(peaks[40:130]), max(peaks[150:]) / 1.4)  # dźwięk wyraźnie ciszej niż mowa
                spoken = subprocess.run(
                    ["ffmpeg", "-ss", "1.4", "-i", trial, "-af", "loudnorm=print_format=json", "-f", "null", "-"],
                    check=True, capture_output=True, text=True,
                ).stderr  # fmt: skip
                self.assertAlmostEqual(float(re.search(r'"input_i" : "(.+?)"', spoken)[1]), -19, delta=1)

                self.assertIn("61 znaków", run("--library", lib, "build", "--provider", "google", "--dry-run"))
                self.assertEqual(sent, [])
                run("--library", lib, "build", "01", "--provider", "google")
                self.assertEqual(((lib / "library.json").read_bytes(), sorted(lib.rglob("*"))), untouched)

                run("--library", lib, "build", "--provider", "google")
                self.assertEqual(len({voice for voice, _ in sent}), 3)
                published = kids_lib.load_manifest(lib)
                self.assertEqual(kids_lib.validate_manifest(lib, published), [])
                story = published["audio"][1]
                self.assertEqual((story["title"], story["group"]), ("Miś i Ola sprawdzają", "swiat"))
                self.assertIn("Autor (CC BY 4.0)", story["credit"])
                self.assertEqual([track["title"] for track in story["tracks"]], ["Stuk", "Cisza"])
                self.assertEqual([e["trackId"] for e in published["expeditions"]], [story["tracks"][0]["id"], "s1"])
                stream = subprocess.run(
                    ["ffprobe", "-v", "error", "-show_entries", "stream=codec_name,sample_rate,channels", "-of", "csv=p=0",
                     lib / story["tracks"][0]["file"]], check=True, capture_output=True, text=True,
                ).stdout  # fmt: skip
                self.assertEqual(stream.strip(), "aac,44100,1")

                # Poprawka jednego zdania kosztuje jedno zdanie i nie mnoży wpisów.
                second.write_text(second.read_text(encoding="utf-8").replace("cicho", "głośno"), encoding="utf-8")
                self.assertEqual(len(sent), 3)
                run("--library", lib, "build", "--provider", "google")
                self.assertEqual([text for _, text in sent[3:]], ["Teraz jest głośno."])
                self.assertEqual([s["id"] for s in kids_lib.load_manifest(lib)["audio"]], ["stare", story["id"]])
                self.assertEqual(kids_lib.load_manifest(lib)["audio"][1]["tracks"][0], story["tracks"][0])


if __name__ == "__main__":
    unittest.main()
