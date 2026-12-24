"""Analiza telemetrii z telefonu: raporty, anomalie, wskazówki dla rodzica i przebieg sesji."""

from __future__ import annotations

import argparse
from collections import Counter, defaultdict
from collections.abc import Iterator
from datetime import datetime, timedelta, timezone
import json
import os
from pathlib import Path
import re

from kids_core import load_manifest

# Krótsze wejście na planszę to tylko zajrzenie, tak jak na karcie „Dziś” w telefonie (DayCard.GLANCE_SEC).
GLANCE_SEC = 20


def _board(event: dict) -> int | str:
    return event.get("visibleLevel", event.get("level", "?"))


def _report_events(events_text: str, days: int, now: datetime) -> Iterator[tuple[datetime, dict]]:
    """Raporty dotyczą głównego profilu. Telefon pomija jego nazwę w NDJSON."""
    cutoff = now - timedelta(days=days)
    active = {}
    counters = ("level", "timeSec", "mistakes", "moves", "hints", "levelsCleared", "durationSec", "attemptsWithMistakes",
                "watchedSec", "listenedSec", "voiceClips", "voiceInterrupts")
    primary_profiles = {None, "", "main", "default"}
    custom_primary = os.environ.get("KIDS_PROFILE", "").strip()
    if custom_primary:
        primary_profiles.add(custom_primary)
    for line in events_text.splitlines():
        try:
            ev = json.loads(line)
            if not isinstance(ev, dict) or ev.get("profile") not in primary_profiles:
                continue
            if not isinstance(ev.get("type"), str):
                continue
            if any(k in ev and (type(ev[k]) is not int or ev[k] < 0) for k in counters):
                continue
            if ev["type"] == "game_level" and (
                not isinstance(ev.get("success"), bool) or not isinstance(ev.get("scored", True), bool)
            ):
                continue
            if ev.get("ts"):
                dt = datetime.fromisoformat(ev["ts"].replace("Z", "+00:00"))
                if dt.tzinfo is None:
                    dt = dt.replace(tzinfo=timezone.utc)
            else:
                dt = datetime.fromtimestamp(ev["tsMs"] / 1000, tz=timezone.utc).astimezone()
        except (ValueError, KeyError, TypeError, AttributeError, OSError, OverflowError):
            continue
        # Na trasie poziom jest trwałym identyfikatorem zapisu. Numer widoczny
        # na ekranie pochodzi wyłącznie ze startu tej samej planszy w tej sesji.
        gid = str(ev.get("id") or "")
        ev.pop("visibleLevel", None)
        if ev["type"] in ("game", "game_start"):
            active.pop(gid, None)
        if ev["type"] == "game_action" and ev.get("action") == "level_start":
            active.pop(gid, None)
            detail = ev.get("detail")
            if isinstance(detail, dict):
                level, step, track = detail.get("level"), detail.get("step"), detail.get("track")
                # W dawnym Pociągu bez track pole step oznaczało słowo w stacji.
                on_route = gid != "pociag-glosek" or (isinstance(track, str) and track)
                if on_route and type(level) is int and level > 0 and type(step) is int and step > 0:
                    active[gid] = (level, f"{track} {step}" if track else step)
        if gid in active and ev.get("level") == active[gid][0]:
            ev["visibleLevel"] = active[gid][1]
        if cutoff <= dt <= now:
            yield dt, ev


def _scored_attempt(attempt: dict) -> bool:
    # Starszy telefon nie zapisywał flagi. Wyjście i zmiana planszy nie są wynikiem z gry.
    return (
        attempt.get("scored") is not False and int(attempt.get("level") or 0) > 0
        and attempt.get("reason") not in ("exit", "switch")
    )


def _solo_win(attempt: dict) -> bool:
    return bool(_scored_attempt(attempt) and attempt.get("success") and not attempt.get("hints")
                and int(attempt.get("mistakes") or 0) <= 1)


def _hint_use(event: dict) -> bool:
    # GameActivity podaje aktywny poziom tylko w ocenianym zadaniu. W samym wyniku
    # hints obejmuje też pomoc sprzed resetu, a mistakes może obejmować kilka sprawdzeń.
    return event.get("type") == "game_action" and event.get("action") == "hint" and _scored_attempt(event)


def diagnose_game_difficulty(attempts: list[dict]) -> str:
    """Opisuje zaobserwowane próby, bez przypisywania dziecku emocji."""
    scored = [a for a in attempts if _scored_attempt(a)]
    if not scored:
        if any(a.get("reason") == "exit" and a.get("mistakes") and a.get("level", 0) > 0 for a in attempts):
            return "Przerwano po błędach"
        return ""
    if len(scored) == 1:
        return "Jedna próba"
    if sum(int(a.get("mistakes") or 0) >= 2 for a in scored) >= 2:
        return "Powtarzające się błędy"
    if sum(int(a.get("hints") or 0) > 0 for a in scored) >= 2:
        return "W kilku próbach z pomocą"
    if all(a.get("success") and not a.get("mistakes") and not a.get("hints")
           and 0 < (a.get("timeSec") or 0) < 12 for a in scored[-3:]) and len(scored) >= 3:
        return "Szybkie rozwiązania"
    if sum(not a.get("success") for a in scored) >= 2:
        return "Kilka nieukończonych prób"
    return "Kilka prób"


def _count_pl(n: int, one: str, few: str, many: str) -> str:
    if n == 1:
        return f"1 {one}"
    if 2 <= n % 10 <= 4 and not 12 <= n % 100 <= 14:
        return f"{n} {few}"
    return f"{n} {many}"


def _sessions(n: int) -> str:
    return _count_pl(n, "sesja", "sesje", "sesji")


def summarize_events(
    events_text: str,
    progress_data: dict,
    days: int,
    now: datetime | None = None,
    catalog_games: list[dict] | None = None,
    game_states: dict[str, dict] | None = None,
) -> str:
    now = now or datetime.now(timezone.utc)
    totals: dict[str, int] = defaultdict(int)
    counts: dict[str, int] = defaultdict(int)
    completed: list[str] = []
    game_sessions: dict[str, dict] = defaultdict(
        lambda: {"sec": 0, "sessions": 0, "bounces": 0, "taps": 0, "hint_uses": 0, "scores": [], "title": ""}
    )
    stories: dict[str, dict] = defaultdict(lambda: {"title": "", "sec": 0, "len": 0})
    game_levels: dict[str, list[dict]] = defaultdict(list)
    telemetry_counts: dict[str, int] = defaultdict(int)
    blocked_taps: list[str] = []

    for _, ev in _report_events(events_text, days, now):
        kind = str(ev.get("type", "other"))
        if kind == "game_level":
            gid = str(ev.get("id") or ev.get("title") or "game")
            game_levels[gid].append(ev)
            if ev.get("title") and not game_sessions[gid]["title"]:
                game_sessions[gid]["title"] = str(ev["title"])
            continue
        if kind in ("game_tap", "game_action", "ui_tap", "ui_touch", "screen_view",
                    "game_start", "video_action", "audio_action", "parent_action"):
            telemetry_counts[kind] += 1
            if kind == "game_tap":
                gid = str(ev.get("id") or "")
                if gid:
                    game_sessions[gid]["taps"] += 1
            elif _hint_use(ev) and ev.get("id"):
                game_sessions[str(ev["id"])]["hint_uses"] += 1
            elif kind == "ui_tap" and ev.get("blocked"):
                blocked_taps.append(str(ev.get("title") or ev.get("target") or "?"))
            continue
        if kind == "video":
            sec = int(ev.get("watchedSec") or 0)
        elif kind == "audio":
            sec = int(ev.get("listenedSec") or 0)
            story = stories[str(ev.get("id") or ev.get("title") or "?")]
            story["title"] = str(ev.get("title") or ev.get("id") or "?")
            story["sec"] += max(0, sec)
            story["len"] = int(ev.get("durationSec") or 0) or story["len"]
        elif kind == "game":
            sec = int(ev.get("durationSec") or 0)
        else:
            sec = int(ev.get("durationSec") or ev.get("watchedSec") or ev.get("listenedSec") or 0)
        totals[kind] += max(0, sec)
        counts[kind] += 1
        if ev.get("completed") and ev.get("title"):
            completed.append(f"{kind}: {ev['title']}")
        if kind == "game":
            gid = str(ev.get("id") or ev.get("title") or "game")
            gs = game_sessions[gid]
            gs["sec"] += max(0, sec)
            gs["sessions"] += 1
            if sec < 10 and int(ev.get("levelsCleared") or 0) == 0 and not ev.get("completed"):
                gs["bounces"] += 1
            if ev.get("title"):
                gs["title"] = str(ev["title"])
            if isinstance(ev.get("score"), int):
                gs["scores"].append(ev["score"])

    lines = [f"Raport aktywności (ostatnie {days} dni):"]
    if not counts and not game_levels and not telemetry_counts:
        lines.append("  Brak zapisanych sesji w tym okresie.")
    else:
        for kind, label in (("video", "Filmy"), ("game", "Gry"), ("audio", "Słuchanie")):
            if counts[kind]:
                mins = round(totals[kind] / 60, 1)
                lines.append(f"  - {label}: {mins} min ({_sessions(counts[kind])})")
        for st in sorted(stories.values(), key=lambda st: -st["sec"]):
            if st["sec"] >= 10 and st["len"]:
                lines.append(f"    • {st['title']}: {round(st['sec'] / 60, 1)} min przy długości "
                             f"{round(st['len'] / 60, 1)} min (×{round(st['sec'] / st['len'], 1)})")

        catalog_titles = {str(g.get("id")): str(g.get("title") or g.get("id")) for g in (catalog_games or []) if g.get("id")}
        all_gids = sorted(set(game_sessions) | set(game_levels))
        if all_gids:
            lines.append("  Próby w grach i postęp:")
            for gid in all_gids:
                gs = game_sessions[gid]
                lvls = game_levels[gid]
                title = gs["title"] or catalog_titles.get(gid) or gid
                parts = []
                if gs["sessions"]:
                    sess_txt = f"{round(gs['sec'] / 60, 1)} min ({_sessions(gs['sessions'])}"
                    if gs["bounces"]:
                        sess_txt += ", " + _count_pl(gs["bounces"], "szybkie wyjście", "szybkie wyjścia", "szybkich wyjść")
                    sess_txt += ")"
                    parts.append(sess_txt)
                if gs["taps"]:
                    parts.append(_count_pl(gs["taps"], "dotknięcie", "dotknięcia", "dotknięć"))
                if gs["hint_uses"]:
                    parts.append(f"użycia 💡={gs['hint_uses']}")
                if lvls:
                    scored = [a for a in lvls if _scored_attempt(a)]
                    wins = [a for a in scored if a.get("success")]
                    if scored:
                        distinct = len({a["level"] for a in wins})
                        with_mistakes = sum(bool(a.get("mistakes")) for a in scored)
                        assisted = sum(bool(a.get("hints")) for a in wins)
                        avg_sec = round(sum(int(a.get("timeSec", 0)) for a in wins) / len(wins)) if wins else 0
                        parts.append(f"poziomy: {len(wins)}/{len(scored)} (różne ukończone: {distinct})")
                        parts.append(f"próby z błędami={with_mistakes}")
                        if wins:
                            parts.append(f"wygrane z pomocą={assisted}, śr. czas wygranej={avg_sec}s")
                        diag = diagnose_game_difficulty(scored)
                        if diag:
                            parts.append(diag)
                    else:
                        parts.append("bez ocenionych prób")
                elif gs["scores"]:
                    parts.append(f"wynik: ostatni={gs['scores'][-1]}, maks={max(gs['scores'])}")
                if game_states and gid in game_states and not any("visibleLevel" in a for a in lvls):
                    st = game_states[gid]
                    if isinstance(st.get("maxUnlocked"), int):
                        parts.append(f"odblokowany poz. {st['maxUnlocked'] + 1}")
                lines.append(f"    • {title}: " + " | ".join(parts))

        if telemetry_counts:
            taps_total = telemetry_counts["game_tap"] + telemetry_counts["ui_touch"]
            lines.append("  Telemetria surowa: " + ", ".join((
                _count_pl(taps_total, "dotknięcie", "dotknięcia", "dotknięć"),
                _count_pl(telemetry_counts["ui_tap"], "kliknięcie UI", "kliknięcia UI", "kliknięć UI"),
                _count_pl(telemetry_counts["game_action"], "akcja w grze", "akcje w grach", "akcji w grach"),
                _count_pl(telemetry_counts["screen_view"], "otwarcie ekranu", "otwarcia ekranów", "otwarć ekranów"),
            )))
        if blocked_taps:
            lines.append(f"  Próby wejścia w zablokowane ({len(blocked_taps)}): " + ", ".join(blocked_taps[-6:]))

        if completed:
            lines.append(f"  Ukończone ({len(completed)}): " + ", ".join(completed[-8:]))

    if catalog_games:
        played_ids = set(game_sessions) | set(game_levels)
        unplayed = [g.get("title", g.get("id", "?")) for g in catalog_games if g.get("id") not in played_ids]
        if unplayed:
            lines.append("  Bez sesji w tym okresie: " + ", ".join(unplayed))

    done_videos = progress_data.get("completedVideos", {})
    if isinstance(done_videos, dict) and done_videos:
        lines.append(f"Łącznie ukończonych odcinków wideo: {len(done_videos)}")
    rot = progress_data.get("rotation", {})
    if isinstance(rot, dict) and rot.get("shelf"):
        title_map = {str(g.get("id")): str(g.get("title") or g.get("id")) for g in (catalog_games or []) if g.get("id")}
        shelf_names = [title_map.get(str(gid), str(gid)) for gid in rot.get("shelf", [])]
        lines.append(f"Półka gier ({rot.get('day', '?')}, {len(shelf_names)}): " + ", ".join(shelf_names))
    return "\n".join(lines)


def detect_telemetry_anomalies(
    events_text: str,
    days: int = 7,
    now: datetime | None = None,
    manifest: dict | None = None,
) -> list[dict]:
    """Wskazuje wzorce do sprawdzenia przez rodzica. Kody identyfikują reguły detektora."""
    now = now or datetime.now(timezone.utc)
    manifest = manifest or {}
    catalog_games = manifest.get("games", []) if isinstance(manifest.get("games"), list) else []
    titles = {str(g.get("id")): str(g.get("title") or g.get("id")) for g in catalog_games if g.get("id")}

    game_levels: dict[str, list[dict]] = defaultdict(list)
    game_sec: dict[str, int] = defaultdict(int)
    game_visits: Counter = Counter()
    game_bounces: dict[str, int] = defaultdict(int)
    lost: dict[str, Counter] = defaultdict(Counter)
    opened: set[str] = set()
    hint_blocked: dict[str, int] = defaultdict(int)
    back_blocked: dict[str, int] = defaultdict(int)
    dead_taps: dict[str, Counter] = defaultdict(Counter)
    rapid_taps: dict[str, int] = defaultdict(int)
    total_taps: dict[str, int] = defaultdict(int)
    voice_clips: dict[str, int] = defaultdict(int)
    voice_interrupts: dict[str, int] = defaultdict(int)

    for _, ev in _report_events(events_text, days, now):
        kind = str(ev.get("type") or "")
        gid = str(ev.get("id") or "")
        if ev.get("title") and gid and gid not in titles:
            titles[gid] = str(ev["title"])
        if kind == "game_level" and gid:
            game_levels[gid].append(ev)
            left = ev.get("reason") in ("exit", "switch")
            if int(ev.get("timeSec") or 0) >= GLANCE_SEC if left else _scored_attempt(ev):
                # Kolejne sprawdzenia jednej konstrukcji to nadal jedno podejście. Porzucenie jej też.
                if ev["success"]:
                    lost[gid][_board(ev)] = 0
                elif gid in opened:
                    lost[gid][_board(ev)] += 1
                opened.discard(gid)
        elif kind == "game" and gid:
            sec = max(0, int(ev.get("durationSec") or 0))
            game_sec[gid] += sec
            game_visits[gid] += 1
            voice_clips[gid] += max(0, int(ev.get("voiceClips") or 0))
            voice_interrupts[gid] += max(0, int(ev.get("voiceInterrupts") or 0))
            if sec < 8 and int(ev.get("levelsCleared") or 0) == 0 and not ev.get("completed"):
                game_bounces[gid] += 1
        elif kind == "game_action" and gid:
            act = str(ev.get("action") or "")
            if act == "level_start":
                opened.add(gid)
            elif act == "hint_blocked" and _scored_attempt(ev):
                hint_blocked[gid] += 1
            elif act == "back_swipe_blocked":
                back_blocked[gid] += 1
        elif kind == "game_tap" and gid and ev.get("kind") == "tap":
            total_taps[gid] += 1
            gap = ev.get("msSincePrev")
            if isinstance(gap, (int, float)) and 0 < gap <= 320:
                rapid_taps[gid] += 1
            # Opis tła może zawierać zmienny tekst całej gry. Porównuj tę samą
            # część ekranu i tę samą planszę. Telefon podaje obie współrzędne w skali 0–1000.
            target = str(ev.get("target") or "").partition(":")[0]
            x, y = ev.get("x"), ev.get("y")
            if (_scored_attempt(ev) and all(type(v) is int and 0 <= v <= 1000 for v in (x, y))
                    and re.fullmatch(r"body|html|div(?:[.#](?:app|main|play|rail|board-wrap|stage|hud))?", target)):
                dead_taps[gid][_board(ev), y * 3 // 1001, x * 3 // 1001] += 1

    alerts: list[dict] = []
    all_gids = sorted(set(game_levels) | set(game_sec) | set(hint_blocked) | set(back_blocked) | set(dead_taps))

    for gid in all_gids:
        name = titles.get(gid, gid)
        lvls = [a for a in game_levels.get(gid, []) if _scored_attempt(a)]
        wins = [a for a in lvls if a.get("success")]
        fails = [a for a in lvls if not a.get("success")]
        assisted_wins = sum(bool(a.get("hints")) for a in wins)
        heavy_hint_wins = [a for a in wins if int(a.get("hints") or 0) >= 2]
        extreme_hint_lvls = [a for a in lvls if int(a.get("hints") or 0) >= 3]
        hb = hint_blocked.get(gid, 0)

        # 0. Utknięcie: trzy podejścia z rzędu do planszy bez wygranej albo trzy wejścia i żadna plansza nieukończona.
        board, tries = max(lost[gid].items(), key=lambda kv: kv[1], default=("", 0))
        levels = [a for a in game_levels.get(gid, []) if int(a.get("level") or 0) > 0]
        never = levels and game_visits[gid] >= 3 and not any(a.get("success") for a in levels)
        if tries >= 3 or never:
            alerts.append({
                "severity": "high",
                "code": "stuck_board",
                "icon": "🧗",
                "game_id": gid,
                "game": name,
                "summary": f"Plansza {board}: {_count_pl(tries, 'podejście', 'podejścia', 'podejść')} z rzędu bez wygranej" if tries >= 3
                else f"{_count_pl(game_visits[gid], 'wejście', 'wejścia', 'wejść')} i żadnej ukończonej planszy",
                "action": "Zacznijcie razem: pokaż jeden ruch, resztę zostaw dziecku.",
            })

        # 1. Częste podpowiedzi
        # Uwzględnia legalny limit 2 podpowiedzi oraz trend poprawy (ostatnie 4 wygrane bez 💡).
        frequent_assistance = (
            any(a.get("success") for a in extreme_hint_lvls)
            or (len(wins) >= 4 and len(heavy_hint_wins) / len(wins) >= 0.50)
            or (len(wins) >= 3 and assisted_wins == len(wins))
        )
        if frequent_assistance or extreme_hint_lvls or (lvls and hb >= 5):
            recent_clean = frequent_assistance and len(wins) >= 4 and all(not a.get("hints") for a in wins[-4:])
            worst_lvls = list(dict.fromkeys(_board(a) for a in (extreme_hint_lvls or heavy_hint_wins) if a.get("level")))
            lvl_note = f" (poz. {', '.join(map(str, worst_lvls[:5]))})" if worst_lvls else ""
            observations = []
            if frequent_assistance:
                observations.append(f"Częste podpowiedzi — z pomocą ukończono {assisted_wins} z {len(wins)} rozwiązanych zadań{lvl_note}")
            elif extreme_hint_lvls:
                observations.append(f"W nieukończonej próbie zapisano co najmniej trzy podpowiedzi{lvl_note}")
            if hb:
                observations.append(f"Naciśnięcia żarówki po wykorzystaniu limitu — {hb}×")
            if recent_clean:
                observations.append("Widoczna poprawa — ostatnie 4 wygrane bez 💡")
            alerts.append({
                "severity": "low" if recent_clean else "high" if frequent_assistance else "medium",
                "code": "hint_abuse",
                "icon": "🚨" if frequent_assistance and not recent_clean else "💡",
                "game_id": gid,
                "game": name,
                "summary": ". ".join(observations),
                "action": "Zaproponuj podobne zadanie z innymi przedmiotami." if recent_clean else "Zapytaj, co jeszcze trzeba wyjaśnić. Spróbujcie pokazać to razem na przedmiotach.",
            })

        # 2. Liczba ruchów w ukończonych zadaniach
        win_moves = sum(int(a.get("moves") or 0) for a in wins)
        avg_moves = (win_moves / len(wins)) if wins else 0.0
        rapid_ratio = (rapid_taps[gid] / total_taps[gid]) if total_taps[gid] >= 25 else 0.0
        if len(wins) >= 5 and avg_moves >= 24 and gid in ("doprowadz-wode", "szachy-mario", "uloz-obrazek"):
            alerts.append({
                "severity": "medium",
                "code": "brute_force_mashing",
                "icon": "⚠️",
                "game_id": gid,
                "game": name,
                "summary": f"Wiele ruchów — śr. {avg_moves:.0f} na wygraną" + (f", {int(rapid_ratio * 100)}% szybkich klików (≤320 ms)" if rapid_ratio >= 0.25 else ""),
                "action": "Poproś o pokazanie planu przed ruchem. Sprawdź też, czy gra reaguje na dotknięcia w wybranym miejscu.",
            })

        # 3. Kilka nieudanych prób z błędami
        hard_fails = [a for a in fails if int(a.get("mistakes") or 0) >= 3]
        if len(hard_fails) >= 2:
            alerts.append({
                "severity": "high",
                "code": "stuck_wall",
                "icon": "🔴",
                "game_id": gid,
                "game": name,
                "summary": f"Powtarzające się próby z błędami — {len(wins)} wygranych / {len(fails)} nieudanych prób. W {len(hard_fails)} wynikach odnotowano co najmniej trzy błędy.",
                "action": "Sprawdźcie razem, czy cel i sterowanie są jasne. W razie potrzeby wróćcie do prostszej wersji.",
            })

        # 4. Seria szybkich rozwiązań
        max_cruise = 0
        cur_cruise = 0
        for a in lvls:
            if a.get("success") and int(a.get("mistakes") or 0) == 0 and int(a.get("hints") or 0) == 0 and int(a.get("timeSec") or 99) <= 9:
                cur_cruise += 1
                max_cruise = max(max_cruise, cur_cruise)
            else:
                cur_cruise = 0
        if max_cruise >= 4:
            alerts.append({
                "severity": "low",
                "code": "too_easy_cruise",
                "icon": "⚡",
                "game_id": gid,
                "game": name,
                "summary": f"Szybka seria — {max_cruise} ukończonych prób z rzędu bez błędów, każda w ciągu 9 s",
                "action": "Zmień jeden warunek poza ekranem i sprawdź, czy dziecko potrafi przewidzieć skutek.",
            })

        # 5. Przypadkowe cofanie gestem krawędziowym albo częste natychmiastowe wyjścia
        bb = back_blocked.get(gid, 0)
        bnc = game_bounces.get(gid, 0)
        if bb >= 2 or bnc >= 3:
            observations = []
            if bb:
                observations.append(f"Zablokowany gest Wstecz przy krawędzi {bb}×")
            if bnc:
                observations.append(f"Wyjście przed upływem 8 s bez ukończenia poziomu {bnc}×")
            alerts.append({
                "severity": "medium",
                "code": "edge_back_friction",
                "icon": "👆",
                "game_id": gid,
                "game": name,
                "summary": ". ".join(observations),
                "action": "Sprawdźcie, czy można od razu zacząć grę i wygodnie wrócić do menu.",
            })

        # 6. Powtarzające się dotknięcia tła
        if dead_taps[gid]:
            (level, row, column), top_cnt = dead_taps[gid].most_common(1)[0]
            if top_cnt >= 6:
                zone = (
                    ("u góry po lewej", "u góry na środku", "u góry po prawej"),
                    ("po lewej", "na środku", "po prawej"),
                    ("u dołu po lewej", "u dołu na środku", "u dołu po prawej"),
                )[row][column]
                alerts.append({
                    "severity": "low",
                    "code": "dead_tap_hotspot",
                    "icon": "🎯",
                    "game_id": gid,
                    "game": name,
                    "summary": f"Dotknięcia tła {zone} — poziom {level}, {top_cnt}×",
                    "action": "Zobacz, czego dziecko chciało dotknąć i czy gra zareagowała.",
                })

        # 6b. Zbyt gadatliwa gra (częste przerywanie lektora / wysoka gęstość komunikatów na minutę)
        vc = voice_clips.get(gid, 0)
        vi = voice_interrupts.get(gid, 0)
        sec_g = game_sec.get(gid, 0)
        clips_per_min = (vc * 60.0 / sec_g) if sec_g >= 30 else 0.0
        if (vi >= 4 and vc >= 6 and vi / max(1, vc) >= 0.40) or (sec_g >= 60 and clips_per_min >= 8.0):
            alerts.append({
                "severity": "medium",
                "code": "voice_chatter",
                "icon": "🗣️",
                "game_id": gid,
                "game": name,
                "summary": f"Lektor — {vc} komunikatów ({clips_per_min:.1f}/min), przerwano {vi}",
                "action": "Posłuchajcie początku jednej rundy. Sprawdź, czy komunikaty nie przeszkadzają w działaniu lub słuchaniu dźwięków.",
            })

    # 7. Monopol jednej gry (>70% całego czasu w grach przy >=15 min łącznie)
    total_game_sec = sum(game_sec.values())
    if total_game_sec >= 900 and len(game_sec) >= 2:
        top_gid, top_sec = max(game_sec.items(), key=lambda kv: kv[1])
        share = top_sec / total_game_sec
        if share >= 0.70:
            alerts.append({
                "severity": "low",
                "code": "monopoly_imbalance",
                "icon": "⚖️",
                "game_id": top_gid,
                "game": titles.get(top_gid, top_gid),
                "summary": f"Jedna gra zajmuje {int(share * 100)}% czasu ({round(top_sec / 60, 1)} z {round(total_game_sec / 60, 1)} min)",
                "action": "Zajrzyjcie razem do gry z dużego kafla na ekranie głównym. Codziennie podpowiada coś z półki, czego dziecko dawno nie otwierało.",
            })

    sev_rank = {"high": 0, "medium": 1, "low": 2}
    alerts.sort(key=lambda a: (sev_rank.get(a["severity"], 9), a["code"] != "stuck_board", -game_sec[a["game_id"]], a["game"]))
    return alerts


def format_anomalies_report(alerts: list[dict], days: int = 7) -> str:
    lines = [f"# Raport anomalii telemetrii (ostatnie {days} dni)", ""]
    if not alerts:
        lines.append("W dostępnym zapisie nie wykryto wzorców wymagających sprawdzenia.")
        return "\n".join(lines) + "\n"
    for al in alerts:
        lines.append(f"- {al['icon']} **{al['game']}** (`{al['code']}`): {al['summary']}")
        lines.append(f"  - *Rekomendacja:* {al['action']}")
    return "\n".join(lines) + "\n"


def build_game_insights(
    events_text: str,
    days: int = 7,
    now: datetime | None = None,
    manifest: dict | None = None,
    game_states: dict[str, dict] | None = None,
) -> list[dict]:
    """Oddziela wizyty, oceniane próby i wyjścia z poziomu."""
    now = now or datetime.now(timezone.utc)
    manifest = manifest or {}
    game_states = game_states or {}
    catalog_games = manifest.get("games", []) if isinstance(manifest.get("games"), list) else []
    titles = {str(g.get("id")): str(g.get("title") or g.get("id")) for g in catalog_games if g.get("id")}

    per_game: dict[str, dict] = {}
    open_sessions: set[str] = set()

    def slot(gid: str) -> dict:
        if gid not in per_game:
            per_game[gid] = {
                "game_id": gid,
                "title": titles.get(gid, gid),
                "sec": 0,
                "sessions": 0,
                "last_played": 0,
                "days": set(),
                "solo_days": set(),
                "bounces": 0,
                "levels": [],
                "voice_clips": 0,
                "voice_interrupts": 0,
                "help_opens": 0,
                "hint_uses": 0,
                "dropoff_counter": Counter(),
            }
        return per_game[gid]

    for dt, ev in _report_events(events_text, days, now):
        kind = str(ev.get("type") or "")
        gid = str(ev.get("id") or "")
        if not gid or kind not in ("game_start", "game", "game_level", "game_action"):
            continue
        st = slot(gid)
        if ev.get("title"):
            st["title"] = str(ev["title"])
        if kind in ("game", "game_start") or (kind == "game_level" and _scored_attempt(ev)):
            st["last_played"] = max(st["last_played"], dt.timestamp())
            # Jedna rozgrywka może przekroczyć północ. Liczy się dzień otwarcia.
            if kind == "game_start" or gid not in open_sessions:
                st["days"].add(dt.date().isoformat())
        if kind == "game_start":
            open_sessions.add(gid)
        elif kind == "game":
            open_sessions.discard(gid)
            sec = max(0, int(ev.get("durationSec") or 0))
            st["sec"] += sec
            st["sessions"] += 1
            cleared = int(ev.get("levelsCleared") or 0)
            if sec < 10 and cleared == 0 and not ev.get("completed"):
                st["bounces"] += 1
            st["voice_clips"] += max(0, int(ev.get("voiceClips") or 0))
            st["voice_interrupts"] += max(0, int(ev.get("voiceInterrupts") or 0))
        elif kind == "game_level":
            st["levels"].append(ev)
            if _solo_win(ev):
                st["solo_days"].add(dt.date().isoformat())
            if ev.get("reason") == "exit" and ev.get("level", 0) > 0 and not ev.get("success"):
                st["dropoff_counter"][_board(ev)] += 1
        elif kind == "game_action":
            act = str(ev.get("action") or "")
            if act in ("help_open", "help_replay", "help_item"):
                st["help_opens"] += 1
            elif _hint_use(ev):
                st["hint_uses"] += 1

    rows: list[dict] = []
    for gid, st in per_game.items():
        if st["sessions"] == 0 and not st["levels"]:
            continue
        scored = [a for a in st["levels"] if _scored_attempt(a)]
        wins = [a for a in scored if a.get("success")]
        fails = [a for a in scored if not a.get("success")]
        avg_win_sec = (sum(int(a.get("timeSec") or 0) for a in wins) / len(wins)) if wins else 0.0
        independent = {a["level"]: _board(a) for a in wins if _solo_win(a)}
        max_lvl = max((n for n in map(_board, wins) if isinstance(n, int)), default=0)
        routed = any("visibleLevel" in a for a in st["levels"])
        unlocked = None if routed else game_states.get(gid, {}).get("maxUnlocked")

        clips_per_min = (st["voice_clips"] * 60.0 / st["sec"]) if st["sec"] >= 30 else 0.0
        dropoff = "—"
        if st["dropoff_counter"]:
            top_lvl, top_cnt = st["dropoff_counter"].most_common(1)[0]
            dropoff = f"poz. {top_lvl} ({top_cnt}×)"
        elif st["bounces"] >= 2:
            dropoff = f"start (<10s ×{st['bounces']})"

        verdict = diagnose_game_difficulty(st["levels"]) or "Bez ocenionych prób"
        if (st["voice_interrupts"] >= 4 and st["voice_clips"] >= 6 and
                st["voice_interrupts"] / st["voice_clips"] >= 0.40):
            verdict = "🗣️ Często przerywany lektor"
        elif st["sec"] >= 60 and clips_per_min >= 8.0:
            verdict = "🗣️ Częste komunikaty"

        rows.append({
            "game_id": gid,
            "title": st["title"] or titles.get(gid, gid),
            "sec": st["sec"],
            "min": round(st["sec"] / 60.0, 1),
            "sessions": st["sessions"],
            "last_played": st["last_played"],
            "distinct_days": len(st["days"]),
            "play_dates": sorted(st["days"]),
            "return_days": max(0, len(st["days"]) - 1),
            "independent_levels": list(independent.values()) if routed else sorted(independent),
            "solo_days": len(st["solo_days"]),
            "unlocked": unlocked + 1 if isinstance(unlocked, int) else None,
            "bounces": st["bounces"],
            "wins": len(wins),
            "fails": len(fails),
            "max_level": max_lvl,
            "avg_win_sec": round(avg_win_sec, 1),
            "attempts_with_mistakes": sum(bool(a.get("mistakes")) for a in scored),
            "assisted_wins": sum(bool(a.get("hints")) for a in wins),
            "hint_uses": st["hint_uses"],
            "voice_clips": st["voice_clips"],
            "voice_interrupts": st["voice_interrupts"],
            "clips_per_min": round(clips_per_min, 1),
            "help_opens": st["help_opens"],
            "dropoff": dropoff,
            "verdict": verdict,
        })

    rows.sort(key=lambda r: (-r["sec"], -r["sessions"], r["title"]))
    return rows


def format_insights_table(rows: list[dict]) -> list[str]:
    if not rows:
        return ["Brak zapisanych sesji dziecka w tym okresie."]
    lines = [
        "| Gra | Czas | Wizyty | Próby i błędy | Poziomy bez 💡 | Lektor i pomoc | Wyjścia | Obserwacja |",
        "|---|---:|---|---|---|---|---|---|",
    ]
    for r in rows:
        visits = f"{_sessions(r['sessions'])}, dni powrotu {r['return_days']}"
        if r["bounces"]:
            visits += f", {r['bounces']}× <10 s"
        attempts = r["wins"] + r["fails"]
        result = "bez oceny"
        if attempts:
            result = f"ukończono {r['wins']}/{attempts}, próby z błędami {r['attempts_with_mistakes']}"
            if r["wins"]:
                result += f", wygrane z pomocą {r['assisted_wins']}, śr. {round(r['avg_win_sec'])} s"
        levels = ", ".join(map(str, r["independent_levels"])) or "—"
        voice = []
        if r["voice_clips"]:
            rate = f"{r['clips_per_min']}/min" if r["sec"] >= 30 else f"{r['voice_clips']} nagr."
            voice.append(f"{rate} (przerwano {r['voice_interrupts']})")
        if r["help_opens"]:
            voice.append(f"🔊 {r['help_opens']}×")
        if r["hint_uses"]:
            voice.append(f"💡 {r['hint_uses']}×")
        lines.append(
            f"| **{r['title']}** | {r['min']} min | {visits} | {result} | {levels} | "
            f"{', '.join(voice) or '—'} | {r['dropoff']} | {r['verdict']} |"
        )
    lines.extend([
        "",
        "Dzień powrotu to kolejny dzień z grą w tym okresie. Bez 💡 oznacza ukończenie poziomu "
        "bez podpowiedzi z gry i z najwyżej jednym błędem. Kolumna „Czas” sumuje całe sesje. "
        "Średni czas dotyczy ukończonych prób. Wyjście lub zmiana planszy nie liczy się jako porażka.",
        "W kolumnie „Lektor i pomoc” 💡 liczy użycia w ocenianych zadaniach. "
        "Po resecie wcześniejsza wskazówka nadal oznacza rozwiązanie z pomocą.",
        "Same dotknięcia nie mówią, czy ktoś pomagał ani jak dziecko się czuło. "
        "Sprawdźcie, co zadziała także w nowej sytuacji.",
    ])
    return lines


def format_insights_report(rows: list[dict], days: int = 7) -> str:
    lines = [f"# Zabawa w grach — ostatnie {days} dni", "", *format_insights_table(rows)]
    returning = [r["title"] for r in rows if r["return_days"]]
    if returning:
        lines.extend(["", "**Gry otwierane w różne dni** — " + ", ".join(returning)])
    return "\n".join(lines) + "\n"


def _available_episodes(series: dict, completed: dict, today: str) -> list[dict]:
    """Ta sama kolejka odcinków i limit danej serii co w UnlockRules.isEpisodeUnlocked."""
    episodes = series.get("episodes", [])
    if series.get("unlockMode") == "all":
        return episodes
    available = [ep for ep in episodes if completed.get(ep["id"])]
    seen_today = sum(completed[ep["id"]] == today for ep in available)
    if seen_today < max(1, series.get("unlockPerDay", 2)):
        pending = next((ep for ep in episodes if not completed.get(ep["id"])), None)
        if pending:
            available.append(pending)
    return available


DETAILS = "# Szczegóły dla twórcy gier"


def build_coach_brief(
    events_text: str,
    progress_data: dict,
    days: int,
    now: datetime | None = None,
    manifest: dict | None = None,
    game_states: dict[str, dict] | None = None,
) -> str:
    """Łączy obserwacje z ostatnich dni, stan z telefonu i jedną zabawę z katalogu."""
    now = now or datetime.now(timezone.utc)
    today = now.astimezone().date().isoformat()
    manifest = manifest or {}
    games = {g["id"]: g for g in manifest.get("games", []) if g.get("id")}
    titles = {gid: g.get("title") or gid for gid, g in games.items()}
    insights = build_game_insights(events_text, days, now, manifest, game_states)
    anomalies = detect_telemetry_anomalies(events_text, days, now, manifest)
    recent = sorted(insights, key=lambda row: row["last_played"], reverse=True)
    played = {r["game_id"] for r in recent}
    totals = Counter(game=sum(r["sec"] for r in insights))
    sessions = Counter(game=sum(r["sessions"] for r in insights))
    media = {"video": [], "audio": []}
    for _, ev in _report_events(events_text, days, now):
        kind = ev.get("type")
        if kind in media:
            key = "watchedSec" if kind == "video" else "listenedSec"
            totals[kind] += max(0, int(ev.get(key) or 0))
            sessions[kind] += 1
            if ev.get("title"):
                media[kind].append(str(ev["title"]))

    # Każda gra podaje telefonowi zaliczone plansze i długość trasy. Połowa trasy to opanowana gra (MasteryRules).
    # W nauce czytania dochodzi trzecia liczba: plansze przeczytane bez głosu.
    course = {gid: place for gid, place in (progress_data.get("course") or {}).items()
              if gid in games and place[1] > 0}
    mastered = {gid for gid, (done, total, *_) in course.items() if done * 2 >= total}
    next_ids = []
    unlocked = set()
    for gid, game in games.items():
        required = game.get("learning", {}).get("requiresAny", [])
        linked = bool(mastered.intersection(required))
        date_key = game.get("unlockDate") or ""
        if linked or date_key <= today:
            unlocked.add(gid)
            if linked and gid not in mastered:
                next_ids.append(gid)
    unplayed = [titles[gid] for gid in games if gid in unlocked and gid not in played]
    rotation = progress_data.get("rotation") or {}
    shelf = rotation.get("shelf") or []
    # Kolejka nowości małej półki (RotationRules.isQueued). Czytanie i liczby wchodzą na własnym miejscu.
    queue = []
    for gid, game in games.items():
        meta = rotation.get("games", {}).get(gid, {})
        date_key = game.get("unlockDate") or ""
        seen = meta.get("lastPlayed") or meta.get("firstShown") or (meta.get("restUntil") or "") > date_key
        lesson = game.get("group") == "matematyka" or game.get("learning", {}).get("domain") == "czytanie"
        if date_key and not seen and not lesson:
            queue.append((date_key, titles[gid]))
    queue.sort(key=lambda entry: entry[0])
    # Najpierw gra, w której dziecko utknęło. Tam wspólna zabawa pomaga najbardziej.
    stuck = {a["game_id"]: a["summary"] for a in anomalies if a["code"] == "stuck_board"}
    tried = [r["game_id"] for r in recent if r["wins"] or r["fails"] or r["sec"] >= 10]
    candidates = [gid for gid in tried if gid in stuck] + tried
    candidates += [gid for gid in shelf if gid in unlocked]
    candidates += [gid for gid in games if gid in unlocked and games[gid].get("learning", {}).get("stage") == 1]
    activity = next((gid for gid in candidates if games.get(gid, {}).get("learning", {}).get("home")), None)

    out = [
        f"# Rozmowa po zabawie — ostatnie {days} dni ({today})",
        "",
        "## 1. Zabawa poza ekranem",
    ]
    if activity:
        lesson = games[activity]["learning"]
        why = stuck.get(activity) or ("Ostatnia gra dziecka" if activity in tried else "Czeka na pierwszą próbę")
        out.extend([
            f"**{titles[activity]}** — {lesson['goal']}",
            "",
            f"- **Dlaczego ta** — {why}",
            f"- **Na początek** — {lesson['home']}",
            f"- **Co można zauważyć** — {lesson['observe']}",
            f"- **Gdy dziecko chce więcej** — {lesson['challenge']}",
        ])
    else:
        out.append("Wybierzcie znaną zabawę. Niech dziecko zmieni jedną zasadę i pokaże, co się stanie.")
    out.extend(["", "Daj czas na ruch lub gest. Można skończyć po jednej próbie.", ""])
    others = [f"{titles.get(gid, gid)} ({why})" for gid, why in stuck.items() if gid != activity]
    if others:
        out.append("- **Utknęło też tu** — " + ", ".join(others))
    solo = sorted((r for r in insights if len(r["independent_levels"]) >= 3),
                  key=lambda r: (-r["solo_days"], -len(r["independent_levels"])))
    if solo:
        out.append("- **Radzi sobie samo** — " + ", ".join(
            f"{r['title']} ({_count_pl(len(r['independent_levels']), 'plansza', 'plansze', 'plansz')}"
            + (", także innego dnia" if r["solo_days"] > 1 else "") + ")" for r in solo[:5]))
    if media["video"]:
        out.append("- **Oglądane** — " + ", ".join(dict.fromkeys(media["video"][-4:])))
    if media["audio"]:
        out.append("- **Słuchane** — " + ", ".join(dict.fromkeys(media["audio"][-4:])))
    out.extend(["", DETAILS, "", "## 2. Próby i powroty"])
    game_dates = {d for row in insights for d in row["play_dates"]}
    if len(game_dates) == 1:
        out.extend(["Zapis gier obejmuje tylko jeden dzień. Nie wiemy jeszcze, do czego dziecko wróci innego dnia.", ""])
    elif game_dates:
        out.extend([f"Liczba dni z grą w tym okresie — {len(game_dates)}.", ""])
    for kind, label in (("game", "Gry"), ("video", "Filmy"), ("audio", "Słuchanie")):
        out.append(f"- **{label}** — {round(totals[kind] / 60, 1)} min ({_sessions(sessions[kind])})")
    out.extend(["", *format_insights_table(insights), "", "## 3. Co sprawdzić razem"])
    if anomalies:
        for alert in anomalies:
            out.append(f"- **{alert['game']}** — {alert['summary']}. {alert['action']}")
    else:
        out.append("W dostępnym zapisie nie wykryto wzorców wymagających sprawdzenia.")

    out.extend(["", "## 4. Postępy z telefonu i kolejne możliwości"])
    farthest = sorted((gid for gid in course if course[gid][0]), key=lambda gid: -course[gid][0] / course[gid][1])
    if not farthest:
        out.append("Telefon nie podał jeszcze, ile plansz jest zaliczonych.")
    for label, group in (("Za półmetkiem", mastered), ("W drodze", set(course) - mastered)):
        places = [f"{titles[gid]} ({course[gid][0]} z {course[gid][1]}"
                  + "".join(f", w tym przeczytane: {read}" for read in course[gid][2:]) + ")"
                  for gid in farthest if gid in group]
        if places:
            out.append(f"- **{label}** — " + ", ".join(places))
    if next_ids:
        out.append("- **Powiązane zadania** — " + ", ".join(titles[gid] for gid in next_ids))
    expeditions = {e["gameId"]: e for e in manifest.get("expeditions", [])}
    related = [r["game_id"] for r in recent] + next_ids
    trip = next((expeditions[gid] for gid in related if gid in unlocked and gid in expeditions), None)
    if trip:
        completed = progress_data.get("completedVideos") or {}
        extras = [ep["title"] for series in manifest.get("videos", [])
                  for ep in _available_episodes(series, completed, today) if ep["id"] == trip.get("episodeId")]
        extras.extend(track["title"] for story in manifest.get("audio", [])
                      for track in story.get("tracks", []) if track["id"] == trip.get("trackId"))
        out.append(f"- **Proponowana Wyprawa** — {trip['title']}" +
                   (" · " + " lub ".join(extras) if extras else ""))
    if shelf:
        names = ", ".join(titles.get(gid, gid) for gid in shelf)
        out.append(f"- **Półka z zapisu ({rotation.get('day', '?')})** — {names}")
        resting = [f"{titles.get(gid, gid)} (do {meta['restUntil']})"
                   for gid, meta in rotation.get("games", {}).items() if (meta.get("restUntil") or "") > today]
        if resting:
            out.append("- **W przerwie** — " + ", ".join(resting))
    if unplayed:
        out.append("- **Dostępne bez sesji w tym okresie** — " + ", ".join(unplayed))
    if queue:
        out.append("- **Następne nowe gry, co drugi dzień jedna** — " + ", ".join(title for _, title in queue[:5]))
    return "\n".join(out) + "\n"


def _load_report_inputs(library_dir: Path) -> tuple[str, dict, dict, dict[str, dict]]:
    reports_dir = library_dir / "reports"
    events_path = reports_dir / "events.jsonl"
    progress_path = reports_dir / "progress.json"
    events_text = events_path.read_text(encoding="utf-8") if events_path.is_file() else ""
    progress_data: dict = {}
    if progress_path.is_file():
        try:
            progress_data = json.loads(progress_path.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            progress_data = {}
    manifest: dict = {}
    try:
        manifest = load_manifest(library_dir)
    except ValueError:
        pass
    game_states: dict[str, dict] = {}
    games_state_dir = reports_dir / "games"
    if games_state_dir.is_dir():
        for p in sorted(games_state_dir.glob("*.json")):
            try:
                game_states[p.stem] = json.loads(p.read_text(encoding="utf-8"))
            except json.JSONDecodeError:
                pass
    return events_text, progress_data, manifest, game_states


def cmd_report(args: argparse.Namespace) -> int:
    events_text, progress_data, manifest, game_states = _load_report_inputs(args.library)
    catalog_games = manifest.get("games", []) if isinstance(manifest.get("games"), list) else []
    print(summarize_events(events_text, progress_data, args.days, catalog_games=catalog_games, game_states=game_states))
    alerts = detect_telemetry_anomalies(events_text, days=args.days, manifest=manifest)
    if alerts:
        print("\n" + format_anomalies_report(alerts, days=args.days).rstrip())
    return 0


def cmd_anomalies(args: argparse.Namespace) -> int:
    events_text, _, manifest, _ = _load_report_inputs(args.library)
    alerts = detect_telemetry_anomalies(events_text, days=args.days, manifest=manifest)
    report = format_anomalies_report(alerts, days=args.days)
    out_path = args.library / "reports" / "anomalies.md"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(report, encoding="utf-8")
    print(report, end="")
    return 0


def format_timeline(
    events_text: str,
    days: int = 2,
    game_filter: str | None = None,
    detail: bool = False,
    limit: int = 250,
    now: datetime | None = None,
) -> str:
    now = now or datetime.now(timezone.utc)
    parsed_events = sorted(_report_events(events_text, days, now), key=lambda item: item[0])

    rows: list[str] = []
    for dt, ev in parsed_events:
        kind = str(ev.get("type") or "")
        gid = str(ev.get("id") or "")
        if game_filter and gid != game_filter:
            continue
        prefix = dt.strftime("%Y-%m-%d %H:%M:%S")

        if kind == "game_start":
            rows.append(f"{prefix} ▶ START GRY {gid} ({ev.get('title', '')}, {ev.get('orientation', '?')})")
        elif kind == "game":
            error_note = f"próby z błędami={ev['attemptsWithMistakes']}, " if "attemptsWithMistakes" in ev else ""
            rows.append(
                f"{prefix} ■ KONIEC GRY {gid}: {ev.get('durationSec', 0)}s, "
                f"poziomy={ev.get('levelsCleared', 0)}, {error_note}"
                f"podpowiedzi={ev.get('hints', 0)}, dotknięcia={ev.get('taps', 0)}"
            )
        elif kind == "game_level":
            ok_icon = ("✅" if ev.get("success") else "❌") if _scored_attempt(ev) else "bez oceny"
            reason = f" ({ev['reason']})" if ev.get("reason") else ""
            rows.append(
                f"{prefix}   {ok_icon} {gid} poz.{_board(ev)}{reason}: "
                f"{ev.get('timeSec', 0)}s, ruchy={ev.get('moves', 0)}, "
                f"błędy={ev.get('mistakes', 0)}, podpowiedzi={ev.get('hints', 0)}"
            )
        elif kind in ("game_pause", "game_resume"):
            tag = "⏸ PAUZA" if kind == "game_pause" else "▶ WZNOWIENIE"
            rows.append(f"{prefix}   {tag} {gid} poz.{_board(ev)}")
        elif kind == "game_action":
            act = str(ev.get("action") or "")
            if detail or act in ("hint", "hint_blocked", "auto_exit", "adapt", "reset", "level_pick", "mistake", "creator_open", "creator_play"):
                det = ev.get("detail")
                det_s = f" {json.dumps(det, ensure_ascii=False)}" if det else ""
                gap_s = f" (+{ev['msSincePrev']}ms)" if "msSincePrev" in ev else ""
                rows.append(f"{prefix}     • {gid} [{act}]{det_s}{gap_s}")
        elif kind == "game_tap" and detail:
            lvl_s = f" poz.{_board(ev)}" if ev.get("level") else ""
            vec = f" dx={ev.get('dx', 0)} dy={ev.get('dy', 0)}" if ev.get("kind") != "tap" else ""
            gap_s = f" (+{ev['msSincePrev']}ms)" if "msSincePrev" in ev else ""
            rows.append(
                f"{prefix}       · {ev.get('kind', 'tap')}{lvl_s} ({ev.get('x', 0)},{ev.get('y', 0)}){vec} "
                f"{ev.get('durMs', 0)}ms target={ev.get('target', '')}{gap_s}"
            )
        elif kind in ("video", "audio"):
            sec = ev.get("watchedSec") if kind == "video" else ev.get("listenedSec")
            icon = "🎬" if kind == "video" else "🎧"
            rows.append(f"{prefix} {icon} {kind.upper()} {ev.get('title', gid)}: {sec or 0}s (done={ev.get('completed', False)})")
        elif kind == "ui_tap" and detail:
            lbl = ev.get("title") or ev.get("label") or ""
            rows.append(f"{prefix}   👆 UI {ev.get('screen', '')} -> {ev.get('target', '')} ({lbl})")

    if not rows:
        return f"Brak zdarzeń w ostatnich {days} dniach" + (f" dla gry {game_filter}" if game_filter else "") + ".\n"
    if limit > 0 and len(rows) > limit:
        shown = rows[-limit:]
        header = f"=== Przebieg (ostatnie {len(shown)} z {len(rows)} zdarzeń, {days} dni) ===\n"
    else:
        shown = rows
        header = f"=== Przebieg ({len(shown)} zdarzeń, {days} dni) ===\n"
    return header + "\n".join(shown) + "\n"


def cmd_timeline(args: argparse.Namespace) -> int:
    events_text, _, _, _ = _load_report_inputs(args.library)
    print(
        format_timeline(
            events_text,
            days=args.days,
            game_filter=args.game,
            detail=args.detail,
            limit=args.limit,
        ),
        end="",
    )
    return 0


def cmd_coach(args: argparse.Namespace) -> int:
    events_text, progress_data, manifest, game_states = _load_report_inputs(args.library)
    brief = build_coach_brief(events_text, progress_data, args.days, manifest=manifest, game_states=game_states)
    out_path = args.library / "reports" / "coach-brief.md"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(brief, encoding="utf-8")
    # Cały raport wypychał jedyną propozycję dla rodzica poza górną krawędź terminala.
    print(brief.partition(DETAILS)[0], end="")
    print(f"Szczegóły: {out_path}")
    return 0


def cmd_insights(args: argparse.Namespace) -> int:
    events_text, _, manifest, game_states = _load_report_inputs(args.library)
    rows = build_game_insights(events_text, days=args.days, manifest=manifest, game_states=game_states)
    report = format_insights_report(rows, days=args.days)
    out_path = args.library / "reports" / "insights.md"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(report, encoding="utf-8")
    print(report, end="")
    return 0
