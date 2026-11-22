"""Stage episode six's revised introduction against the approved episode-six edit."""

import json
import re
import runpy
import subprocess
from fractions import Fraction
from pathlib import Path
from tempfile import TemporaryDirectory

from series5_build import digest, packet_table, stage_file


ANIMATION = Path(__file__).resolve().parents[1]
ARCHIVE = ANIMATION / "output/.story6-eleven-final"
REFERENCE = ARCHIVE / "story6.mp4"
REFERENCE_SHA = "cf786cb542c8dadd74cdce795c273f768067123581554d17031e878bc9f63f80"
BOARD_CUTS = {8, 10, 13, 14, 15, 16, 17, 19, 22, 23, 31, 43}
RELEASE = ANIMATION / "output/.story6-story1-style"
RELEASE_SHA = "ca218df901fffb64d6f9c90c2e9603e274267379d0132b647d095df214f00147"


def picture_timeline(shot):
    # A muted take still drives the same captions, mouth poses and shot timing.
    picture = {k: v for k, v in shot.items() if k not in ("start_frame", "muted_lines")}
    picture["lines"] = [{**line, "performance": "recorded"} if line["performance"] == "caption_only"
                        else line for line in shot["lines"]]
    return picture


def revised_shots(original, episode):
    # The introduction has new artwork. Other shots need a new picture only
    # when their local action, captions, audio envelope or timing changes.
    revised = {8}
    for old, new in zip(original["shots"], episode["shots"], strict=True):
        if old["shot"] != new["shot"]:
            raise ValueError("The revised episode must retain the released cut order.")
        if picture_timeline(old) != picture_timeline(new):
            revised.add(new["shot"])
    return revised


def stage_inputs(build):
    if build.resolve() == RELEASE.parent or any(
            build.resolve().is_relative_to(source) for source in (ARCHIVE, RELEASE)):
        raise ValueError("Stage the revised introduction separately from the released editions.")
    if digest(RELEASE / "story6.mp4") != RELEASE_SHA:
        raise ValueError("The reference episode-six master changed.")
    cut_dir = build / "cuts"
    cut_dir.mkdir(parents=True, exist_ok=True)
    dialogue = runpy.run_path(str(ANIMATION / "story/story6/eleven_dialogue.py"))
    with TemporaryDirectory(dir=build, prefix="mix-") as temporary:
        mix = Path(temporary)
        dialogue["eleven_build"](build=mix)
        for name in ("episode.json", "story6.srt", "soundtrack.wav"):
            stage_file(mix / name, build / name)
    original = json.loads((RELEASE / "episode.json").read_text("utf-8"))
    episode = json.loads((build / "episode.json").read_text("utf-8"))
    revised = revised_shots(original, episode)
    entries = (RELEASE / "cuts/playlist.txt").read_text("ascii").splitlines()
    reused = {}
    for shot, entry in zip(original["shots"], entries, strict=True):
        number = shot["shot"]
        match = re.fullmatch(rf"file '((?:{number:02d}-[0-9a-f]{{16}}|archive-{number:02d})\.mp4)'", entry)
        if not match:
            raise ValueError(f"Invalid source cut for shot {number}")
        if number not in revised:
            reused[number] = cut_dir / f"release-{number:02d}.mp4"
            stage_file(RELEASE / "cuts" / match[1], reused[number])
            name = f"sample-{number:02d}.png"
            stage_file(RELEASE / name, build / name)
    return reused


def check_previous_tracks(movie, episode, ffmpeg):
    if digest(REFERENCE) != REFERENCE_SHA:
        raise ValueError("The original episode-six master changed.")
    before = packet_table(REFERENCE, "v", ffmpeg)
    after = packet_table(movie, "v", ffmpeg)
    def picture_format_and_clock(table):
        return ([row for row in table if row.startswith(b"#")],
                sorted(int(row.split(b",", 3)[2]) for row in table if row.startswith(b"0,")))
    if picture_format_and_clock(before) != picture_format_and_clock(after):
        raise ValueError("Video codec headers or presentation timestamps changed.")
    old = [row for row in before if row.startswith(b"0,")]
    new = [row for row in after if row.startswith(b"0,")]
    unchanged, changed = {}, {}
    for shot in episode["shots"]:
        start, frames = shot["start_frame"], shot["frames"]
        same = old[start:start + frames] == new[start:start + frames]
        if shot["shot"] in BOARD_CUTS:
            if not same:
                raise ValueError(f"Blackboard changed at cut {shot['shot']}")
            unchanged[str(shot["shot"])] = frames
        else:
            if same:
                raise ValueError(f"Narrative cut {shot['shot']} still uses the archived pictures")
            changed[str(shot["shot"])] = frames
    limit = Fraction(episode["shots"][-1]["start_frame"], episode["fps"])
    def prior_packets(path, stream):
        table = packet_table(path, stream, ffmpeg)
        timebase = Fraction(next(row for row in table if row.startswith(b"#tb 0:")).split()[-1].decode())
        rows = [row for row in table if row.startswith(b"0,")]
        return [row for row in rows if sum(map(int, row.split(b",")[2:4])) * timebase <= limit]
    counts = {}
    for stream in ("a", "s"):
        prior = prior_packets(REFERENCE, stream)
        if not prior or prior != prior_packets(movie, stream):
            raise ValueError(f"{stream} packets differ before the closing cut")
        counts[stream] = len(prior)
    return {"movie_sha256": digest(movie), "reference_movie_sha256": digest(REFERENCE),
            "unchanged_blackboard_packets": unchanged, "new_narrative_frames": changed,
            "unchanged_packets_before_ending": counts}


def frame_hashes(movie, episode, ffmpeg):
    table = packet_table(movie, "v", ffmpeg)
    tick = Fraction(next(row for row in table if row.startswith(b"#tb 0:")).split()[-1].decode())
    packets = sorted((int(row.split(b",", 3)[2]), row.split(b",", 5)[5].strip())
                     for row in table if row.startswith(b"0,"))
    if len(packets) != episode["total_frames"] or any(
            stamp * tick * episode["fps"] != frame for frame, (stamp, _) in enumerate(packets)):
        raise ValueError("Video packet timestamps do not match the episode timeline.")
    return [checksum for _, checksum in packets]


def check_tracks(movie, episode, ffmpeg):
    original = json.loads((RELEASE / "episode.json").read_text("utf-8"))
    revised = revised_shots(original, episode)
    reference = RELEASE / "story6.mp4"
    if digest(reference) != RELEASE_SHA:
        raise ValueError("The reference episode-six master changed.")
    before = frame_hashes(reference, original, ffmpeg)
    after = frame_hashes(movie, episode, ffmpeg)
    reused = {}
    for old, new in zip(original["shots"], episode["shots"], strict=True):
        number = new["shot"]
        a, b = old["start_frame"], new["start_frame"]
        same = before[a:a + old["frames"]] == after[b:b + new["frames"]]
        if number in revised:
            if number == 8 and same:
                raise ValueError("The revised introduction still uses the previous picture.")
        elif same:
            reused[str(number)] = new["frames"]
        else:
            raise ValueError(f"Released picture changed at shot {number}.")
    return {"movie_sha256": digest(movie), "reference_movie_sha256": RELEASE_SHA,
            "unchanged_picture_packets": reused, "revised_shots": sorted(revised)}


def assemble(build, playlist, episode, ffmpeg):
    partial = build / "story6.partial.mp4"
    try:
        subprocess.run([
            ffmpeg, "-v", "error", "-xerror", "-y", "-f", "concat", "-safe", "1",
            "-i", str(playlist), "-i", str(build / "soundtrack.wav"), "-i", str(build / "story6.srt"),
            "-map", "0:v:0", "-map", "1:a:0", "-map", "2:s:0",
            "-c:v", "copy", "-c:a", "aac", "-b:a", "224k", "-c:s", "mov_text", "-metadata",
            "title=" + episode["title"], "-metadata:s:a:0", "language=jpn",
            "-metadata:s:s:0", "language=jpn", "-disposition:s:0", "0",
            "-movflags", "+faststart", str(partial),
        ], check=True)
        report = check_tracks(partial, episode, ffmpeg)
        partial.replace(build / "story6.mp4")
        (build / "stream-verification.json").write_text(json.dumps(report, indent=2), "utf-8")
        print(f"Staged episode six {report['movie_sha256']}", flush=True)
    finally:
        partial.unlink(missing_ok=True)
