"""Import i konwersja filmów oraz nagrań audio do kids-library (yt-dlp, ffmpeg)."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import re
import shutil
import sys
import tempfile

from kids_core import init_library_layout, load_manifest, run_cmd, slugify, write_json_atomic


def probe_duration_sec(media_path: Path) -> int:
    res = run_cmd(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(media_path),
        ],
        check=False,
    )
    try:
        return max(1, int(round(float(res.stdout.strip()))))
    except ValueError:
        return 0


def probe_is_mobile_h264_aac(media_path: Path) -> bool:
    res = run_cmd(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "stream=codec_type,codec_name,pix_fmt,width,height,channels",
            "-of",
            "json",
            str(media_path),
        ],
        check=False,
    )
    if res.returncode != 0:
        return False
    try:
        streams = json.loads(res.stdout).get("streams", [])
    except json.JSONDecodeError:
        return False
    v = next((s for s in streams if s.get("codec_type") == "video"), None)
    a = next((s for s in streams if s.get("codec_type") == "audio"), None)
    if not v or not a:
        return False
    return (
        v.get("codec_name") == "h264"
        and v.get("pix_fmt") == "yuv420p"
        and int(v.get("width") or 9999) <= 1280
        and int(v.get("height") or 9999) <= 720
        and a.get("codec_name") == "aac"
        and int(a.get("channels") or 9) <= 2
    )


def next_numbered_stem(directory: Path, slug: str) -> str:
    max_num = 0
    if directory.exists():
        for p in directory.iterdir():
            m = re.match(r"^(\d+)-", p.name)
            if m:
                max_num = max(max_num, int(m.group(1)))
    return f"{max_num + 1:03d}-{slug}"


def cmd_import_video(args: argparse.Namespace) -> int:
    library_dir: Path = args.library
    init_library_layout(library_dir)
    series_id = slugify(args.series)
    source: str = args.source
    is_url = source.startswith(("http://", "https://"))

    with tempfile.TemporaryDirectory(prefix="kids-video-") as tmpdir:
        tmp = Path(tmpdir)
        detected_title = args.title
        if is_url:
            out_tpl = str(tmp / "src.%(ext)s")
            print(f"Pobieram wideo przez yt-dlp...")
            run_cmd(
                [
                    "yt-dlp",
                    "--no-playlist",
                    "--write-info-json",
                    "-f",
                    "bv*[height<=720][vcodec^=avc1][ext=mp4]+ba[ext=m4a]/bv*[height<=720][ext=mp4]+ba[ext=m4a]/bv*[height<=720]+ba/b[height<=720]/best",
                    "--merge-output-format",
                    "mkv",
                    "-o",
                    out_tpl,
                    source,
                ],
                capture=False,
            )
            media_candidates = [p for p in tmp.iterdir() if p.name.startswith("src.") and not p.name.endswith(".json")]
            if not media_candidates:
                raise RuntimeError("yt-dlp nie zapisał pliku wideo")
            src_path = media_candidates[0]
            info_files = list(tmp.glob("*.info.json"))
            if not detected_title and info_files:
                info = json.loads(info_files[0].read_text(encoding="utf-8"))
                detected_title = info.get("title") or series_id
        else:
            src_path = Path(source).expanduser().resolve()
            if not src_path.is_file():
                print(f"BŁĄD: brak pliku {src_path}", file=sys.stderr)
                return 1
            if not detected_title:
                detected_title = src_path.stem.replace("_", " ").replace("-", " ").strip()

        title = detected_title or "Odcinek"
        ep_slug = slugify(title)
        target_dir = (library_dir / "inbox" / series_id) if args.inbox else (library_dir / "videos" / series_id)
        target_dir.mkdir(parents=True, exist_ok=True)
        stem = next_numbered_stem(target_dir, ep_slug)
        out_mp4 = target_dir / f"{stem}.mp4"
        out_jpg = target_dir / f"{stem}.jpg"

        if probe_is_mobile_h264_aac(src_path):
            print(f"Remuxuję (już 720p H.264/AAC): {out_mp4.name}")
            run_cmd(
                [
                    "ffmpeg",
                    "-nostdin",
                    "-y",
                    "-hide_banner",
                    "-loglevel",
                    "error",
                    "-i",
                    str(src_path),
                    "-map",
                    "0:v:0",
                    "-map",
                    "0:a:0",
                    "-c",
                    "copy",
                    "-movflags",
                    "+faststart",
                    str(out_mp4),
                ],
                capture=False,
            )
        else:
            print(f"Konwertuję do 720p H.264/AAC: {out_mp4.name}")
            run_cmd(
                [
                    "ffmpeg",
                    "-nostdin",
                    "-y",
                    "-hide_banner",
                    "-loglevel",
                    "error",
                    "-i",
                    str(src_path),
                    "-vf",
                    "scale='min(1280,iw)':'min(720,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2",
                    "-c:v",
                    "libx264",
                    "-profile:v",
                    "high",
                    "-level",
                    "4.1",
                    "-pix_fmt",
                    "yuv420p",
                    "-crf",
                    "23",
                    "-preset",
                    "fast",
                    "-c:a",
                    "aac",
                    "-b:a",
                    "128k",
                    "-ac",
                    "2",
                    "-movflags",
                    "+faststart",
                    str(out_mp4),
                ],
                capture=False,
            )
        duration = probe_duration_sec(out_mp4)
        thumb_sec = min(10, max(1, int(duration * 0.15))) if duration > 2 else 0
        run_cmd(
            [
                "ffmpeg",
                "-nostdin",
                "-y",
                "-hide_banner",
                "-loglevel",
                "error",
                "-ss",
                str(thumb_sec),
                "-i",
                str(out_mp4),
                "-frames:v",
                "1",
                "-vf",
                "scale=480:-2",
                "-q:v",
                "4",
                str(out_jpg),
            ],
            check=False,
        )

    if args.inbox:
        print(f"Zapisano w poczekalni (inbox): {out_mp4}")
        return 0

    data = load_manifest(library_dir)
    series_list = data.setdefault("videos", [])
    series = next((s for s in series_list if s.get("id") == series_id), None)
    if series is None:
        series = {
            "id": series_id,
            "title": args.series_title or args.series,
            "lang": args.lang,
            "color": args.color or "#E85D5D",
            "unlockMode": args.unlock_mode,
            "unlockPerDay": args.unlock_per_day,
            "episodes": [],
        }
        series_list.append(series)

    rel_mp4 = out_mp4.relative_to(library_dir).as_posix()
    rel_jpg = out_jpg.relative_to(library_dir).as_posix() if out_jpg.is_file() else None
    ep_id = f"{series_id}-{stem}"
    entry: dict[str, object] = {
        "id": ep_id,
        "title": title,
        "file": rel_mp4,
        "durationSec": duration,
    }
    if rel_jpg:
        entry["thumb"] = rel_jpg
        if not series.get("cover"):
            series["cover"] = rel_jpg
    series.setdefault("episodes", []).append(entry)
    write_json_atomic(library_dir / "library.json", data)
    print(f"Dodano odcinek {ep_id!r} ({duration}s) do serii {series['title']!r}")
    return 0


def cmd_import_audio(args: argparse.Namespace) -> int:
    library_dir: Path = args.library
    init_library_layout(library_dir)
    story_id = slugify(args.story)
    source: str = args.source
    is_url = source.startswith(("http://", "https://"))

    target_dir = library_dir / "audio" / story_id
    target_dir.mkdir(parents=True, exist_ok=True)
    out_cover = target_dir / "cover.jpg"

    if is_url:
        if not shutil.which("yt-dlp"):
            print("BŁĄD: brak yt-dlp w PATH", file=sys.stderr)
            return 1
        if not args.title:
            meta_raw = run_cmd(
                ["yt-dlp", "--no-playlist", "--dump-single-json", "--no-warnings", source]
            ).stdout
            meta = json.loads(meta_raw)
            title = str(meta.get("title") or "Nagranie").strip()
        else:
            title = args.title.strip()
        stem = next_numbered_stem(target_dir, slugify(title))
        out_m4a = target_dir / f"{stem}.m4a"
        with tempfile.TemporaryDirectory(prefix="kids-audio-") as tmpd:
            tmp_tpl = str(Path(tmpd) / "src.%(ext)s")
            run_cmd(
                [
                    "yt-dlp",
                    "--no-playlist",
                    "--no-warnings",
                    "-f",
                    "bestaudio[ext=m4a]/bestaudio/best",
                    "--write-thumbnail",
                    "--convert-thumbnails",
                    "jpg",
                    "-o",
                    tmp_tpl,
                    source,
                ],
                capture=False,
            )
            dl_files = [p for p in Path(tmpd).iterdir() if p.suffix.lower() not in (".jpg", ".jpeg", ".png", ".webp")]
            if not dl_files:
                print("BŁĄD: yt-dlp nie pobrał pliku audio", file=sys.stderr)
                return 1
            src_dl = dl_files[0]
            run_cmd(
                [
                    "ffmpeg",
                    "-nostdin",
                    "-y",
                    "-hide_banner",
                    "-loglevel",
                    "error",
                    "-i",
                    str(src_dl),
                    "-vn",
                    "-c:a",
                    "aac",
                    "-b:a",
                    "96k",
                    "-movflags",
                    "+faststart",
                    str(out_m4a),
                ],
                capture=False,
            )
            if not out_cover.exists():
                thumbs = [p for p in Path(tmpd).iterdir() if p.suffix.lower() in (".jpg", ".jpeg")]
                if thumbs:
                    shutil.copy2(thumbs[0], out_cover)
    else:
        src_path = Path(source).expanduser().resolve()
        if not src_path.is_file():
            print(f"BŁĄD: brak pliku {src_path}", file=sys.stderr)
            return 1
        title = args.title or src_path.stem.replace("_", " ").replace("-", " ").strip()
        stem = next_numbered_stem(target_dir, slugify(title))
        out_m4a = target_dir / f"{stem}.m4a"
        run_cmd(
            [
                "ffmpeg",
                "-nostdin",
                "-y",
                "-hide_banner",
                "-loglevel",
                "error",
                "-i",
                str(src_path),
                "-vn",
                "-c:a",
                "aac",
                "-b:a",
                "96k",
                "-movflags",
                "+faststart",
                str(out_m4a),
            ],
            capture=False,
        )

    duration = probe_duration_sec(out_m4a)

    data = load_manifest(library_dir)
    audio_list = data.setdefault("audio", [])
    story = next((s for s in audio_list if s.get("id") == story_id), None)
    if story is None:
        story = {
            "id": story_id,
            "title": args.story_title or args.story,
            "lang": args.lang,
            "color": args.color or "#4A8FE7",
            "tracks": [],
        }
        if args.group:
            story["group"] = args.group
        if args.unlock_date:
            story["unlockDate"] = args.unlock_date
        audio_list.append(story)
    if out_cover.is_file() and not story.get("cover"):
        story["cover"] = out_cover.relative_to(library_dir).as_posix()

    track_id = f"{story_id}-{stem}"
    story.setdefault("tracks", []).append(
        {
            "id": track_id,
            "title": title,
            "file": out_m4a.relative_to(library_dir).as_posix(),
            "durationSec": duration,
        }
    )
    write_json_atomic(library_dir / "library.json", data)
    print(f"Dodano nagranie {track_id!r} ({duration}s) do historii {story['title']!r}")
    return 0
