"""Check rendered PNG motion and visible dialogue against the episode timeline.

Examples:
  python animation/production/validate_animation.py --cuts 1..8
  python animation/production/validate_animation.py

The deliberate monochrome hold in cut 36 is exempt from motion detection.
Validation reads rendered frames only; it does not modify them or the blend.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import json
import math
import os
from pathlib import Path
import re
import sys
import time

import numpy as np
from PIL import Image


HERE = Path(__file__).resolve().parent
DEFAULT_OUTPUT = HERE.parent / "output"


def parse_cuts(value):
    cuts = set()
    for part in value.split(","):
        part = part.strip()
        if not part:
            continue
        match = re.fullmatch(r"(\d+)\s*(?:\.\.|-)\s*(\d+)", part)
        if match:
            lo, hi = map(int, match.groups())
            if lo > hi:
                raise ValueError("Cut range must be ascending")
            cuts.update(range(lo, hi + 1))
        else:
            cuts.add(int(part))
    return cuts


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def frame_path(directory, frame):
    return directory / f"{frame:06d}.png"


def load_image(path):
    with Image.open(path) as image:
        return np.asarray(image.convert("RGB"), dtype=np.uint8)


def scaled_crop(bounds, width, height):
    return tuple(round(v * (width if i % 2 == 0 else height)) for i, v in enumerate(bounds))


def difference(a, b, crop, threshold=3):
    x0, y0, x1, y1 = crop
    a = a[y0:y1, x0:x1].astype(np.int16)
    b = b[y0:y1, x0:x1].astype(np.int16)
    delta = np.abs(a - b)
    maximum = delta.max(axis=2)
    changed = int(np.count_nonzero(maximum > threshold))
    return {
        "changed_pixels": changed,
        "changed_fraction": round(changed / maximum.size, 8),
        "mean_absolute_rgb_difference": round(float(delta.mean()), 6),
        "maximum_difference": int(delta.max()),
        "identical": not bool(np.any(delta)),
    }


def check_cut(shot, timeline, output):
    cut = shot["shot"]
    scene = f"cut_{cut:03d}"
    directory = output / "render" / scene
    count = timeline["frames"]
    fps = timeline["fps"]
    result = {
        "shot": cut,
        "scene": scene,
        "expected_frames": count,
        "fps": fps,
        "status": "pending",
        "issues": [],
    }
    state_path = directory / "render_status.json"
    if not state_path.exists():
        result["issues"].append("No render status exists")
        return result
    try:
        state = read_json(state_path)
    except (OSError, ValueError) as exc:
        result["issues"].append("Render status cannot be read: " + type(exc).__name__)
        return result
    result["render_status"] = state.get("status")
    result["render_updated_at"] = state.get("updated_at")
    result["completed_frames"] = state.get("completed_frames", 0)
    if state.get("status") != "complete":
        result["issues"].append("The render is not complete")
        return result
    result["status"] = "fail"
    if state.get("completed_frames") != count:
        result["issues"].append("Render frame count does not match timeline")
    missing = [f for f in range(1, count + 1) if not frame_path(directory, f).is_file()]
    if missing:
        result["issues"].append("Missing PNG frames")
        result["missing_frames"] = missing
        return result
    indices = [1, max(2, round(count * .5)), count]
    entries = shot.get("entries", [])
    first_entry = entries[0] if entries else None
    subtitle_frame = None
    if first_entry:
        duration = first_entry.get("duration_seconds") or first_entry["estimated_duration_seconds"]
        subtitle_frame = min(count, max(1, round((first_entry["offset_seconds"] + duration/2) * fps) + 1))
        indices.append(subtitle_frame)
    try:
        frames = {f: load_image(frame_path(directory, f)) for f in set(indices)}
    except (OSError, ValueError) as exc:
        result["issues"].append("Cannot decode PNG frame: " + type(exc).__name__)
        return result
    first = frames[1]
    height, width = first.shape[:2]
    result["resolution"] = [width, height]
    result["sample_frames"] = sorted(frames)
    if any(image.shape != first.shape for image in frames.values()):
        result["issues"].append("Sample PNG dimensions are inconsistent")
        return result
    # This covers the stage but excludes subtitle pixels and the tiny corner labels.
    motion_crop = scaled_crop((.025, .06, .975, .835), width, height)
    motion_comparisons = []
    for f in indices[1:3]:
        metrics = difference(first, frames[f], motion_crop)
        motion_comparisons.append({"reference_frame": 1, "compared_frame": f, **metrics})
    moving = any(m["changed_pixels"] >= 25 for m in motion_comparisons)
    exempt = cut == 36
    result["motion"] = {
        "crop_xyxy": motion_crop,
        "comparisons": motion_comparisons,
        "verified": moving or exempt,
        "exception": "Intentional monochrome freeze" if exempt else None,
    }
    if not moving and not exempt:
        result["issues"].append("Stage is unchanged between first, middle and final frames")
    # The speaker name is above this crop. A name alone cannot pass dialogue QA.
    subtitle_crop = scaled_crop((.08, .885, .92, .983), width, height)
    subtitle_result = {"expected": bool(first_entry), "crop_xyxy": subtitle_crop}
    if first_entry:
        metrics = difference(first, frames[subtitle_frame], subtitle_crop)
        subtitle_result.update({
            "entry_id": first_entry["id"],
            "reference_frame": 1,
            "speech_midpoint_frame": subtitle_frame,
            "frame_path": str(frame_path(directory, subtitle_frame).resolve()),
            "verified": metrics["changed_pixels"] >= 30,
            "comparison": metrics,
        })
        if not subtitle_result["verified"]:
            result["issues"].append("No dialogue pixels detected at the first speech midpoint")
    else:
        subtitle_result["verified"] = None
    result["subtitle"] = subtitle_result
    if not result["issues"]:
        result["status"] = "pass"
    return result


def atomic_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_name(path.name + f".{os.getpid()}.tmp")
    temp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    for attempt in range(21):
        try:
            os.replace(temp, path)
            return
        except PermissionError:
            if attempt == 20:
                raise
            time.sleep(.05)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--cuts", default="1..51")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--manifest", type=Path, default=HERE / "voice_manifest.json")
    parser.add_argument("--timeline", type=Path, default=HERE / "timeline.json")
    parser.add_argument("--report", type=Path)
    args = parser.parse_args()
    selected = parse_cuts(args.cuts)
    manifest = read_json(args.manifest)
    timeline_data = read_json(args.timeline)
    timelines = {cut["shot"]: cut for cut in timeline_data["shots"]}
    available = {shot["shot"]: shot for shot in manifest["shots"]}
    if selected - available.keys():
        parser.error("Requested cuts are missing from the manifest")
    cuts = [check_cut(available[cut], timelines[cut], args.output) for cut in sorted(selected)]
    counts = {status: sum(cut["status"] == status for cut in cuts) for status in ("pass", "fail", "pending")}
    report = {
        "created_at_utc": datetime.now(timezone.utc).isoformat(),
        "manifest": str(args.manifest.resolve()),
        "timeline": str(args.timeline.resolve()),
        "render_directory": str((args.output / "render").resolve()),
        "selected_cuts": sorted(selected),
        "summary": counts,
        "method": "First/middle/final stage pixel comparison; first speech midpoint versus first frame dialogue pixel comparison",
        "thresholds": {"per_channel_change_gt": 3, "motion_minimum_pixels": 25, "subtitle_minimum_pixels": 30},
        "cuts": cuts,
    }
    destination = args.report or args.output / "qa" / "animation_validation.json"
    atomic_json(destination, report)
    print(json.dumps({"summary": counts, "report": str(destination), "failed_cuts": [c["shot"] for c in cuts if c["status"] == "fail"]}, ensure_ascii=False))
    for cut in cuts:
        if cut["status"] == "fail":
            print(cut["scene"] + ": " + "; ".join(cut["issues"]))
    return 1 if counts["fail"] or counts["pending"] else 0


if __name__ == "__main__":
    sys.exit(main())
