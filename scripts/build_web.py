#!/usr/bin/env python3
"""
Buduje statyczną wersję webową Misiofonu 1:1 z jednego źródła prawdy (`kids-library/games/` + `library.json`).

Tryby:
  python3 scripts/build_web.py                  # szybki build do dist/web/ (symlinki dla ciężkiego voice/ i music/)
  python3 scripts/build_web.py --standalone     # w pełni samodzielna kopia do wrzucenia na serwer WWW / Cloudflare / VPS
  python3 scripts/build_web.py --standalone --lite  # lekka wersja bez nagrań i muzyki (używa Web Speech TTS)
"""
from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LIB_DIR = ROOT / "kids-library"
GAMES_SRC = LIB_DIR / "games"
WEB_SRC = ROOT / "web"
DEFAULT_OUT = ROOT / "dist" / "web"

WEB_CSP = (
    "default-src 'none'; "
    "script-src 'self' 'unsafe-inline'; "
    "style-src 'self' 'unsafe-inline'; "
    "img-src 'self' data: blob:; "
    "media-src 'self' data: blob:; "
    "connect-src 'self'; "
    "base-uri 'none'; "
    "form-action 'none'"
)

# voice-key.js musi być przed mostkiem, który z niego korzysta.
BRIDGE_TAGS = (
    '<script src="../_web/voice-key.js"></script>\n'
    '<script src="../_web/web-bridge.js"></script>'
)

DOMAIN_META = {
    "maszyny": {"label": "Fizyka i Maszyny", "cat": "fizyka", "emoji": "⚙️"},
    "woda": {"label": "Fizyka i Woda", "cat": "fizyka", "emoji": "🌊"},
    "energia": {"label": "Prąd i energia", "cat": "fizyka", "emoji": "⚡"},
    "swiatlo": {"label": "Światło i optyka", "cat": "fizyka", "emoji": "🔦"},
    "kosmos": {"label": "Kosmos i Orbity", "cat": "swiat", "emoji": "🚀"},
    "ziemia": {"label": "Ziemia i Pogoda", "cat": "swiat", "emoji": "🌍"},
    "materia": {"label": "Materia i Przyroda", "cat": "swiat", "emoji": "🧪"},
    "dzwiek": {"label": "Muzyka i dźwięk", "cat": "swiat", "emoji": "🎹"},
    "logika": {"label": "Logika i Zagadki", "cat": "logika", "emoji": "🧩"},
    "strategia": {"label": "Gry strategiczne", "cat": "logika", "emoji": "♟️"},
    "kodowanie": {"label": "Algorytmika", "cat": "logika", "emoji": "🤖"},
    "dedukcja": {"label": "Dedukcja i Ślady", "cat": "logika", "emoji": "🔎"},
    "uwaga": {"label": "Uwaga i Elastyczność", "cat": "logika", "emoji": "🧠"},
    "nauczanie": {"label": "Popraw Misia!", "cat": "logika", "emoji": "🐻"},
    "matematyka": {"label": "Matematyka", "cat": "matematyka", "emoji": "🔢"},
    "geometria": {"label": "Geometria", "cat": "matematyka", "emoji": "📐"},
    "ekonomia": {"label": "Pieniądze i Port", "cat": "matematyka", "emoji": "🏪"},
    "czas": {"label": "Zegar i Czas", "cat": "matematyka", "emoji": "🕒"},
    "biologia": {"label": "Biologia i Ciało", "cat": "swiat", "emoji": "🧬"},
    "tworczosc": {"label": "Warsztat Twórczy", "cat": "tworczosc", "emoji": "🎨"},
    "misje": {"label": "Misje poza ekranem", "cat": "tworczosc", "emoji": "🧱"},
    "czytanie": {"label": "Czytanie i Język", "cat": "jezyk", "emoji": "📖"},
    "jezyk": {"label": "Język i słuchanie", "cat": "jezyk", "emoji": "💬"},
    "pamiec": {"label": "Rozgrzewka i Pamięć", "cat": "logika", "emoji": "🧠"},
}

STAGE_LABELS = {1: "Na start", 2: "Krok dalej", 3: "Wyzwanie", 4: "Łączę pomysły"}


def transform_game_html(html: str) -> str:
    """Przystosowuje źródłowy HTML gry z Android WebView (`https://kids.local`) do przenośnego WWW."""
    # 1. Przepisz CSP z https://kids.local na 'self' (nadal rygorystyczne 100% same-origin)
    html = re.sub(
        r'(<meta\s+http-equiv=["\']Content-Security-Policy["\']\s+content=")([^"]+)("\s*/?>)',
        lambda m: f"{m.group(1)}{WEB_CSP}{m.group(3)}",
        html,
        count=1,
        flags=re.IGNORECASE,
    )
    html = re.sub(
        r"(<meta\s+http-equiv=[\"']Content-Security-Policy[\"']\s+content=')([^']+)('\s*/?>)",
        lambda m: f'{m.group(1).rstrip(chr(39))}"{WEB_CSP}"{m.group(3).lstrip(chr(39))}',
        html,
        count=1,
        flags=re.IGNORECASE,
    )

    # 2. Przepisz bezwzględne ścieżki /_shared/ na względne ../_shared/ (działa pod dowolną domeną i podkatalogiem!)
    html = re.sub(r'(["\'`(])/_shared/', r'\1../_shared/', html)

    # 3. Wstrzyknij voice-key.js i web-bridge.js jako pierwsze skrypty w <head>, zanim ruszy kod gry
    if BRIDGE_TAGS not in html:
        if re.search(r"<head[^>]*>", html, flags=re.IGNORECASE):
            html = re.sub(
                r"(<head[^>]*>)",
                r"\1\n" + BRIDGE_TAGS,
                html,
                count=1,
                flags=re.IGNORECASE,
            )
        else:
            html = BRIDGE_TAGS + "\n" + html

    if "https://kids.local" in html:
        raise ValueError("Niedopuszczalny relikt https://kids.local pozostał po transformacji WWW!")

    return html


def include_audio(src: Path, dst: Path, files: set[Path], standalone: bool) -> None:
    """W paczce umieść tylko nagrania z aktualnego katalogu lub manifestu."""
    if not standalone:
        os.symlink(src.resolve(), dst)
        return
    for name in sorted(files):
        if name.is_absolute() or ".." in name.parts:
            raise ValueError(f"Niepoprawna ścieżka nagrania: {name}")
        (dst / name).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src / name, dst / name)


def build_public_catalog(lib: dict, include_music: bool, include_voice: bool) -> dict:
    """Tworzy publiczny, bezpieczny katalog (zero prywatnych ścieżek filmów, zero danych dziecka)."""
    games_out = []
    for g in lib.get("games", []):
        gid = g["id"]
        src_html = (GAMES_SRC / gid / "index.html").read_text(encoding="utf-8")
        # Echa, ciekawostki i słówka po angielsku nie zmieniają języka gry.
        is_bilingual = bool(re.search(r'<button\b[^>]*\bid="(?:lang|btnLang|langBtn|language)"', src_html))
        learning = g.get("learning") or {}
        domain = str(learning.get("domain") or g.get("group") or "logika")
        stage = int(learning.get("stage") or 1)
        dmeta = DOMAIN_META.get(domain, {"label": "Edukacja", "cat": "logika", "emoji": "🎮"})
        games_out.append({
            "id": gid,
            "title": g.get("title") or gid,
            "group": g.get("group") or "logika",
            "tier": g.get("tier") or "core",
            "color": g.get("color") or "#1B7A6E",
            "icon": f"games/{gid}/icon.png",
            "entry": f"games/{gid}/index.html",
            "bilingual": is_bilingual,
            "listening": learning.get("listening", False),
            "domain": domain,
            "domainLabel": dmeta["label"],
            "category": dmeta["cat"],
            "emoji": dmeta["emoji"],
            "stage": stage,
            "stageLabel": STAGE_LABELS[stage],
            "lesson": {key: learning[key] for key in ("goal", "home", "observe", "challenge")},
            "requiresAny": list(learning.get("requiresAny") or []),
            "unlockDate": g.get("unlockDate") or "",
        })

    # Publiczne metadane wypraw (bez prywatnych plików mp4/m4a)
    expeditions_out = []
    for ex in lib.get("expeditions", []):
        expeditions_out.append({
            "id": ex.get("id", ""),
            "title": ex.get("title", ""),
            "gameId": ex.get("gameId", ""),
        })

    # Publiczna muzyka klasyczna (utwory w domenie publicznej)
    music_out = []
    if include_music:
        for tr in lib.get("music", []):
            f = tr.get("file", "")
            if f and (LIB_DIR / f).is_file():
                music_out.append({
                    "title": tr.get("title") or Path(f).stem,
                    "file": f,
                })

    adv = lib.get("adventure") or {}
    return {
        "name": "Misiofon",
        "maxVisibleGames": int(lib.get("maxVisibleGames") or 3),
        "hasVoicePack": include_voice and (GAMES_SRC / "_shared" / "voice" / "manifest.json").is_file(),
        "hasMusic": bool(music_out),
        "adventure": {
            "id": adv.get("id", "rzeka-i-sluza"),
            "title": adv.get("title", "Rzeka i Śluza"),
            "subtitle": adv.get("subtitle", "Jak statek wspina się pod górę?"),
            "icon": f"games/{adv.get('id', 'rzeka-i-sluza')}/icon.png",
            "color": adv.get("color", "#1E8A78"),
        },
        "games": games_out,
        "expeditions": expeditions_out,
        "music": music_out,
    }


def main() -> int:
    ap = argparse.ArgumentParser(description="Buduje stronę WWW Misiofon 1:1 z katalogu gier.")
    ap.add_argument("--out", type=Path, default=DEFAULT_OUT, help="Katalog wyjściowy (domyślnie dist/web)")
    ap.add_argument("--standalone", action="store_true", help="Kopiuj pliki zamiast symlinków (gotowe na serwer WWW)")
    ap.add_argument("--lite", action="store_true", help="Pomiń ciężkie paczki audio (voice/ i music/) — lżejszy deploy z Web Speech TTS")
    args = ap.parse_args()

    out: Path = args.out.resolve()
    lib = json.loads((LIB_DIR / "library.json").read_text(encoding="utf-8"))
    catalog = build_public_catalog(lib, include_music=not args.lite, include_voice=not args.lite)

    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True, exist_ok=True)

    # 1. Zasoby powłoki webowej (index.html, styles.css, voice-key.js, app.js, web-bridge.js) i zeszyt do druku
    shutil.copy2(WEB_SRC / "index.html", out / "index.html")
    (out / "assets").mkdir(parents=True, exist_ok=True)
    shutil.copy2(WEB_SRC / "styles.css", out / "assets" / "styles.css")
    shutil.copy2(WEB_SRC / "voice-key.js", out / "assets" / "voice-key.js")
    shutil.copy2(WEB_SRC / "app.js", out / "assets" / "app.js")
    (out / "games" / "_web").mkdir(parents=True, exist_ok=True)
    shutil.copy2(WEB_SRC / "voice-key.js", out / "games" / "_web" / "voice-key.js")
    shutil.copy2(WEB_SRC / "web-bridge.js", out / "games" / "_web" / "web-bridge.js")
    shutil.copytree(WEB_SRC / "druk", out / "druk")

    # 2. Wspólne zasoby gier (_shared: CSS, JS, sprites; opcjonalnie voice/)
    shared_src = GAMES_SRC / "_shared"
    shared_dst = out / "games" / "_shared"
    shared_dst.mkdir(parents=True, exist_ok=True)
    for item in shared_src.iterdir():
        if item.name == "voice":
            if catalog["hasVoicePack"]:
                manifest = json.loads((item / "manifest.json").read_text(encoding="utf-8"))
                clips = {Path(file) for file in manifest.values()}
                include_audio(item, shared_dst / "voice", clips | {Path("manifest.json")}, args.standalone)
            continue
        if item.is_dir():
            shutil.copytree(item, shared_dst / item.name)
        else:
            shutil.copy2(item, shared_dst / item.name)

    # 3. Wszystkie gry z library.json (1:1 HTML + icon.png + dodatkowe zasoby gry jeśli istnieją)
    game_count = 0
    for g in lib.get("games", []):
        gid = g["id"]
        gsrc = GAMES_SRC / gid
        gdst = out / "games" / gid
        gdst.mkdir(parents=True, exist_ok=True)
        for item in gsrc.iterdir():
            if item.name == "index.html":
                raw = item.read_text(encoding="utf-8")
                (gdst / "index.html").write_text(transform_game_html(raw), encoding="utf-8")
            elif item.is_dir():
                shutil.copytree(item, gdst / item.name)
            else:
                shutil.copy2(item, gdst / item.name)
        game_count += 1

    # 4. Muzyka klasyczna w tle (domena publiczna, chyba że --lite)
    if catalog["hasMusic"]:
        tracks = {Path(track["file"]).relative_to("music") for track in catalog["music"]}
        include_audio(LIB_DIR / "music", out / "music", tracks, args.standalone)

    # 5. Publiczny, zanonimizowany katalog JSON
    (out / "data").mkdir(parents=True, exist_ok=True)
    (out / "data" / "catalog.json").write_text(
        json.dumps(catalog, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    mode_str = ("standalone" if args.standalone else "dev-symlink") + ("-lite" if args.lite else "-full")
    print(
        f"OK: Misiofon Web zbudowany w {out} ({mode_str}): "
        f"{game_count} gier, voice={'TAK' if catalog['hasVoicePack'] else 'TTS'}, "
        f"music={len(catalog['music'])} utworów"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
