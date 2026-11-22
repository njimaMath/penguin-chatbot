"""Keep episode five's released audio, caption track and blackboard cuts in a new edit."""

import filecmp
import hashlib
import json
import re
import shutil
import subprocess
from pathlib import Path
from uuid import uuid4

from series_build import require_same_audio


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def stage_file(source, destination):
    if destination.is_file() and filecmp.cmp(source, destination, shallow=False):
        return
    temporary = destination.with_name(f".{uuid4().hex}-{destination.name}")
    try:
        shutil.copyfile(source, temporary)
        temporary.replace(destination)
    finally:
        temporary.unlink(missing_ok=True)


def stage_inputs(build, animation):
    original = animation / "output" / ".story5-remake-build"
    if build.resolve() in {original.resolve(), original.parent.resolve()}:
        raise ValueError("Use a separate build folder to preserve the released episode.")
    build.mkdir(exist_ok=True, parents=True)
    release = original / "story5.mp4"
    report = json.loads((original / "video_validation.json").read_text("utf-8"))
    if not report["passed"] or digest(release) != report["sha256"]:
        raise ValueError("The reference movie does not match its validated release.")
    for name in ("episode.json", "story5.srt", "soundtrack.wav"):
        stage_file(original / name, build / name)
    film = json.loads((animation / "story/story5/film.json").read_text("utf-8"))
    entries = (original / "cuts/locked-edit.txt").read_text("ascii").splitlines()
    if len(entries) != len(film["shots"]):
        raise ValueError("The released per-cut edit table has the wrong length.")
    boards = {}
    (build / "cuts").mkdir(exist_ok=True)
    for shot, entry in zip(film["shots"], entries, strict=True):
        if not shot.get("board"):
            continue
        number = shot["shot"]
        match = re.fullmatch(rf"file '({number:02d}-[0-9a-f]{{16}}\.mp4)'", entry)
        if not match:
            raise ValueError(f"Invalid released cut at {number}")
        source = original / "cuts" / match[1]
        dest = build / "cuts" / ("board-" + source.name)
        stage_file(source, dest)
        boards[number] = dest
        for template in ("sample-{n:02d}.png", "movement-{n:02d}.jpg"):
            name = template.format(n=number)
            stage_file(original / name, build / name)
    return release, boards


def packet_table(movie, stream, ffmpeg):
    result = subprocess.check_output([ffmpeg, "-v", "error", "-xerror", "-copyts",
                                     "-i", str(movie), "-map", "0:" + stream + ":0",
                                     "-c", "copy", "-f", "framehash", "-hash", "sha256", "-"])
    return [row for row in result.splitlines() if not row.startswith(b"#software:")]


def validate_locked_tracks(reference, result, timeline, boards, ffmpeg):
    audio = require_same_audio(reference, result, ffmpeg)
    before = packet_table(reference, "s", ffmpeg)
    after = packet_table(result, "s", ffmpeg)
    if before != after:
        raise ValueError("Encoded subtitle packets or their timing changed.")
    before = [p for p in packet_table(reference, "v", ffmpeg) if p.startswith(b"0,")]
    after = [p for p in packet_table(result, "v", ffmpeg) if p.startswith(b"0,")]
    if len(before) != len(after) or len(after) != timeline["total_frames"]:
        raise ValueError("The video packet count changed.")
    unchanged, changed = {}, {}
    for shot in timeline["shots"]:
        number, start, frames = (shot[k] for k in ("shot", "start_frame", "frames"))
        old, new = before[start:start+frames], after[start:start+frames]
        if number in boards:
            if old != new:
                raise ValueError(f"Encoded blackboard video packets changed at cut {number}")
            unchanged[str(number)] = len(old)
        else:
            if old == new:
                raise ValueError(f"Narrative cut {number} was not replaced.")
            changed[str(number)] = frames
    return {"reference_movie_sha256": digest(reference), "movie_sha256": digest(result),
            "unchanged_aac": audio, "unchanged_subtitle_packets": sum(
                line.startswith(b"0,") for line in packet_table(result, "s", ffmpeg)),
            "unchanged_blackboard_packets": unchanged, "new_narrative_frames": changed}
