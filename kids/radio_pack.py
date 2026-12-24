#!/usr/bin/env python3
"""Słuchowiska „Miś i Ola sprawdzają”: z tekstów i dźwięków składa gotowe nagrania.

Użycie:
  python3 kids/radio_pack.py check                              # teksty, role i dźwięki, bez składania
  python3 kids/radio_pack.py build [02 05]                      # próba darmowym głosem, biblioteka bez zmian
  python3 kids/radio_pack.py casting [--dry-run]                # te same dwa zdania każdym głosem do wyboru
  python3 kids/radio_pack.py build --provider google --dry-run  # koszt całości, bez sieci i zapisu
  python3 kids/radio_pack.py build --provider google            # komplet nagrań i wpisy w bibliotece

Teksty leżą w kids-library/radio/NN-<id wyprawy>.md: „ROLA: kwestia”, „[dźwięk: opis]”, „[cisza: N s]”.
Dźwięki opisuje kids-library/radio/dzwieki.json, nagrania są w kids-library/audio/_dzwieki/ (poza Gitem):
  wskazowki → opis z tekstu: „sam” to sekundy bez mowy (reszta gra cicho pod następną kwestią), warstwy to
              plik, wycinek od–do, start względem początku, narasta i zanik w sekundach, glosnosc względem
              mowy w LU, bez_basu to częstotliwość (Hz), poniżej której głośnik telefonu i tak nie zagra;
  pliki     → skąd jest nagranie i na jakiej licencji albo co nagrać w domu telefonem.
"""
from __future__ import annotations

import argparse
from array import array
import concurrent.futures
from dataclasses import dataclass
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import wave

from kids_core import load_manifest, slugify, validate_manifest, write_json_atomic
from kids_media import cmd_import_audio
import voice_pack

LIB = Path(__file__).resolve().parent.parent / "kids-library"
SERIES = {"id": "mis-i-ola-sprawdzaja", "title": "Miś i Ola sprawdzają", "group": "swiat", "color": "#E39A2D"}


@dataclass(frozen=True)
class Role:
    voices: tuple[str, ...]  # głosy Google Chirp 3: HD do wyboru; gra pierwszy, pozostałe czekają w `casting`
    rate: float  # tempo względem naturalnego
    stand_in: str  # głos espeak-ng do prób


# Opisy brzmienia: https://ai.google.dev/gemini-api/docs/speech-generation (te same głosy ma Chirp 3: HD).
LADY = Role(("Kore", "Autonoe", "Pulcherrima"), 1.0, "pl+f3")
ROLES = {
    "NARRATORKA": Role(("Sulafat", "Gacrux", "Vindemiatrix"), 0.95, "pl+f2"),
    "MIŚ": Role(("Puck", "Achird", "Sadachbia"), 1.0, "pl+m3"),
    # Leda jest dopiero druga, bo jej głosem mówi już lektor gier.
    "OLA": Role(("Zephyr", "Leda", "Laomedeia"), 1.05, "pl+f5"),
    "PANI MARTA": LADY,
    "PANI ZOSIA": LADY,
    "DZIADEK": Role(("Algenib", "Charon", "Enceladus"), 0.9, "pl+grandpa"),
}
MAIN_CAST = {"NARRATORKA", "MIŚ", "OLA"}
CASTING_TEXT = "Miś potrząsa latarką i słucha, co w niej grzechocze. Jak myślisz, dlaczego lampka nie świeci?"

SAMPLE_RATE = 44_100  # mono 44,1 kHz jak dzisiejsze nagrania w kids-library/audio
SPEECH_LUFS = -19.0  # mediana głośności tych nagrań
LOUDEST_SOUND = -3.0  # dźwięk musi być ciszej od mowy co najmniej o tyle LU
UNDER_SPEECH = -18.0  # tak cicho schodzi dźwięk, który trwa jeszcze pod następną kwestią
CLICK_PEAK = -6.0  # trzask krótszy niż 0,4 s wypada w pomiarze za cicho, więc pilnuje go szczyt (dBFS)
LEAD_IN, TAIL, BEFORE_SOUND = 0.4, 1.5, 0.25

LICENCES = ("CC0 1.0", "domena publiczna", "CC BY 3.0", "CC BY 4.0")
MIN_CHARS, MAX_CHARS = 3200, 4800
LOWER, UPPER = "a-ząćęłńóśźż", "A-ZĄĆĘŁŃÓŚŹŻ"
SPEECH_RE = re.compile(rf"([{UPPER}][{UPPER} ]*[{UPPER}]): (\S.*)")
SOUND_RE = re.compile(r"\[dźwięk: (.+)\]")
SILENCE_RE = re.compile(r"\[cisza: (\d+) s\]")
# Tego syntezator nie przeczyta dobrze: cyfry i znaki, słowa wielkimi literami, samotne spółgłoski, skróty z kropką.
UNREADABLE_RE = re.compile(
    rf"[^{LOWER}{UPPER} .,?!]|\b[{UPPER}]{{2,}}\b|\b(?![aiouwzAIOUWZ]\b)[{LOWER}{UPPER}]\b|\b\w+\.(?= [{LOWER}])"
)


class RadioError(Exception):
    """Powód, dla którego nie da się złożyć nagrania; treść trafia wprost do użytkownika."""


@dataclass
class Episode:
    number: str
    expedition: str
    title: str
    events: list[tuple]  # ("mowa", rola, tekst), ("dźwięk", opis) albo ("cisza", sekundy)
    facts: str
    errors: list[str]

    @property
    def speech(self) -> list[tuple[str, str]]:
        return [event[1:] for event in self.events if event[0] == "mowa"]

    @property
    def cues(self) -> list[str]:
        return [event[1] for event in self.events if event[0] == "dźwięk"]


@dataclass(frozen=True)
class Line:
    """Jedno zdanie do nagrania. Leży w pamięci raz, więc poprawka tekstu kosztuje tylko zmienione zdania."""

    provider: str
    voice: str
    rate: float
    text: str

    @property
    def path(self) -> Path:
        key = "|".join((self.provider, self.voice, str(self.rate), self.text))
        return cache_dir() / "zdania" / f"{hashlib.sha256(key.encode()).hexdigest()[:32]}.wav"


def cache_dir() -> Path:
    path = Path.home() / ".cache" / "misiofon" / "radio"
    path.mkdir(parents=True, exist_ok=True)
    return path


# --- teksty i manifest dźwięków ---------------------------------------------------------------------------------


def read_episode(path: Path) -> Episode:
    head, _, rest = path.read_text(encoding="utf-8").partition("\n## Scenariusz\n")
    script, _, facts = rest.partition("\n## Fakty\n")
    number, expedition = path.stem.split("-", 1)
    title = re.fullmatch(rf"# {number}\. (.+)", head.strip())
    episode = Episode(number, expedition, title[1] if title else "", [], facts, [])
    if not title:
        episode.errors.append(f"pierwszy wiersz to nie „# {number}. Tytuł”")
    for row in filter(None, map(str.strip, script.splitlines())):
        if m := SPEECH_RE.fullmatch(row):
            episode.events.append(("mowa", m[1], m[2]))
        elif m := SOUND_RE.fullmatch(row):
            episode.events.append(("dźwięk", m[1]))
        elif m := SILENCE_RE.fullmatch(row):
            episode.events.append(("cisza", int(m[1])))
        else:
            episode.errors.append(f"wiersz bez roli, dźwięku i ciszy: {row[:60]}")
    return episode


def load_radio(library: Path) -> tuple[list[Episode], dict]:
    radio = library / "radio"
    episodes = [read_episode(path) for path in sorted(radio.glob("[0-9][0-9]-*.md"))]
    return episodes, json.loads((radio / "dzwieki.json").read_text(encoding="utf-8"))


def blocking_errors(episode: Episode, sounds: dict) -> list[str]:
    """Błędy, z którymi odcinka nie da się złożyć albo zabrzmi źle."""
    errors = list(episode.errors)
    if not episode.speech:
        errors.append("brak kwestii do wypowiedzenia")
    for role, text in episode.speech:
        if role not in ROLES:
            errors.append(f"rola bez głosu: {role}")
        for m in UNREADABLE_RE.finditer(text):
            errors.append(f"syntezator źle przeczyta „{m[0]}”: {text[:60]}")
    for cue in dict.fromkeys(episode.cues):
        layers = sounds["wskazowki"].get(cue, {}).get("warstwy")
        if not layers:
            errors.append(f"dźwięku nie ma w dzwieki.json: {cue}")
            continue
        for layer in layers:
            source = sounds["pliki"].get(layer["plik"], {})
            signed = source.get("adres") and source.get("autor") and source.get("licencja") in LICENCES
            if not signed and "nagraj" not in source:
                errors.append(f"dźwięk bez źródła, autora lub dozwolonej licencji: {layer['plik']}")
            if layer["glosnosc"] > LOUDEST_SOUND:
                errors.append(f"dźwięk zagłuszy mowę ({layer['glosnosc']} LU): {cue}")
    return errors


def script_errors(episode: Episode) -> list[str]:
    """Umowa ze scenariuszami: długość, obsada i źródła."""
    errors = []
    chars = sum(len(text) for _, text in episode.speech)
    if not MIN_CHARS <= chars <= MAX_CHARS:
        errors.append(f"tekst mówiony ma {chars} znaków, a powinien {MIN_CHARS}–{MAX_CHARS}")
    guests = {role for role, _ in episode.speech} - MAIN_CAST
    if len(guests) > 1:
        errors.append("więcej niż jeden gość: " + ", ".join(sorted(guests)))
    if "](https://" not in episode.facts:
        errors.append("część „Fakty” nie ma źródeł")
    return errors


def missing_files(episodes: list[Episode], sounds: dict, folder: Path) -> tuple[list[str], list[str]]:
    """Pliki, których nie ma na dysku: pobrane kiedyś ze strony i takie, które trzeba nagrać w domu."""
    names = dict.fromkeys(
        layer["plik"] for ep in episodes for cue in ep.cues for layer in sounds["wskazowki"][cue]["warstwy"]
    )
    absent = [name for name in names if not (folder / name).is_file()]
    home = [name for name in absent if "nagraj" in sounds["pliki"][name]]
    return [name for name in absent if name not in home], home


# --- mowa -------------------------------------------------------------------------------------------------------


def line_for(provider: str, role: str, text: str) -> Line:
    cast = ROLES[role]
    return Line(provider, cast.voices[0] if provider == "google" else cast.stand_in, cast.rate, text)


def read_clip(path: Path) -> tuple[int, array]:
    """Próbki bez ciszy na brzegach; zapas zostaje na ciche głoski, na przykład końcowe „ś”."""
    with wave.open(str(path)) as wav:
        rate, samples = wav.getframerate(), array("h", wav.readframes(wav.getnframes()))
    step = rate // 100
    peaks = [max(map(abs, samples[i : i + step])) for i in range(0, len(samples), step)]
    threshold = max(peaks, default=0) / 100
    loud = [i for i, peak in enumerate(peaks) if peak > threshold]
    if not loud:
        raise RadioError(f"puste nagranie: {path.name}")
    return rate, samples[max(0, loud[0] - 3) * step : (loud[-1] + 8) * step]


def synthesize(line: Line, cred_path: Path | None) -> None:
    line.path.parent.mkdir(exist_ok=True)
    part = line.path.with_suffix(".part")
    if line.provider == "google":
        audio = {"audioEncoding": "LINEAR16", "speakingRate": line.rate}
        voice_pack.synthesize_google("pl-PL", line.text, part, cred_path, f"pl-PL-Chirp3-HD-{line.voice}", audio)
    else:
        speed = str(round(175 * line.rate))
        cmd = ["espeak-ng", "-v", line.voice, "-s", speed, "-w", str(part), "--stdin"]
        subprocess.run(cmd, input=line.text, text=True, check=True, capture_output=True)
    read_clip(part)  # zepsuty plik nie może zostać w pamięci jako gotowe zdanie
    part.replace(line.path)


def record_missing(lines: list[Line], *, dry_run: bool, max_chars: int | None) -> bool:
    """Nagrywa zdania, których nie ma jeszcze w pamięci. False oznacza, że był to tylko --dry-run."""
    lines = list(dict.fromkeys(lines))
    provider = lines[0].provider
    missing = [line for line in lines if not line.path.is_file()]
    chars = sum(len(line.text) for line in missing)
    print(f"Mowa [{provider}]: {len(lines)} zdań, do nagrania {len(missing)} ({chars} znaków), reszta jest w pamięci.")
    limit = voice_pack.DEFAULT_MAX_CHARS.get(provider, 0) if max_chars is None else max_chars
    over_limit = f"do syntezy jest {chars} znaków, a limit to {limit} (zmień przez --max-chars {chars})"
    if dry_run:
        if provider == "google":
            cost = chars / 1_000_000 * voice_pack.GOOGLE_USD_PER_MILLION_CHARS
            print(f"  Szacunek dla Google: do ok. {cost:.2f} USD, jeśli darmowy miesięczny limit jest już zużyty.")
        if 0 < limit < chars:
            print(f"  Prawdziwy przebieg się zatrzyma: {over_limit}.")
        print("  Nic nie wysłano i nic nie zapisano.")
        return False
    if 0 < limit < chars:
        raise RadioError(f"{over_limit}. Nic nie wysłano.")
    cred_path = voice_pack.find_google_credentials() if provider == "google" and missing else None
    if provider == "google" and missing and cred_path is None:
        raise RadioError(voice_pack.GOOGLE_CRED_HELP)
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        try:
            for done, _ in enumerate(pool.map(lambda line: synthesize(line, cred_path), missing), 1):
                if done % 50 == 0 or done == len(missing):
                    print(f"  [{done}/{len(missing)}]", flush=True)
        except Exception as exc:
            pool.shutdown(cancel_futures=True)
            raise RadioError(f"synteza przerwana: {exc}. Gotowe zdania zostają w pamięci, uruchom ponownie.") from exc
    return True


# --- montaż -----------------------------------------------------------------------------------------------------


def ffmpeg(*args: object) -> str:
    cmd = ["ffmpeg", "-nostdin", "-hide_banner", "-nostats", "-y", *map(str, args)]
    result = subprocess.run(cmd, text=True, capture_output=True)
    if result.returncode:
        raise RadioError("ffmpeg: " + " ".join(result.stderr.strip().splitlines()[-2:]))
    return result.stderr


def measure(path: Path, cut: tuple = (), peak: str = "sample", before: str = "") -> tuple[float, float, float]:
    """Głośność całości i najgłośniejszych 0,4 s (LUFS) oraz szczyt (dBFS) według EBU R128."""
    # Cisza dokoła jest po to, żeby okno 0,4 s objęło także krótkie stuknięcie.
    chain = f"aformat=channel_layouts=mono,{before}adelay=400,apad=pad_dur=0.4,ebur128=peak={peak}"
    frames, _, summary = ffmpeg(*cut, "-i", path, "-af", chain, "-f", "null", "-").rpartition("Summary:")
    whole, top = (float(re.search(rf"{name}:\s+(\S+)", summary)[1]) for name in ("I", "Peak"))
    return whole, max(map(float, re.findall(r"M:\s*(\S+)", frames))), top


def arrange(episode: Episode, durations: list[float], sounds: dict) -> tuple[list[float], list[tuple], float]:
    """Oś czasu w sekundach: początki kwestii, dźwięki (początek, najdalszy koniec, wskazówka) i długość całości."""
    at, previous, starts, placed, open_sounds = LEAD_IN, None, [], [], []
    for kind, *event in episode.events:
        if kind == "cisza":
            # W ciszy dziecko myśli albo coś robi: trwa dokładnie tyle, ile w tekście, i nic w niej nie gra.
            placed += [(start, at, cue) for start, cue in open_sounds]
            open_sounds, previous = [], None
            at += event[0]
        elif kind == "dźwięk":
            if cue := sounds.get(event[0]):
                at += BEFORE_SOUND if previous else 0
                open_sounds.append((at, cue))
                at, previous = at + cue["sam"], None
        else:
            role, text = event
            if previous:
                # Oddech rośnie z długością poprzedniej kwestii i jest dłuższy, gdy ta sama osoba zaczyna nowy akapit.
                at += 0.3 + 0.0015 * min(len(previous[1]), 200) + (0.2 if previous[0] == role else 0)
            starts.append(at)
            at, previous = at + durations[len(starts) - 1], (role, text)
            placed += [(start, at, cue) for start, cue in open_sounds]
            open_sounds = []
    return starts, placed + [(start, at + TAIL, cue) for start, cue in open_sounds], at + TAIL


def assemble(episode: Episode, provider: str, sounds: dict, folder: Path, out: Path, work: Path) -> str:
    """Składa odcinek do `out` i zwraca wiersz raportu z pomiarami."""
    ready = {
        cue: sounds["wskazowki"][cue]
        for cue in episode.cues
        if all((folder / layer["plik"]).is_file() for layer in sounds["wskazowki"][cue]["warstwy"])
    }
    clips = [read_clip(line_for(provider, role, text).path) for role, text in episode.speech]
    rate = clips[0][0]
    starts, placed, total = arrange(episode, [len(samples) / rate for _, samples in clips], ready)

    # Każda rola dostaje własną ścieżkę i jedno wzmocnienie na odcinek: wyrównuje głosy, a nie spłaszcza gry.
    tracks: dict[str, array] = {}
    for start, (role, _), (_, samples) in zip(starts, episode.speech, clips):
        track = tracks.setdefault(role, array("h", bytes(2 * round(total * rate))))
        first = round(start * rate)
        track[first : first + len(samples)] = samples
    inputs, chains = [], []
    for role, track in tracks.items():
        path = work / f"rola-{len(chains)}.wav"
        with wave.open(str(path), "wb") as wav:
            wav.setparams((1, 2, rate, 0, "NONE", ""))
            wav.writeframes(track.tobytes())
        gain = SPEECH_LUFS - measure(path)[0]
        chains.append(f"[{len(chains)}:a]volume={gain:.2f}dB,aresample={SAMPLE_RATE}[w{len(chains)}]")
        inputs += ["-i", path]
    for start, limit, cue in placed:
        for layer in cue["warstwy"]:
            offset = layer.get("start", 0)
            length = min(layer["do"] - layer["od"], limit - start - offset)
            if length < 0.01:
                continue  # warstwa miałaby wejść dopiero w ciszy
            cut = ("-ss", layer["od"], "-t", round(length, 3))
            low_cut = f"highpass=f={layer['bez_basu']}," if "bez_basu" in layer else ""
            _, momentary, peak = measure(folder / layer["plik"], cut, before=low_cut)
            gain = min(SPEECH_LUFS + layer["glosnosc"] - momentary, CLICK_PEAK - peak)
            fade = min(layer.get("zanik", 0.15), length / 2)
            rise = layer.get("narasta", 0.005)
            chain = f"aformat=channel_layouts=mono,{low_cut}aresample={SAMPLE_RATE},volume={gain:.2f}dB,afade=d={rise}"
            alone = cue["sam"] - offset
            if alone < length and layer["glosnosc"] > UNDER_SPEECH:
                level = 10 ** ((UNDER_SPEECH - layer["glosnosc"]) / 20)
                chain += f",afade=t=out:st={max(0, alone - 0.35):.3f}:d=0.35:silence={level:.4f}"
            chain += f",afade=t=out:st={length - fade:.3f}:d={fade:.3f}"
            chains.append(f"[{len(chains)}:a]{chain},adelay={round((start + offset) * SAMPLE_RATE)}S[w{len(chains)}]")
            inputs += [*cut, "-i", folder / layer["plik"]]
    voices = "".join(f"[w{i}]" for i in range(len(tracks)))
    effects = "".join(f"[w{i}]" for i in range(len(tracks), len(chains)))
    graph = ";".join([
        *chains,
        f"{voices}amix=inputs={len(tracks)}:normalize=0,asplit[mowa][mowa2]",
        f"anullsrc=r={SAMPLE_RATE}:cl=mono:d={total:.3f}[pusto]",
        f"[pusto]{effects}amix=inputs={1 + len(chains) - len(tracks)}:normalize=0:duration=first,asplit[efekty][tlo]",
        "[mowa2][tlo]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.8:level=0[calosc]",
    ])
    ffmpeg(
        *inputs, "-filter_complex", graph,
        "-map", "[mowa]", work / "mowa.wav", "-map", "[efekty]", work / "efekty.wav",
        "-map", "[calosc]", "-c:a", "flac", "-sample_fmt", "s16", out,
    )  # fmt: skip
    whole, _, peak = measure(out, peak="true")
    loudest = measure(work / "efekty.wav")[1] - measure(work / "mowa.wav")[0]
    missing = len(set(episode.cues) - set(ready))
    return (
        f"{episode.number} {episode.title}: {int(total // 60)}:{int(total % 60):02d}, {whole:.1f} LUFS, "
        f"szczyt {peak:.1f} dBTP, najgłośniejszy dźwięk {loudest:+.1f} LU wobec mowy, bez dźwięku: {missing}"
    )


# --- biblioteka -------------------------------------------------------------------------------------------------


def credit(episodes: list[Episode], sounds: dict) -> str:
    """Autorzy dźwięków, których licencja wymaga podpisu."""
    signed: dict[str, None] = {}
    for layer in (l for ep in episodes for cue in ep.cues for l in sounds["wskazowki"][cue]["warstwy"]):
        source = sounds["pliki"][layer["plik"]]
        if source.get("licencja", "").startswith("CC BY"):
            signed[f"{source['autor']} ({source['licencja']})"] = None
    return "Dźwięki: " + ", ".join(signed) if signed else ""


def publish(library: Path, episodes: list[Episode], recordings: list[Path], sounds: dict) -> None:
    """Wpisuje komplet do biblioteki tą samą drogą co `import-audio`; gdy coś zawiedzie, zostaje stara biblioteka."""
    data = load_manifest(library)
    for story in data.get("audio", []):
        if story["id"] == SERIES["id"]:
            story["tracks"] = []  # numeracja od nowa daje te same nazwy i identyfikatory przy ponownym nagraniu
    with tempfile.TemporaryDirectory(dir=cache_dir()) as tmp:
        staging = Path(tmp)
        folder = staging / "audio" / SERIES["id"]
        folder.mkdir(parents=True)
        shutil.copy(library / "radio" / "cover.jpg", folder / "cover.jpg")
        write_json_atomic(staging / "library.json", data)
        for episode, recording in zip(episodes, recordings):
            code = cmd_import_audio(argparse.Namespace(
                library=staging, story=SERIES["id"], story_title=SERIES["title"], group=SERIES["group"],
                color=SERIES["color"], lang="pl", unlock_date=None, source=str(recording), title=episode.title,
            ))  # fmt: skip
            if code:
                raise RadioError(f"import-audio nie przyjął odcinka {episode.number}")
        data = load_manifest(staging)
        story = next(story for story in data["audio"] if story["id"] == SERIES["id"])
        if signed := credit(episodes, sounds):
            story["credit"] = signed
        tracks = {episode.expedition: track["id"] for episode, track in zip(episodes, story["tracks"])}
        for expedition in data.get("expeditions", []):
            # Wyprawa z innym słuchowiskiem zostaje przy swoim.
            if expedition["id"] in tracks and expedition.get("trackId", SERIES["id"]).startswith(SERIES["id"]):
                expedition["trackId"] = tracks[expedition["id"]]
        if errors := validate_manifest(library, data, allow_missing_media=True):
            raise RadioError("biblioteka nie przyjęła wpisów: " + "; ".join(errors))
        target = library / "audio" / SERIES["id"]
        target.mkdir(parents=True, exist_ok=True)
        for path in folder.iterdir():
            shutil.move(path, target / path.name)
    write_json_atomic(library / "library.json", data)
    print(f"OK: seria „{SERIES['title']}” jest w bibliotece ({len(episodes)} nagrań).")


# --- polecenia --------------------------------------------------------------------------------------------------


def cmd_check(args: argparse.Namespace) -> int:
    episodes, sounds = load_radio(args.library)
    failed = False
    for episode in episodes:
        chars = {role: sum(len(t) for r, t in episode.speech if r == role) for role, _ in episode.speech}
        cast = ", ".join(f"{role.title()} {count}" for role, count in chars.items())
        silence = sum(event[1] for event in episode.events if event[0] == "cisza")
        print(
            f"{episode.number} {episode.title}: {sum(chars.values())} znaków ({cast}), "
            f"cisza {silence} s, dźwięki {len(episode.cues)}"
        )
        for error in blocking_errors(episode, sounds) + script_errors(episode):
            print(f"   BŁĄD: {error}")
            failed = True
    if failed:
        return 1
    downloaded, home = missing_files(episodes, sounds, args.library / "audio" / "_dzwieki")
    waiting = sum(cue.get("stan") == "do odsłuchu" for cue in sounds["wskazowki"].values())
    total = sum(len(text) for episode in episodes for _, text in episode.speech)
    print(f"Razem {total} znaków, {len(sounds['wskazowki'])} dźwięków, do odsłuchu {waiting}.")
    for name in downloaded:
        print(f"   brak pliku {name}: {sounds['pliki'][name]['adres']}")
    for name in home:
        print(f"   nagraj w domu {name}: {sounds['pliki'][name]['nagraj']}")
    return 0


def cmd_build(args: argparse.Namespace) -> int:
    episodes, sounds = load_radio(args.library)
    folder = args.library / "audio" / "_dzwieki"
    chosen = [ep for ep in episodes if not args.episodes or ep.number in args.episodes]
    if unknown := set(args.episodes) - {ep.number for ep in episodes}:
        raise RadioError("nie ma odcinka: " + ", ".join(sorted(unknown)))
    if errors := [f"{ep.number}: {error}" for ep in chosen for error in blocking_errors(ep, sounds)]:
        raise RadioError("popraw najpierw:\n  " + "\n  ".join(errors))
    # Do biblioteki idzie tylko komplet nagrany prawdziwym głosem.
    to_library = args.provider == "google" and not args.episodes
    downloaded, home = missing_files(chosen, sounds, folder)
    if downloaded and to_library:
        raise RadioError(f"w {folder} brakuje pobranych dźwięków: " + ", ".join(downloaded))
    lines = [line_for(args.provider, role, text) for ep in chosen for role, text in ep.speech]
    if not record_missing(lines, dry_run=args.dry_run, max_chars=args.max_chars):
        return 0
    target = cache_dir() / f"proba-{args.provider}"
    target.mkdir(exist_ok=True)
    recordings = []
    for episode in chosen:
        recordings.append(target / f"{episode.number}-{slugify(episode.title)}.flac")
        with tempfile.TemporaryDirectory(dir=cache_dir()) as work:
            print(assemble(episode, args.provider, sounds, folder, recordings[-1], Path(work)), flush=True)
    for name in downloaded + home:
        print(f"UWAGA: bez dźwięku {name}", file=sys.stderr)
    if to_library:
        publish(args.library, episodes, recordings, sounds)
    else:
        print(f"Nagrania próbne są w {target}. Biblioteka bez zmian.")
    return 0


def cmd_casting(args: argparse.Namespace) -> int:
    samples = {
        f"{slugify(role)}-{nr}-{voice.lower()}": Line("google", voice, cast.rate, CASTING_TEXT)
        for role, cast in ROLES.items()
        for nr, voice in enumerate(cast.voices, 1)
    }
    if not record_missing(list(samples.values()), dry_run=args.dry_run, max_chars=args.max_chars):
        return 0
    target = cache_dir() / "casting"
    target.mkdir(exist_ok=True)
    for name, line in samples.items():
        # Ta sama głośność, żeby głośniejszy głos nie wydał się lepszy.
        gain = SPEECH_LUFS - measure(line.path)[0]
        ffmpeg("-i", line.path, "-af", f"volume={gain:.2f}dB", target / f"{name}.flac")
    print(f"Próbki głosów: {target}. Wybrany głos wpisz jako pierwszy przy roli w ROLES w {Path(__file__).name}.")
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Słuchowiska „Miś i Ola sprawdzają”")
    parser.add_argument("--library", type=Path, default=LIB)
    commands = parser.add_subparsers(dest="cmd", required=True)
    check = commands.add_parser("check", help="Sprawdź teksty, role i dźwięki bez składania")
    check.set_defaults(func=cmd_check)
    build = commands.add_parser("build", help="Złóż odcinki; komplet z --provider google trafia do biblioteki")
    build.add_argument("episodes", nargs="*", metavar="NN", help="Numery odcinków do próby (domyślnie wszystkie)")
    build.add_argument("--provider", choices=["espeak", "google"], default="espeak", help="espeak: darmowy, do prób")
    build.set_defaults(func=cmd_build)
    casting = commands.add_parser("casting", help="Nagraj dwa zdania każdym głosem do wyboru (Google)")
    casting.set_defaults(func=cmd_casting)
    for command in (build, casting):
        command.add_argument("--dry-run", action="store_true", help="Policz znaki i koszt bez sieci i zapisu")
        command.add_argument("--max-chars", type=voice_pack._char_limit, metavar="N", help="Limit znaków (0 = brak)")
    args = parser.parse_args(argv)
    try:
        return args.func(args)
    except RadioError as exc:
        print(f"BŁĄD: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
