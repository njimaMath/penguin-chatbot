"""Check the encoded episode, subtitle timings and every cast member's dialogue."""

import argparse
from contextlib import ExitStack
import hashlib
import json
from pathlib import Path
import re
import os
import runpy
import shutil
import subprocess
import sys
from uuid import uuid4

import imageio_ffmpeg
import numpy as np
from PIL import Image, ImageDraw
from series_build import require_same_audio
from series5_build import validate_locked_tracks


ANIMATION = Path(__file__).resolve().parents[1]
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()


def pcm(path):
    command = [FFMPEG, "-v", "error", "-xerror", "-copyts", "-i", str(path),
               "-map", "0:a:0", "-af", "aresample=8000:first_pts=0", "-ac", "1",
               "-ar", "8000", "-f", "f32le", "-"]
    return np.frombuffer(subprocess.check_output(command), dtype="<f4")


def millisecond(stamp):
    h, m, s, ms = map(int, re.split("[:,]", stamp))
    return ((h * 60 + m) * 60 + s) * 1000 + ms


def audio_levels(movie):
    result = subprocess.run([FFMPEG, "-hide_banner", "-nostats", "-i", str(movie),
                             "-map", "0:a:0", "-af", "ebur128=peak=true:framelog=verbose",
                             "-f", "null", "-"], check=True, capture_output=True)
    summary = result.stderr.decode("utf-8", "replace").rsplit("Summary:", 1)[-1]
    integrated = float(re.search(r"I:\s*([-\d.]+) LUFS", summary)[1])
    peak = float(re.search(r"Peak:\s*([-\d.]+) dBFS", summary)[1])
    if peak >= 0:
        raise ValueError(f"Encoded audio has a true peak of {peak} dBTP")
    return {"integrated_lufs": integrated, "true_peak_dbtp": peak}


def check_subtitles(build, shots, fps, story=1):
    cues = [(s["start_frame"] / fps + c["start"], s["start_frame"] / fps + c["end"], c)
            for s in shots for c in s["cues"]]
    blocks = (build / f"story{story}.srt").read_text(encoding="utf-8-sig").strip().split("\n\n")
    for idx, (block, (start, end, cue)) in enumerate(zip(blocks, cues, strict=True), 1):
        number, timing, body = block.split("\n", 2)
        a, b = map(millisecond, timing.split(" --> "))
        if (int(number) != idx or a >= b or abs(a - start * 1000) > 1.1
                or abs(b - end * 1000) > 1.1 or
                "".join(cue["text"].split()) not in "".join(body.split())):
            raise ValueError(f"Subtitle mismatch at cue {idx}")
    return len(blocks)


def gallery(movie, shots, fps, build):
    # Decode the distributed picture and choose the middle of a visible subtitle.
    frame_numbers = []
    for shot in shots:
        cue = next(iter(shot["cues"]), None)
        t = (cue["start"] + cue["end"]) / 2 if cue else shot["frames"] / fps / 2
        frame_numbers.append(shot["start_frame"] + int(t * fps))
    selection = "+".join(f"eq(n\\,{n})" for n in frame_numbers)
    w, h = 384, 216
    data = subprocess.check_output([FFMPEG, "-v", "error", "-i", str(movie), "-an",
                                    "-vf", f"select={selection},scale={w}:{h}:flags=bicubic+accurate_rnd+full_chroma_int",
                                    "-fps_mode", "vfr",
                                    "-pix_fmt", "rgb24", "-f", "rawvideo", "-"])
    stride = w * h * 3
    if len(data) != stride * len(shots):
        raise ValueError("Incomplete visual gallery")
    differences = []
    compare = (build / "sample-01.png").exists()
    for first in range(0, len(shots), 12):
        count = min(12, len(shots) - first)
        sheet = Image.new("RGB", (w * 3, (h + 20) * ((count + 2) // 3)), "#fffff7")
        label = ImageDraw.Draw(sheet)
        for i in range(count):
            n = first + i
            still = Image.frombytes("RGB", (w, h), data[n * stride:(n + 1) * stride])
            if compare:
                with Image.open(build / f"sample-{n + 1:02d}.png") as source:
                    expected = source.convert("RGB").resize((w, h), Image.Resampling.BICUBIC)
                delta = np.abs(np.asarray(expected, dtype="int16") - np.asarray(still))
                differences.append(float(delta.mean()))
                if differences[-1] > 4 or delta[3 * h // 4:].mean() > 5:
                    raise ValueError(f"Encoded picture differs from browser frame in shot {n + 1}")
            x, y = (i % 3) * w, (i // 3) * (h + 20)
            sheet.paste(still, (x, y))
            label.text((x + 8, y + h + 2), f"{n + 1:02d}", fill="#242424")
        sheet.save(build / f"contact-{first + 1:02d}.jpg", quality=90)
    return differences


def verify(build, story=1, series_style=False):
    series_style = series_style or (story == 5 and build.name == ".story5-series")
    if series_style and story not in (4, 5):
        raise ValueError("The series stage requires episode 4 or 5")
    episode = json.loads((build / "episode.json").read_text(encoding="utf-8"))
    shots, fps = episode["shots"], episode["fps"]
    movie = build / f"story{story}.mp4"
    locked_audio = None
    source_audio = build / "reference-audio.m4a"
    locked_tracks = None
    if series_style and story == 5:
        source_audio = ANIMATION / "output/.story5-remake-build/story5.mp4"
        film = json.loads((ANIMATION / "story/story5/film.json").read_text("utf-8"))
        blackboards = {shot["shot"] for shot in film["shots"] if shot.get("board")}
        locked_tracks = validate_locked_tracks(source_audio, movie, episode, blackboards, FFMPEG)
        locked_audio = locked_tracks["unchanged_aac"]
    elif series_style or (story == 4 and source_audio.is_file()):
        locked_audio = require_same_audio(source_audio, movie, FFMPEG)
    if story > 1:
        if story >= 4:
            from film_audio import read_film
            if story == 5 and episode.get("edition") == "pond-and-cloud":
                script = runpy.run_path(str(ANIMATION / "story/story5/cloud_edit.py"))["approved_shots"]()
            else:
                script = read_film(story)["shots"]
            fields = ("character", "text", "speech_text")
            expected = [(s["shot"], tuple(line),
                         f"{s['shot']:02d}_{i:02d}_{line[0]}" not in s.get("muted_lines", ()))
                        for s in script for i, line in enumerate(s["lines"], 1) if line[2]]
        else:
            source = ANIMATION / "story" / f"story{story}" / "dialogue.py"
            script = runpy.run_path(str(source))["episode"]()
            fields = ("id", "character", "speaker", "text", "speech_text")
            expected = [(s["shot"], tuple(e[k] for k in fields), bool(e["speech_text"]))
                        for s in script for e in s["entries"]]
        if [s["shot"] for s in shots] != [s["shot"] for s in script]:
            raise ValueError(f"Episode {story} does not match the storyboard order")
        actual = [(s["shot"], tuple(line[k] for k in fields), line["performance"] == "recorded")
                  for s in shots for line in s["lines"]]
        if episode.get("pending_audio") or actual != expected:
            raise ValueError(f"Episode {story} is missing a scripted line or recording")
        for shot in shots:
            cues = shot["cues"]
            if any(a["end"] > b["start"] for a, b in zip(cues, cues[1:])):
                raise ValueError(f"Overlapping subtitle cues in shot {shot['shot']}")
            for line in shot["lines"]:
                pages = [c for c in cues if line["start"] - 1e-6 <= c["start"] < line["end"]]
                original = re.sub(r'"([^"]*)"', r'「\1」', line["text"])
                shown = "".join(c["text"] for c in pages)
                if ("".join(shown.split()) != "".join(original.split()) or
                    any(c["speaker"] != line["speaker"] for c in pages)):
                    raise ValueError(f"Caption text or speaker mismatch at {line['id']}")
    report_path = build / "video_validation.json"
    subprocess.run([sys.executable, str(ANIMATION / "production" / "validate_movie.py"),
                    "--movie", str(movie), "--timeline", str(build / "episode.json"),
                    "--report", str(report_path)], check=True, stdout=subprocess.DEVNULL)
    report = json.loads(report_path.read_text(encoding="utf-8"))
    if any(shot["start_frame"] != sum(s["frames"] for s in shots[:i])
           for i, shot in enumerate(shots)) or report["decoded_frames"] != episode["total_frames"]:
        raise ValueError("Timeline discontinuity")
    report["subtitle_cues"] = check_subtitles(build, shots, fps, story)
    if story >= 4:
        embedded = subprocess.check_output([FFMPEG, "-v", "error", "-i", str(movie), "-map", "0:s:0",
                                            "-c:s", "srt", "-f", "srt", "-"]).decode("utf-8")
        sidecar = (build / f"story{story}.srt").read_text(encoding="utf-8")
        if embedded.strip().replace("\r\n", "\n") != sidecar.strip():
            raise ValueError("Embedded subtitle does not match the approved caption file")
    reference, encoded = pcm(build / "soundtrack.wav"), pcm(movie)
    if abs(len(reference) - len(encoded)) > 8000 / fps or abs(len(reference) / 8000 - episode["total_frames"] / fps) > .002:
        raise ValueError("Video and soundtrack lengths differ")
    similarities = []
    roles = set()
    for shot in shots:
        for line in shot["lines"]:
            if story > 1 and line["performance"] == "silence":
                continue
            start, end = (round((shot["start_frame"] / fps + line[k]) * 8000) for k in ("start", "end"))
            a, b = reference[start:end], encoded[start:end]
            if line.get("performance") == "caption_only" and np.max(np.abs(a)) < 1e-5:
                if np.sqrt(np.mean(b ** 2)) > .001:
                    raise ValueError(f"Unexpected audio at silent caption {line['id']}")
                continue
            correlation = float(np.corrcoef(a, b)[0, 1])
            if not np.isfinite(correlation) or correlation < .975:
                raise ValueError(f"Encoded dialogue differs from sound mix at {line['id']}: {correlation}")
            if line.get("performance") == "caption_only":
                continue
            roles.add(line["character"])
            similarities.append(correlation)
    expected_voices = 66 if story == 1 else sum(1 for row in expected if row[-1])
    cast = {"chick", "penguin", "rabbit", "bear", "frog", "blue_bird"}
    if story == 3:
        cast.add("frog_mom")
    if story >= 4:
        cast = {record[1][0] for record in expected if record[-1]}
    if len(similarities) != expected_voices or roles != cast:
        raise ValueError("Expected the entire script and cast")
    with movie.open("rb") as handle:
        checksum = hashlib.file_digest(handle, "sha256").hexdigest()
    report.update(movie=movie.name, shots=len(shots), lines=len(similarities), roles=sorted(roles),
                  minimum_dialogue_correlation=round(min(similarities), 6),
                  sha256=checksum)
    report["encoded_audio_levels"] = audio_levels(movie)
    if story == 6 and (build.name == ".story6-percolation" or any((build / "cuts").glob("release-*.mp4"))):
        from series6_build import check_tracks
        report["revised_introduction"] = check_tracks(movie, episode, FFMPEG)
    elif story == 6 and (build.name == ".story6-story1-style" or (build / "cuts/archive-08.mp4").is_file()):
        from series6_build import check_previous_tracks
        report["preserved_release_tracks"] = check_previous_tracks(movie, episode, FFMPEG)
    if locked_audio:
        report["unchanged_audio"] = {"reference": source_audio.name, **locked_audio}
    if locked_tracks:
        report["unchanged_blackboard_frames"] = locked_tracks["unchanged_blackboard_packets"]
        report["unchanged_subtitle_packets"] = locked_tracks["unchanged_subtitle_packets"]
    if story >= 4:
        report["audio_source"] = episode["audio_source"]
        report["full_manual_playbacks"] = {
            "picture_muted": "pending", "audio_only": "pending", "combined": "pending",
        }
    differences = gallery(movie, shots, fps, build)
    if differences:
        report["browser_frames_compared"] = len(differences)
        report["maximum_mean_rgb_difference_8bit"] = round(max(differences), 3)
    report_path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Verified {report['decoded_frames']} frames, {report['subtitle_cues']} cues, "
          f"{len(similarities)} lines. Minimum audio correlation {min(similarities):.5f}.")


def publish(build, story=1):
    output = ANIMATION / "output"
    files = {"episode.json": "episode.json", "story1.srt": "story1.srt",
             "soundtrack.wav": "soundtrack.wav", "video_validation.json": "story1.validation.json",
             "story1.mp4": "story1.mp4"}
    if story > 1:
        stem = f"story{story}"
        files = {"episode.json": f"{stem}.timeline.json", f"{stem}.srt": f"{stem}.srt",
                 "soundtrack.wav": f"{stem}.soundtrack.wav", "video_validation.json": f"{stem}.validation.json",
                 f"{stem}.mp4": f"{stem}.mp4"}
    # Prepare every file on the destination volume before switching the release.
    # Installing the MP4 last keeps the previous movie playable during copying.
    # On Windows, TemporaryDirectory creates an owner-only ACL. A same-volume
    # rename preserves that ACL on the movie. Use the output folder's ordinary
    # inherited permissions so the desktop user can open each published file.
    with ExitStack() as cleanup:
        work = output / f".story{story}-release-{uuid4().hex}"
        work.mkdir(mode=0o777)
        cleanup.callback(shutil.rmtree, work)
        replaced = []
        for source, name in files.items():
            shutil.copyfile(build / source, work / name)
            if (output / name).is_file():
                shutil.copyfile(output / name, work / (name + ".previous"))
        try:
            for name in files.values():
                os.replace(work / name, output / name)
                replaced.append(name)
        except OSError:
            for name in reversed(replaced):
                previous = work / (name + ".previous")
                if previous.exists():
                    os.replace(previous, output / name)
                else:
                    (output / name).unlink()
            raise


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--build", type=Path)
    parser.add_argument("--story", type=int, choices=range(1, 7), default=1)
    parser.add_argument("--series-style", action="store_true",
                        help="Check the series edit and unchanged released audio (default for episode 4 and 5)")
    parser.add_argument("--remake", action="store_true", help="Check episode 4's earlier remake")
    parser.add_argument("--publish", action="store_true", help="Install the checked release in output/")
    args = parser.parse_args()
    if args.series_style and args.story not in (4, 5):
        parser.error("--series-style requires --story 4 or 5")
    if args.remake and (args.story != 4 or args.series_style):
        parser.error("--remake requires --story 4 and cannot be combined with --series-style")
    build_name = {4: ".story4-remake", 5: ".story5-series", 6: ".story6-muted-signoff"}.get(
        args.story, f".story{args.story}-build")
    series = args.series_style or (args.story == 4 and not args.remake and
                                  (args.build is None or args.build.name == ".story4-series"))
    build = args.build or ANIMATION / "output" / (f".story{args.story}-series" if series else build_name)
    verify(build, args.story, series)
    if args.publish:
        publish(build, args.story)
