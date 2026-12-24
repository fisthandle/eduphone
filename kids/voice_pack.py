#!/usr/bin/env python3
"""Buduje, sprawdza i weryfikuje paczkę nagrań lektora neuralnego dla gier HTML5 na Pixelu 8a.

Wspólny kontrakt z kids/src/pl/devices/kids/SpeechText.java:
  clip_key(lang, text) = md5(norm_lang(lang) + "|" + clean(text).lower())

Użycie:
  python3 kids/voice_pack.py list [--all]
  python3 kids/voice_pack.py lint [--all]
  python3 kids/voice_pack.py build [--engine auto|google|edge] [--workers 6] [--prune]
  python3 kids/voice_pack.py build --dry-run            # policz klipy i znaki, bez sieci i zapisu
  python3 kids/voice_pack.py build --max-chars 300000   # świadomie podnieś limit znaków (0 = bez limitu)
  python3 kids/voice_pack.py verify
"""
from __future__ import annotations

import argparse
import base64
import concurrent.futures
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LIB = ROOT / "kids-library"
SHARED = LIB / "games" / "_shared"
VOICE_DIR = SHARED / "voice"

VOICE_BY_LANG = {
    "pl-PL": "pl-PL-ZofiaNeural",
    "en-US": "en-US-AnaNeural",
}

GOOGLE_VOICE_BY_LANG = {
    "pl-PL": os.environ.get("KIDS_TTS_PL_VOICE", "pl-PL-Chirp3-HD-Leda"),
    "en-US": os.environ.get("KIDS_TTS_EN_VOICE", "en-US-Chirp3-HD-Leda"),
}

GOOGLE_CRED_HELP = (
    "Brak pliku klucza Google Cloud TTS. Ustaw GOOGLE_TTS_CREDENTIALS=/sciezka/do/klucza.json "
    "albo umieść lub podlinkuj plik w ~/.config/misiofon/gcp-tts.json"
)
# Domyślny bezpiecznik kosztowy na jedno uruchomienie build (0 = bez limitu).
DEFAULT_MAX_CHARS = {"google": 50_000, "edge": 0}
# Cennik Chirp 3 HD: https://cloud.google.com/text-to-speech/pricing (pierwszy 1 mln znaków w miesiącu gratis).
GOOGLE_USD_PER_MILLION_CHARS = 30.0

_GOOGLE_TOKEN_LOCK = threading.Lock()
_GOOGLE_TOKEN_CACHE: dict[str, object] = {"token": "", "exp": 0.0, "cred_path": ""}

SAFE_NAME_RE = re.compile(r"^[a-z0-9][a-z0-9._-]{0,90}\.(m4a|mp3|ogg|wav)$")


def norm_lang(lang_tag: str | None) -> str:
    if lang_tag and lang_tag.lower().startswith("en"):
        return "en-US"
    return "pl-PL"


def strip_emoji(text: str | None) -> str:
    """Identyczny filtr jak w SpeechText.java: usuwa emoji i symbole dekoracyjne."""
    if not text:
        return ""
    out: list[str] = []
    for ch in text:
        cp = ord(ch)
        drop = (
            cp in (0xFE0F, 0xFE0E, 0x200D, 0x20E3)
            or 0x1F000 <= cp <= 0x1FAFF
            or 0x2600 <= cp <= 0x27BF
            or 0x2B00 <= cp <= 0x2BFF
            or 0x2300 <= cp <= 0x23FF
            or 0x2190 <= cp <= 0x21FF
        )
        out.append(" " if drop else ch)
    return "".join(out)


def clean_text(text: str | None) -> str:
    if not text:
        return ""
    cleaned = re.sub(r"\s+", " ", strip_emoji(text)).strip()
    if len(cleaned) > 600:
        cleaned = cleaned[:600].strip()
    return cleaned


def clip_key(lang_tag: str | None, text: str | None) -> str:
    cleaned = clean_text(text)
    if not cleaned:
        return ""
    payload = f"{norm_lang(lang_tag)}|{cleaned.lower()}"
    return hashlib.md5(payload.encode("utf-8")).hexdigest()


def clip_filename(lang_tag: str, key: str) -> str:
    prefix = "en" if norm_lang(lang_tag) == "en-US" else "pl"
    return f"{prefix}_{key[:14]}.m4a"


def _unescape_js_string(raw: str, quote: str = '"') -> str:
    if quote == "'":
        # Zamień bezpiecznie zawartość pojedynczego cudzysłowu na JSON double-quoted
        escaped = raw.replace("\\'", "'").replace('"', '\\"')
        return json.loads(f'"{escaped}"')
    return json.loads(f'"{raw}"')


def _extract_js_array_strings(src: str, marker: str) -> list[str]:
    pos = src.find(marker)
    if pos < 0:
        return []
    start = src.find("[", pos)
    end = src.find("];", start)
    if start < 0 or end < 0:
        return []
    block = src[start:end]
    return [_unescape_js_string(m.group(1)) for m in re.finditer(r'"((?:[^"\\]|\\.)*)"', block)]


def _extract_js_object_strings(src: str, start_marker: str, end_marker: str) -> dict[str, str]:
    """Kompatybilny wstecznie helper; do tabel LINES używaj _parse_lines_table."""
    pos = src.find(start_marker)
    if pos < 0:
        return {}
    end = src.find(end_marker, pos)
    if end < 0:
        return {}
    block = src[pos:end]
    out: dict[str, str] = {}
    for m in re.finditer(r'([a-zA-Z0-9_]+)\s*:\s*"((?:[^"\\]|\\.)*)"', block):
        out[m.group(1)] = _unescape_js_string(m.group(2))
    return out


# =========================================================================
# Tokenizer podzbioru JS dla statycznych tabel `const LINES = { pl: {...}, en: {...} }`
# =========================================================================

def _read_balanced_braces(src: str, open_pos: int) -> str | None:
    """Zwraca blok od '{' do pasującego '}', respektując stringi i komentarze JS."""
    n = len(src)
    if open_pos < 0 or open_pos >= n or src[open_pos] != "{":
        return None
    depth = 0
    i = open_pos
    while i < n:
        ch = src[i]
        if ch in ('"', "'", "`"):
            q = ch
            i += 1
            while i < n:
                if src[i] == "\\":
                    i += 2
                    continue
                if src[i] == q:
                    i += 1
                    break
                i += 1
            continue
        if ch == "/" and i + 1 < n:
            nxt = src[i + 1]
            if nxt == "/":
                nl = src.find("\n", i + 2)
                i = n if nl < 0 else nl + 1
                continue
            if nxt == "*":
                end_c = src.find("*/", i + 2)
                i = n if end_c < 0 else end_c + 2
                continue
        if ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                return src[open_pos : i + 1]
        i += 1
    return None


def _tokenize_js_object(block: str) -> list[tuple[str, str]]:
    """Tokenizuje prosty literał obiektowy JS: ident, str, '{', '}', ':', ','."""
    tokens: list[tuple[str, str]] = []
    i = 0
    n = len(block)
    while i < n:
        ch = block[i]
        if ch.isspace():
            i += 1
            continue
        if ch == "/" and i + 1 < n:
            if block[i + 1] == "/":
                nl = block.find("\n", i + 2)
                i = n if nl < 0 else nl + 1
                continue
            if block[i + 1] == "*":
                end_c = block.find("*/", i + 2)
                i = n if end_c < 0 else end_c + 2
                continue
        if ch in "{}:,":
            tokens.append((ch, ch))
            i += 1
            continue
        if ch in ('"', "'"):
            q = ch
            j = i + 1
            while j < n:
                if block[j] == "\\":
                    j += 2
                    continue
                if block[j] == q:
                    break
                j += 1
            if j >= n:
                break
            raw = block[i + 1 : j]
            try:
                val = _unescape_js_string(raw, q)
            except json.JSONDecodeError:
                val = raw
            tokens.append(("str", val))
            i = j + 1
            continue
        if ch.isalpha() or ch in ("_", "$"):
            j = i + 1
            while j < n and (block[j].isalnum() or block[j] in ("_", "$")):
                j += 1
            tokens.append(("ident", block[i:j]))
            i = j
            continue
        # Pomiń inne znaki w ewentualnych zagnieżdżonych wartościach (np. liczby/tablice)
        tokens.append(("other", ch))
        i += 1
    return tokens


def _parse_flat_string_map(tokens: list[tuple[str, str]], pos: int) -> tuple[dict[str, str], int]:
    """Parsuje obiekt `{ key: "val", ... }` (pomijając ewentualne pod-obiekty)."""
    out: dict[str, str] = {}
    if pos >= len(tokens) or tokens[pos][0] != "{":
        return out, pos
    pos += 1
    while pos < len(tokens):
        ttype, tval = tokens[pos]
        if ttype == "}":
            return out, pos + 1
        if ttype == ",":
            pos += 1
            continue
        if ttype in ("ident", "str") and pos + 2 < len(tokens) and tokens[pos + 1][0] == ":":
            key = tval
            pos += 2
            if pos < len(tokens) and tokens[pos][0] == "str":
                val = tokens[pos][1]
                pos += 1
                # Obsługa konkatenacji literałów "a" + "b"
                while pos + 1 < len(tokens) and tokens[pos] == ("other", "+") and tokens[pos + 1][0] == "str":
                    val += tokens[pos + 1][1]
                    pos += 2
                out[key] = val
            elif pos < len(tokens) and tokens[pos][0] == "{":
                _, pos = _parse_flat_string_map(tokens, pos)
            else:
                # Pomiń wartość aż do przecinka lub zamknięcia
                depth = 0
                while pos < len(tokens):
                    if tokens[pos][0] == "{":
                        depth += 1
                    elif tokens[pos][0] == "}":
                        if depth == 0:
                            break
                        depth -= 1
                    elif tokens[pos][0] == "," and depth == 0:
                        break
                    pos += 1
        else:
            pos += 1
    return out, pos


def extract_lines_table(src: str) -> dict[str, dict[str, str]]:
    """Wyodrębnia `const LINES = { pl: {...}, en: {...} }` niezależnie od wcięć."""
    m = re.search(r"\b(?:const|let|var)\s+LINES\s*=\s*\{", src)
    if not m:
        return {}
    block = _read_balanced_braces(src, m.end() - 1)
    if not block:
        return {}
    tokens = _tokenize_js_object(block)
    if not tokens or tokens[0][0] != "{":
        return {}
    result: dict[str, dict[str, str]] = {}
    pos = 1
    while pos < len(tokens):
        ttype, tval = tokens[pos]
        if ttype == "}":
            break
        if ttype == ",":
            pos += 1
            continue
        if ttype in ("ident", "str") and pos + 2 < len(tokens) and tokens[pos + 1][0] == ":" and tokens[pos + 2][0] == "{":
            lang_key = tval.lower()
            sub, pos = _parse_flat_string_map(tokens, pos + 2)
            if lang_key in ("pl", "en", "pl-pl", "en-us"):
                short = "en" if lang_key.startswith("en") else "pl"
                result[short] = sub
        else:
            pos += 1
    return result


def discover_games(library_dir: Path, include_unregistered: bool = False) -> list[tuple[str, Path]]:
    """Zwraca deterministyczną listę (game_id, html_path) ze wszystkich gier."""
    games_dir = library_dir / "games"
    found: dict[str, Path] = {}
    mf_path = library_dir / "library.json"
    if mf_path.is_file():
        try:
            mf = json.loads(mf_path.read_text(encoding="utf-8"))
            for g in mf.get("games", []):
                gid = g.get("id")
                entry = g.get("entry")
                if gid and entry:
                    hp = library_dir / entry
                    if hp.is_file():
                        found[gid] = hp
        except Exception:
            pass
    if include_unregistered or not found:
        if games_dir.is_dir():
            for hp in sorted(games_dir.glob("*/index.html")):
                gid = hp.parent.name
                if gid.startswith("_") or gid in found:
                    continue
                found[gid] = hp
    return sorted(found.items(), key=lambda x: x[0])


def extract_game_phrases(game_id: str, html_path: Path) -> tuple[list[tuple[str, str]], list[str]]:
    """Zwraca ([(lang, text), ...], [lint_warnings_or_errors])."""
    src = html_path.read_text(encoding="utf-8")
    out: list[tuple[str, str]] = []
    issues: list[str] = []

    # Jednozdaniowe cele w starszych grach, także przy częściowej tabeli LINES.
    for m in re.finditer(r'\bconst [A-Z_]+_GOAL\s*=\s*"((?:[^"\\]|\\.)*)"', src):
        out.append(("pl-PL", _unescape_js_string(m.group(1))))

    # A. Nowoczesna tabela LINES = { pl: {...}, en: {...} }
    lines = extract_lines_table(src)
    if lines:
        pl_map = lines.get("pl", {})
        en_map = lines.get("en", {})
        if pl_map and en_map:
            pl_keys = set(pl_map.keys())
            en_keys = set(en_map.keys())
            only_pl = sorted(pl_keys - en_keys)
            only_en = sorted(en_keys - pl_keys)
            if only_pl:
                issues.append(f"{game_id}: klucze tylko w LINES.pl (brak w en): {only_pl[:6]}")
            if only_en:
                issues.append(f"{game_id}: klucze tylko w LINES.en (brak w pl): {only_en[:6]}")
        for k, v in pl_map.items():
            if k != "title":
                out.append(("pl-PL", v))
        for k, v in en_map.items():
            if k != "title":
                out.append(("en-US", v))
        if game_id == "pociag-glosek":
            # Słowa na polskich wagonach nie są kwestiami interfejsu PL/EN.
            # Krótkie próbki w SOUNDS mają własne nagrania wbudowane w grę.
            stations = _extract_js_array_strings(src, "const SYLLABLE_STATIONS =")
            samples = re.search(r"^const SOUNDS = (\{.*\});", src, re.MULTILINE)
            if not stations or not samples:
                issues.append("pociag-glosek: nie można odczytać stacji sylab lub próbek dźwięku")
            else:
                embedded = json.loads(samples.group(1))
                for station in stations:
                    for word in station.split():
                        parts = word.split("-")
                        out.append(("pl-PL", "".join(parts).lower()))
                        out.extend(("pl-PL", part.lower()) for part in parts if "pl" + part not in embedded)
        return out, issues

    # B. Starszy format (voice: { pl: ..., en: ... } + HELP_SPEECH + HELP_LEGEND)
    vp = src.find("voice: {")
    ve = src.find("};", vp) if vp >= 0 else -1
    if vp >= 0 and ve > vp:
        vblock = src[vp:ve]
        for m in re.finditer(r'pl:\s*"((?:[^"\\]|\\.)*)"\s*,\s*en:\s*"((?:[^"\\]|\\.)*)"', vblock):
            out.append(("pl-PL", _unescape_js_string(m.group(1))))
            out.append(("en-US", _unescape_js_string(m.group(2))))
    m_hs = re.search(r'const HELP_SPEECH\s*=\s*"((?:[^"\\]|\\.)*)"', src)
    if m_hs:
        out.append(("pl-PL", _unescape_js_string(m_hs.group(1))))
    hl_pos = src.find("const HELP_LEGEND =")
    hl_end = src.find("];", hl_pos) if hl_pos >= 0 else -1
    if hl_pos >= 0 and hl_end > hl_pos:
        for m in re.finditer(r'\bsay"?\s*:\s*"((?:[^"\\]|\\.)*)"', src[hl_pos:hl_end]):
            out.append(("pl-PL", _unescape_js_string(m.group(1))))

    # C. UNIFIED_VOICE_JS_START (wspólna pomoc głosowa 🔊 w grach logicznych/planszowych)
    uv_pos = src.find("UNIFIED_VOICE_JS_START")
    if uv_pos >= 0:
        uv_end = src.find("UNIFIED_VOICE_JS_END", uv_pos)
        uv_block = src[uv_pos : uv_end if uv_end > uv_pos else len(src)]
        for m in re.finditer(r'\b(?:speech|say)"?\s*:\s*"((?:[^"\\]|\\.)*)"', uv_block):
            out.append(("pl-PL", _unescape_js_string(m.group(1))))

    return out, issues


def collect_phrases(
    library_dir: Path = LIB,
    include_unregistered: bool = False,
) -> tuple[list[tuple[str, str, str]], dict[str, int], list[str]]:
    """Zwraca (unikalne (source, lang, clean_text), licznik_przed_dedup_wg_zrodla, bledy_lint)."""
    entries: list[tuple[str, str, str]] = []
    seen: set[tuple[str, str]] = set()
    raw_counts: dict[str, int] = {}
    issues: list[str] = []

    def add(src_name: str, lang: str, text: str) -> None:
        cleaned = clean_text(text)
        nl = norm_lang(lang)
        if not cleaned:
            return
        raw_counts[src_name] = raw_counts.get(src_name, 0) + 1
        if (nl, cleaned.lower()) in seen:
            return
        seen.add((nl, cleaned.lower()))
        entries.append((src_name, nl, cleaned))

    # 1. Wspólne pochwały, mikro-immersja EN i komunikaty w _shared/kids-studio.js
    studio_js = library_dir / "games" / "_shared" / "kids-studio.js"
    if studio_js.is_file():
        src = studio_js.read_text(encoding="utf-8")
        for arr_name in ("const CHEERS_PL =", "const QUICK_PL ="):
            for s in _extract_js_array_strings(src, arr_name):
                add("kids-studio", "pl-PL", s)
        for arr_name in ("const CHEERS_EN =", "const BILINGUAL_EN ="):
            for s in _extract_js_array_strings(src, arr_name):
                add("kids-studio", "en-US", s)
        for pool_key, pool_lang in (("FIXED_PL:", "pl-PL"), ("FIXED_EN:", "en-US")):
            fp_pos = src.find(pool_key)
            if fp_pos >= 0:
                s_idx = src.find("[", fp_pos)
                e_idx = src.find("]", s_idx)
                if s_idx >= 0 and e_idx >= 0:
                    for m in re.finditer(r'"((?:[^"\\]|\\.)*)"', src[s_idx:e_idx]):
                        add("kids-studio", pool_lang, _unescape_js_string(m.group(1)))

    # 2. Wspólna pomoc i tabele poszczególnych gier
    sources = discover_games(library_dir, include_unregistered=include_unregistered)
    start_js = studio_js.with_name("kids-start.js")
    if start_js.is_file():
        sources.insert(0, ("kids-start", start_js))
    for gid, hp in sources:
        g_phrases, g_issues = extract_game_phrases(gid, hp)
        issues.extend(g_issues)
        for lang, txt in g_phrases:
            add(gid, lang, txt)

    # 3. Komunikaty głosowe launchera (LauncherVoice.java)
    launcher_java = ROOT / "kids" / "src" / "pl" / "devices" / "kids" / "LauncherVoice.java"
    if launcher_java.is_file():
        src = launcher_java.read_text(encoding="utf-8")
        for m in re.finditer(r'LINE_[A-Z0-9_]+\s*=\s*"((?:[^"\\]|\\.)*)"', src):
            add("launcher", "pl-PL", _unescape_js_string(m.group(1)))

    return entries, raw_counts, issues


def enumerate_phrases(library_dir: Path = LIB, include_unregistered: bool = False) -> list[tuple[str, str, str]]:
    """Zwraca deterministyczną listę (source, lang, clean_text) ze źródeł gier."""
    entries, _, _ = collect_phrases(library_dir, include_unregistered=include_unregistered)
    return entries


def google_cred_candidates() -> tuple[str, ...]:
    """Miejsca szukania klucza, czytane ze środowiska przy każdym wywołaniu."""
    return (
        os.environ.get("GOOGLE_TTS_CREDENTIALS", ""),
        os.environ.get("GOOGLE_APPLICATION_CREDENTIALS", ""),
        str(Path.home() / ".config" / "misiofon" / "gcp-tts.json"),
    )


def find_google_credentials() -> Path | None:
    for raw in google_cred_candidates():
        if raw:
            p = Path(raw).expanduser()
            if p.is_file():
                return p
    return None


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _get_google_access_token(cred_path: Path) -> str:
    now = time.time()
    with _GOOGLE_TOKEN_LOCK:
        cached = str(_GOOGLE_TOKEN_CACHE.get("token") or "")
        exp = float(_GOOGLE_TOKEN_CACHE.get("exp") or 0.0)
        if cached and _GOOGLE_TOKEN_CACHE.get("cred_path") == str(cred_path) and now < exp - 120:
            return cached

        cred = json.loads(cred_path.read_text(encoding="utf-8"))
        hdr = _b64url(json.dumps({"alg": "RS256", "typ": "JWT"}).encode("utf-8"))
        iat = int(now)
        clm = _b64url(json.dumps({
            "iss": cred["client_email"],
            "scope": "https://www.googleapis.com/auth/cloud-platform",
            "aud": "https://oauth2.googleapis.com/token",
            "iat": iat,
            "exp": iat + 3600,
        }).encode("utf-8"))
        sig_in = f"{hdr}.{clm}".encode("ascii")
        with tempfile.NamedTemporaryFile("w", delete=True, encoding="utf-8") as kf:
            kf.write(cred["private_key"])
            kf.flush()
            sig = subprocess.check_output(["openssl", "dgst", "-sha256", "-sign", kf.name], input=sig_in)
        jwt_tok = f"{hdr}.{clm}.{_b64url(sig)}"
        req = urllib.request.Request(
            "https://oauth2.googleapis.com/token",
            data=urllib.parse.urlencode({
                "grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer",
                "assertion": jwt_tok,
            }).encode("utf-8"),
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )
        with urllib.request.urlopen(req, timeout=30) as resp:
            tok = json.loads(resp.read().decode("utf-8"))["access_token"]
        _GOOGLE_TOKEN_CACHE.update({"token": tok, "exp": now + 3600, "cred_path": str(cred_path)})
        return tok


def synthesize_google(
    lang: str, text: str, dest: Path, cred_path: Path, voice_name: str | None = None, audio_config: dict | None = None
) -> None:
    """Zapisuje w `dest` surowe nagranie; domyślnie MP3 głosem lektora gier (głosy słuchowisk: radio_pack.py)."""
    norm = norm_lang(lang)
    payload = json.dumps({
        "input": {"text": text},
        "voice": {"languageCode": norm, "name": voice_name or GOOGLE_VOICE_BY_LANG[norm]},
        "audioConfig": audio_config or {"audioEncoding": "MP3"},
    }).encode("utf-8")

    last_err: Exception | None = None
    for attempt in range(8):
        try:
            tok = _get_google_access_token(cred_path)
            req = urllib.request.Request(
                "https://texttospeech.googleapis.com/v1/text:synthesize",
                data=payload,
                headers={"Authorization": f"Bearer {tok}", "Content-Type": "application/json"},
            )
            with urllib.request.urlopen(req, timeout=60) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            audio_bytes = base64.b64decode(data["audioContent"])
            if len(audio_bytes) < 256:
                raise RuntimeError("Pusty audioContent z Google TTS")
            dest.write_bytes(audio_bytes)
            return
        except urllib.error.HTTPError as e:
            last_err = e
            if e.code == 401:
                with _GOOGLE_TOKEN_LOCK:
                    _GOOGLE_TOKEN_CACHE["exp"] = 0.0
            if e.code in (401, 429, 500, 502, 503, 504) and attempt < 7:
                wait = min(30.0, (1.5 if e.code == 429 else 0.7) * (2 ** attempt))
                time.sleep(wait)
                continue
            raise
        except Exception as e:
            last_err = e
            if attempt < 7:
                time.sleep(min(20.0, 0.7 * (2 ** attempt)))
                continue
            raise
    if last_err:
        raise last_err


def synthesize_one(lang: str, text: str, dest: Path, provider: str = "auto", cred_path: Path | None = None) -> None:
    use_google = provider == "google" or (provider == "auto" and cred_path is not None)
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as td:
        raw_mp3 = Path(td) / "raw.mp3"
        if use_google:
            if cred_path is None:
                cred_path = find_google_credentials()
            if cred_path is None:
                raise RuntimeError(GOOGLE_CRED_HELP)
            synthesize_google(lang, text, raw_mp3, cred_path)
        else:
            voice = VOICE_BY_LANG[norm_lang(lang)]
            subprocess.run(
                ["uvx", "--from", "edge-tts", "edge-tts", "--voice", voice, "--text", text, "--write-media", str(raw_mp3)],
                check=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.PIPE,
            )
        # Tymczasowy plik w docelowym katalogu (końcówka .m4a dla muxera ffmpeg, kropka na starcie -> pomijany w sync).
        tmp_m4a = dest.parent / f".tmp_{dest.name}"
        af = "silenceremove=start_periods=1:start_threshold=-45dB:detection=peak,loudnorm=I=-16:TP=-1.5:LRA=9"
        try:
            subprocess.run(
                [
                    "ffmpeg", "-y", "-v", "error",
                    "-i", str(raw_mp3),
                    "-af", af,
                    "-ac", "1", "-ar", "24000", "-c:a", "aac", "-b:a", "64k",
                    "-movflags", "+faststart",
                    str(tmp_m4a),
                ],
                check=True,
            )
            tmp_m4a.replace(dest)
        finally:
            if tmp_m4a.exists():
                tmp_m4a.unlink(missing_ok=True)


def cmd_list(library_dir: Path, include_unregistered: bool = False) -> int:
    phrases, raw_counts, issues = collect_phrases(library_dir, include_unregistered=include_unregistered)
    by_src: dict[str, int] = {}
    for src, lang, _ in phrases:
        k = f"{src} ({lang})"
        by_src[k] = by_src.get(k, 0) + 1
    print(f"Total unique spoken phrases: {len(phrases)} (sources: {len(raw_counts)})")
    for k, v in sorted(by_src.items()):
        print(f"  {k:34s}: {v}")
    if issues:
        print(f"\nLint issues ({len(issues)}):", file=sys.stderr)
        for iss in issues:
            print("  !", iss, file=sys.stderr)
    return 0


def cmd_lint(library_dir: Path, include_unregistered: bool = False) -> int:
    """Sprawdza spójność tabel LINES i pokrycie parsera bez sieci i bez paczki audio."""
    phrases, raw_counts, issues = collect_phrases(library_dir, include_unregistered=include_unregistered)
    expected_mins = {
        "kids-studio": (library_dir / "games" / "_shared" / "kids-studio.js", 25),
        "port-i-dzwig": (library_dir / "games" / "port-i-dzwig" / "index.html", 24),
        "rzeka-i-sluza": (library_dir / "games" / "rzeka-i-sluza" / "index.html", 50),
        "kola-zebate": (library_dir / "games" / "kola-zebate" / "index.html", 40),
        "launcher": (ROOT / "kids" / "src" / "pl" / "devices" / "kids" / "LauncherVoice.java", 3),
    }
    for src_name, (src_path, min_cnt) in expected_mins.items():
        if src_path.is_file() and raw_counts.get(src_name, 0) < min_cnt:
            issues.append(
                f"parser wyodrębnił tylko {raw_counts.get(src_name, 0)} fraz dla {src_name} (oczekiwano >= {min_cnt})"
            )
    if issues:
        print(f"VOICE LINT FAILED ({len(issues)}):", file=sys.stderr)
        for iss in issues:
            print("  ✘", iss, file=sys.stderr)
        return 1
    print(f"OK: voice lint clean ({len(phrases)} unikalnych fraz z {len(raw_counts)} źródeł)")
    return 0


def cmd_build(
    library_dir: Path,
    workers: int,
    prune: bool = False,
    include_unregistered: bool = False,
    provider: str = "auto",
    force: bool = False,
    dry_run: bool = False,
    max_chars: int | None = None,
) -> int:
    voice_dir = library_dir / "games" / "_shared" / "voice"
    phrases, raw_counts, issues = collect_phrases(library_dir, include_unregistered=include_unregistered)
    if issues:
        print("WARN: problemy lint w tabelach LINES:", file=sys.stderr)
        for iss in issues[:10]:
            print("  !", iss, file=sys.stderr)

    # Przy jawnym google klucza szukamy dopiero po --dry-run i limicie znaków.
    cred_path = find_google_credentials() if provider == "auto" else None
    effective_provider = "google" if (provider == "google" or cred_path is not None) else "edge"
    if provider == "auto" and cred_path is None:
        print(f"UWAGA: {GOOGLE_CRED_HELP}. Używam edge-tts (inny głos).", file=sys.stderr)

    manifest: dict[str, str] = {}
    todo: list[tuple[str, str, Path]] = []

    for _src, lang, text in phrases:
        key = clip_key(lang, text)
        fname = clip_filename(lang, key)
        manifest[key] = fname
        dest = voice_dir / fname
        if force or not dest.is_file() or dest.stat().st_size < 1024:
            todo.append((lang, text, dest))

    todo_chars = sum(len(t) for _, t, _ in todo)
    voice_desc = (
        f"Google Cloud TTS ({GOOGLE_VOICE_BY_LANG['pl-PL']} / {GOOGLE_VOICE_BY_LANG['en-US']})"
        if effective_provider == "google"
        else f"edge-tts ({VOICE_BY_LANG['pl-PL']} / {VOICE_BY_LANG['en-US']})"
    )
    print(
        f"Voice pack [{voice_desc}]: {len(phrases)} fraz łącznie ({len(raw_counts)} źródeł), "
        f"{len(todo)} do wygenerowania ({todo_chars:,} znaków; {len(phrases) - len(todo)} już na dysku)."
    )

    limit = DEFAULT_MAX_CHARS[effective_provider] if max_chars is None else max_chars
    over_limit = limit > 0 and todo_chars > limit
    if dry_run:
        print(f"DRY-RUN: silnik {effective_provider}, klipów: {len(todo)}, total_chars={todo_chars}")
        cost = todo_chars / 1_000_000 * GOOGLE_USD_PER_MILLION_CHARS
        print(f"  Szacunek dla Google: do ok. {cost:.2f} USD, jeśli darmowy miesięczny limit jest już zużyty")
        if over_limit:
            print(f"  Prawdziwy build zatrzyma limit {limit} znaków (zmień przez --max-chars {todo_chars})")
        print("  Nic nie wysłano i nic nie zapisano.")
        return 0
    if over_limit:
        print(
            f"ERROR: do syntezy jest {todo_chars} znaków, a limit dla silnika {effective_provider} to {limit}. "
            f"Nic nie wysłano. Jeśli to zamierzone, podaj --max-chars {todo_chars} (albo 0, żeby wyłączyć limit).",
            file=sys.stderr,
        )
        return 1
    if effective_provider == "google" and cred_path is None:
        cred_path = find_google_credentials()
        if cred_path is None:
            print(f"ERROR: {GOOGLE_CRED_HELP}", file=sys.stderr)
            return 1

    voice_dir.mkdir(parents=True, exist_ok=True)
    if todo:
        done = 0
        failed: list[str] = []
        with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, workers)) as ex:
            futs = {
                ex.submit(synthesize_one, lang, text, dest, effective_provider, cred_path): (lang, text, dest)
                for lang, text, dest in todo
            }
            for fut in concurrent.futures.as_completed(futs):
                lang, text, dest = futs[fut]
                try:
                    fut.result()
                    done += 1
                    if done % 25 == 0 or done == len(todo):
                        print(f"  [{done}/{len(todo)}] {dest.name}", flush=True)
                except Exception as exc:
                    failed.append(f"{lang}: {text[:50]} -> {exc}")
        if failed:
            for f in failed[:10]:
                print("ERROR:", f, file=sys.stderr)
            return 1

    # Atomowy zapis manifestu PRZED ewentualnym sprzątaniem starych plików
    mf_path = voice_dir / "manifest.json"
    tmp_mf = voice_dir / ".tmp_manifest.json"
    tmp_mf.write_text(json.dumps(dict(sorted(manifest.items())), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tmp_mf.replace(mf_path)

    removed = 0
    if prune:
        keep = set(manifest.values())
        for old in voice_dir.glob("*.m4a"):
            if old.name not in keep:
                old.unlink()
                removed += 1

    total_kb = sum(p.stat().st_size for p in voice_dir.glob("*.m4a")) // 1024
    print(f"OK: {len(manifest)} klipów w {mf_path} ({total_kb} KB, usunięto starych: {removed})")
    return 0


def cmd_verify(library_dir: Path, include_unregistered: bool = False) -> int:
    voice_dir = library_dir / "games" / "_shared" / "voice"
    mf_path = voice_dir / "manifest.json"
    if not mf_path.is_file():
        print(f"VOICE COVERAGE FAILED: brak {mf_path}", file=sys.stderr)
        return 1
    manifest = json.loads(mf_path.read_text(encoding="utf-8"))
    if not isinstance(manifest, dict):
        print("VOICE COVERAGE FAILED: manifest.json nie jest obiektem", file=sys.stderr)
        return 1

    bad_names = [f for f in manifest.values() if not isinstance(f, str) or not SAFE_NAME_RE.match(f)]
    if bad_names:
        print(f"VOICE COVERAGE FAILED: niebezpieczne nazwy plików: {bad_names[:5]}", file=sys.stderr)
        return 1

    phrases, raw_counts, issues = collect_phrases(library_dir, include_unregistered=include_unregistered)
    if issues:
        for iss in issues[:10]:
            print("VOICE LINT:", iss, file=sys.stderr)

    # Bezpiecznik przeciw cichemu zanikowi ekstrakcji po zmianie formatowania JS/Java
    expected_mins = {
        "kids-studio": (library_dir / "games" / "_shared" / "kids-studio.js", 25),
        "port-i-dzwig": (library_dir / "games" / "port-i-dzwig" / "index.html", 24),
        "rzeka-i-sluza": (library_dir / "games" / "rzeka-i-sluza" / "index.html", 50),
        "kola-zebate": (library_dir / "games" / "kola-zebate" / "index.html", 40),
        "launcher": (ROOT / "kids" / "src" / "pl" / "devices" / "kids" / "LauncherVoice.java", 3),
    }
    for src_name, (src_path, min_cnt) in expected_mins.items():
        if src_path.is_file() and raw_counts.get(src_name, 0) < min_cnt:
            print(
                f"VOICE COVERAGE FAILED: parser wyodrębnił tylko {raw_counts.get(src_name, 0)} fraz dla {src_name} (oczekiwano >= {min_cnt})",
                file=sys.stderr,
            )
            return 1

    missing: list[str] = []
    for src, lang, text in phrases:
        key = clip_key(lang, text)
        fname = manifest.get(key)
        if not fname or not (voice_dir / fname).is_file() or (voice_dir / fname).stat().st_size < 1024:
            missing.append(f"[{src} {lang}] {text}")

    if missing:
        print(f"VOICE COVERAGE FAILED: brakuje {len(missing)}/{len(phrases)} nagrań:", file=sys.stderr)
        for m in missing[:15]:
            print("  MISSING:", m[:100], file=sys.stderr)
        return 1

    print(f"OK: voice coverage 100% ({len(phrases)}/{len(phrases)} fraz ma nagranie na dysku)")
    return 0


def _char_limit(raw: str) -> int:
    value = int(raw)
    if value < 0:
        raise argparse.ArgumentTypeError("limit znaków nie może być ujemny")
    return value


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser()
    p.add_argument("cmd", choices=["list", "lint", "build", "verify"])
    p.add_argument("--library", type=Path, default=LIB)
    p.add_argument("--workers", type=int, default=6)
    p.add_argument("--prune", action="store_true", help="Usuń nieużywane pliki .m4a po zapisie manifestu")
    p.add_argument("--all", action="store_true", dest="include_all", help="Skanuj także gry spoza library.json")
    p.add_argument("--provider", "--engine", dest="provider", choices=["auto", "google", "edge"], default="auto", help="Silnik TTS (domyślnie auto: Google Chirp 3 HD jeśli jest klucz, inaczej edge-tts)")
    p.add_argument("--force", action="store_true", help="Wygeneruj ponownie wszystkie klipy (np. przy zmianie silnika TTS)")
    p.add_argument("--dry-run", action="store_true", help="Dla build: policz klipy i znaki bez sieci i bez zapisu plików")
    p.add_argument(
        "--max-chars",
        type=_char_limit,
        default=None,
        metavar="N",
        help=f"Dla build: przerwij przed syntezą powyżej N znaków (0 = bez limitu; domyślnie google {DEFAULT_MAX_CHARS['google']}, edge bez limitu)",
    )
    args = p.parse_args(argv)
    if args.cmd == "list":
        return cmd_list(args.library, include_unregistered=args.include_all)
    if args.cmd == "lint":
        return cmd_lint(args.library, include_unregistered=args.include_all)
    if args.cmd == "build":
        return cmd_build(
            args.library,
            args.workers,
            prune=args.prune,
            include_unregistered=args.include_all,
            provider=args.provider,
            force=args.force,
            dry_run=args.dry_run,
            max_chars=args.max_chars,
        )
    return cmd_verify(args.library, include_unregistered=args.include_all)


if __name__ == "__main__":
    raise SystemExit(main())
