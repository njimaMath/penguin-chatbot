"""Compare the released movie's stereo audio with the approved PCM mix and cue sheet."""

import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess

import numpy as np

from make_soundtrack import ffmpeg_executable


BASE = Path(__file__).resolve().parents[1]


def decode(path, rate, ffmpeg):
    # Reinsert any initial gap indicated by the audio timestamps. This makes a
    # late audio track visible even if the encoded speech itself is identical.
    filters = f"aresample={rate}:first_pts=0,ebur128=peak=true:framelog=verbose"
    result = subprocess.run(
        [ffmpeg, "-hide_banner", "-nostats", "-v", "info", "-xerror", "-copyts",
         "-i", str(path), "-map", "0:a:0", "-af", filters, "-c:a", "pcm_s16le",
         "-f", "s16le", "pipe:1"], capture_output=True,
    )
    log = result.stderr.decode("utf-8", errors="replace")
    if result.returncode:
        raise ValueError(f"Audio decode failed for {path.name}: {log[-1000:]}")
    source = re.search(r"Audio: [^\n]*?(\d+) Hz, ([^,\r\n]+)", log)
    if not source or int(source[1]) != rate or source[2].strip() != "stereo":
        raise ValueError(f"{path.name} does not contain the expected {rate} Hz stereo track")
    integrated = re.search(r"I:\s*([-\d.]+) LUFS", log)
    peak = re.search(r"Peak:\s*([-\d.]+) dBFS", log)
    if not integrated or not peak:
        raise ValueError(f"Could not measure audio levels for {path.name}")
    samples = np.frombuffer(result.stdout, dtype="<i2").reshape(-1, 2)
    return samples, {"sample_frames": len(samples), "integrated_lufs": float(integrated[1]),
                     "true_peak_dbtp": float(peak[1])}


def channel_energy(reference, encoded):
    # Accumulate in blocks to keep long episodes affordable. The signed side
    # signal rejects channel swaps and accidental mono exports.
    totals = np.zeros((3, 3))
    for start in range(0, len(reference), 65536):
        a = reference[start:start + 65536].astype(np.float64)
        b = encoded[start:start + 65536].astype(np.float64)
        a = np.column_stack((a, a[:, 0] - a[:, 1]))
        b = np.column_stack((b, b[:, 0] - b[:, 1]))
        totals[0] += np.sum(a * a, axis=0)
        totals[1] += np.sum(b * b, axis=0)
        totals[2] += np.sum(a * b, axis=0)
    energy_a, energy_b, cross = totals
    ratios = np.maximum(energy_b, 1e-12) / np.maximum(energy_a, 1e-12)
    correlations = cross / np.sqrt(np.maximum(energy_a * energy_b, 1e-12))
    names = ("left", "right", "side")
    return {name: {"correlation": round(float(correlations[i]), 6),
                   "level_difference_db": round(float(10 * np.log10(ratios[i])), 4)}
            for i, name in enumerate(names)}


def alignment(reference, encoded, start, end, rate):
    # Test the highest-energy 200 ms in each take. Correlate it over +/-40 ms,
    # then compare the *unshifted* full line on both channels separately.
    mono = reference[start:end].mean(axis=1)
    width = min(len(mono), round(rate * .2))
    offsets = np.arange(0, len(mono) - width + 1, max(1, width // 2))
    powers = np.array([np.mean(mono[i:i + width] ** 2) for i in offsets])
    offset = int(offsets[powers.argmax()])
    sample = mono[offset:offset + width]
    start += offset
    radius = round(.04 * rate)
    left = max(0, start - radius)
    search = encoded[left:start + width + radius].mean(axis=1)
    nfft = 1 << (len(search) + width - 2).bit_length()
    transform = np.fft.rfft(search, nfft) * np.fft.rfft(sample[::-1], nfft)
    dot = np.fft.irfft(transform, nfft)[width - 1:len(search)]
    squares = np.r_[0, np.cumsum(search ** 2)]
    norm = np.sqrt(np.maximum(squares[width:] - squares[:-width], 1))
    return left + int(np.argmax(dot / norm)) - start


def sha256(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def validate(movie, soundtrack, manifest, voices):
    errors = []
    if manifest["missing_dialogue"] or manifest["status"] != "complete":
        errors.append("The audio cue sheet is incomplete")
    ids = [line["id"] for line in manifest["dialogue"]]
    expected = {e["id"]: e for shot in voices["shots"] for e in shot["entries"]}
    if sorted(ids) != sorted(expected) or not ids or len(set(ids)) != len(ids):
        errors.append("Dialogue identities and count do not match the episode voice manifest")
    for line in manifest["dialogue"]:
        selected = expected.get(line["id"], {})
        if line.get("file") != selected.get("file") or (
                "source_sha256" in line and line["source_sha256"] != selected.get("sha256")):
            errors.append(f"The mix used a different voice take for {line['id']}")
    rate = manifest["sample_rate"]
    ffmpeg = ffmpeg_executable()
    reference, ref_levels = decode(soundtrack, rate, ffmpeg)
    encoded, movie_levels = decode(movie, rate, ffmpeg)
    if len(reference) != round(rate * manifest["duration_seconds"]):
        errors.append("WAV duration disagrees with the edit")
    # The AAC decoder can expose up to one extra packet at the tail.
    if not -1 <= len(encoded) - len(reference) <= 1024:
        errors.append("Encoded audio duration disagrees with the WAV")
    length = min(len(reference), len(encoded))
    stereo = channel_energy(reference[:length], encoded[:length])
    for name, values in stereo.items():
        threshold = .85 if name == "side" else .985
        tolerance = 1.5 if name == "side" else .6
        if values["correlation"] < threshold or abs(values["level_difference_db"]) > tolerance:
            errors.append(f"Whole-track {name} comparison failed")
    if abs(ref_levels["integrated_lufs"] - movie_levels["integrated_lufs"]) > .3:
        errors.append("Integrated loudness differs by more than 0.3 LU")
    if movie_levels["true_peak_dbtp"] > -.3:
        errors.append("The encoded true peak exceeds -0.3 dBTP")
    windows = []
    for entry in manifest["dialogue"]:
        start = round(entry["start_seconds"] * rate)
        end = start + round(entry["decoded_duration_seconds"] * rate)
        if not 0 <= start < end <= length:
            errors.append(f"Dialogue window is out of bounds: {entry['id']}")
            continue
        comparison = channel_energy(reference[start:end], encoded[start:end])
        lag = alignment(reference, encoded, start, end, rate)
        passed = abs(lag) <= round(.00015 * rate) and all(
            comparison[name]["correlation"] >= .985 and abs(comparison[name]["level_difference_db"]) <= .6
            for name in ("left", "right")
        )
        windows.append({"entry": entry["id"], "start_seconds": entry["start_seconds"],
                        "sample_frames": end - start, "alignment_shift_samples": lag,
                        "left": comparison["left"], "right": comparison["right"], "passed": passed})
        if not passed:
            errors.append(f"Audio changed or moved in {entry['id']}")
    return {"passed": not errors, "movie": str(movie), "movie_sha256": sha256(movie),
            "soundtrack": str(soundtrack), "soundtrack_sha256": sha256(soundtrack), "sample_rate": rate,
            "reference_audio": ref_levels, "encoded_audio": movie_levels, "stereo": stereo,
            "dialogue_count": len(windows), "dialogue_windows": windows, "errors": errors}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--movie", type=Path, default=BASE / "output/story1.mp4")
    parser.add_argument("--soundtrack", type=Path, default=BASE / "output/soundtrack.wav")
    parser.add_argument("--manifest", type=Path, default=BASE / "output/audio_manifest.json")
    parser.add_argument("--voices", type=Path, default=BASE / "production/voice_manifest.json")
    parser.add_argument("--report", type=Path, default=BASE / "output/qa/soundtrack_validation.json")
    args = parser.parse_args()
    try:
        report = validate(args.movie, args.soundtrack, json.loads(args.manifest.read_text(encoding="utf-8")),
                          json.loads(args.voices.read_text(encoding="utf-8")))
    except (OSError, ValueError, KeyError) as exc:
        report = {"passed": False, "errors": [str(exc)]}
    args.report.parent.mkdir(parents=True, exist_ok=True)
    args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({key: report[key] for key in ("passed", "dialogue_count", "encoded_audio", "errors")
                      if key in report}, indent=2))
    return 0 if report["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
