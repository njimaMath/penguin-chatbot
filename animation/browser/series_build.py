"""Freeze episode four's published timing and AAC for the first-episode visual style."""

import filecmp
import hashlib
import shutil
import subprocess
from uuid import uuid4


def audio_packets(movie, ffmpeg):
    # Stream-copy into framehash so encoder delay, packet timing, codec headers
    # and the compressed AAC payload are covered without decoding to PCM.
    data = subprocess.check_output([
        ffmpeg, "-v", "error", "-xerror", "-copyts", "-i", str(movie), "-map", "0:a:0",
        "-c:a", "copy", "-f", "framehash", "-hash", "sha256", "-",
    ])
    rows = [row for row in data.splitlines() if not row.startswith(b"#software:")]
    count = sum(row.startswith(b"0,") for row in rows)
    if not count or b"#codec_id 0: aac" not in rows:
        raise ValueError(f"Expected a nonempty AAC track in {movie}")
    return {"packets": count, "packet_timing_and_payload_sha256":
            hashlib.sha256(b"\n".join(rows)).hexdigest()}


def require_same_audio(source, result, ffmpeg):
    expected = audio_packets(source, ffmpeg)
    if audio_packets(result, ffmpeg) != expected:
        raise ValueError(f"AAC payload or timing differs from {source.name} in {result.name}")
    return expected


def stage_series_inputs(build, output, ffmpeg):
    if build.resolve() == output.resolve():
        raise ValueError("The series build needs a separate staging directory")
    build.mkdir(parents=True, exist_ok=True)
    for source_name, dest_name in (("story4.timeline.json", "episode.json"),
                                   ("story4.soundtrack.wav", "soundtrack.wav"),
                                   ("story4.srt", "story4.srt")):
        source, dest = output / source_name, build / dest_name
        if dest.exists() and filecmp.cmp(source, dest, shallow=False):
            continue
        temporary = build / f"{uuid4().hex}-{dest.name}"
        try:
            shutil.copyfile(source, temporary)
            temporary.replace(dest)
        finally:
            temporary.unlink(missing_ok=True)
    source, reference = output / "story4.mp4", build / "reference-audio.m4a"
    if reference.is_file():
        require_same_audio(source, reference, ffmpeg)
        return
    temporary = build / f"{uuid4().hex}-{reference.name}"
    try:
        subprocess.run([ffmpeg, "-v", "error", "-xerror", "-copyts", "-i", str(source),
                        "-map", "0:a:0", "-c:a", "copy", str(temporary)], check=True)
        require_same_audio(source, temporary, ffmpeg)
        temporary.replace(reference)
    finally:
        temporary.unlink(missing_ok=True)
