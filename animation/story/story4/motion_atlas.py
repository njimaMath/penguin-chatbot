"""Convert the three short motion inserts into frame-addressable six-frame sheets."""
import hashlib
import json
import subprocess

import imageio_ffmpeg


def prepare(source, build, ffmpeg):
    folder = build / "motion-sheets"
    folder.mkdir(exist_ok=True)
    routed = {}
    metadata = {}
    ranges_file = source / "motion" / "ranges.json"
    ranges = json.loads(ranges_file.read_text(encoding="utf-8-sig")) if ranges_file.exists() else {}
    for name in ("scroll", "garden", "flight"):
        clip = source / "motion" / f"{name}.mp4"
        if not clip.is_file():
            continue
        key = hashlib.sha256(clip.read_bytes()).hexdigest()[:12]
        stem = f"{name}-{key}"
        cached = folder / f"{stem}.json"
        if not cached.exists():
            reader = imageio_ffmpeg.read_frames(str(clip))
            try:
                duration = next(reader)["duration"]
            finally:
                reader.close()
            fps, width, height = 24, 1280, 720
            subprocess.run([ffmpeg, "-v", "error", "-y", "-i", str(clip), "-an",
                            "-vf", f"fps={fps},scale={width}:{height}:force_original_aspect_ratio=increase,"
                            f"crop={width}:{height},setsar=1,tile=3x2", "-q:v", "2",
                            str(folder / f"{stem}-%02d.jpg")], check=True)
            files = sorted(folder.glob(f"{stem}-*.jpg"))
            count = min(len(files) * 6, round(duration * fps))
            if not files or count < 24:
                raise ValueError(f"Missing animation frames for {name}")
            cached.write_text(json.dumps(dict(frames=count, fps=fps, width=width, height=height,
                                              files=[p.name for p in files])), encoding="utf-8")
        metadata[name] = json.loads(cached.read_text(encoding="utf-8"))
        if name in ranges:
            metadata[name]["range"] = ranges[name]
        for file in metadata[name]["files"]:
            routed["/motion/" + file] = folder / file
    index = folder / "index.json"
    index.write_text(json.dumps(metadata), encoding="utf-8")
    routed["/motion/index.json"] = index
    return routed
