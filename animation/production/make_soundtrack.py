"""Create original wood-key music, gentle effects and the episode's voice mix.

The timeline rounds each shot upward to a 12 fps frame boundary, matching render.
No speech is synthesized here. Dialogue comes only from the requested Poe bot.
"""

from __future__ import annotations

import argparse
from functools import lru_cache
import hashlib
import json
import math
from pathlib import Path
import re
import shutil
import subprocess
import sys
import wave

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_MANIFEST = ROOT / "animation/production/voice_manifest.json"
OUTPUT = ROOT / "animation/output"
RATE = 44100
FPS = 12
RNG = np.random.default_rng(20261117)


def timeline(manifest: dict, fps: int) -> tuple[list[dict], int]:
    shots = []
    first_frame = 0
    for original in manifest["shots"]:
        shot = dict(original)
        shot["frames"] = math.ceil(original["duration_seconds"] * fps - 1e-8)
        shot["start_frame"] = first_frame
        shot["start_seconds"] = first_frame / fps
        shot["duration_seconds"] = shot["frames"] / fps
        first_frame += shot["frames"]
        shots.append(shot)
    return shots, round(first_frame / fps * RATE)


def add(buffer: np.ndarray, signal: np.ndarray, seconds: float, gain: float = 1, pan: float = 0) -> None:
    start = round(seconds * RATE)
    if start >= len(buffer):
        return
    if start < 0:
        signal = signal[-start:]
        start = 0
    length = min(len(signal), len(buffer) - start)
    if length <= 0:
        return
    signal = signal[:length]
    if signal.ndim == 2:
        buffer[start:start + length] += signal * gain
    else:
        buffer[start:start + length, 0] += signal * (gain * math.sqrt((1 - pan) / 2))
        buffer[start:start + length, 1] += signal * (gain * math.sqrt((1 + pan) / 2))


def midi(number: int) -> float:
    return 440 * 2 ** ((number - 69) / 12)


@lru_cache(maxsize=96)
def wood(number: int, duration: float = .75) -> np.ndarray:
    time = np.arange(round(duration * RATE), dtype=np.float32) / RATE
    frequency = midi(number)
    attack = np.minimum(time / .004, 1)
    result = np.zeros(len(time), np.float32)
    for partial, volume, decay in ((1, 1, .24), (2.76, .26, .09), (5.4, .08, .045)):
        result += volume * np.sin(2 * np.pi * frequency * partial * time) * np.exp(-time / decay)
    return result * attack


@lru_cache(maxsize=64)
def bell(number: int, duration: float = 1.15) -> np.ndarray:
    time = np.arange(round(duration * RATE), dtype=np.float32) / RATE
    return (np.sin(2 * np.pi * midi(number) * time) + .23 * np.sin(4 * np.pi * midi(number) * time)) * np.exp(-time * 5) * np.minimum(time / .005, 1)


def noise(duration: float, smoothing: int = 1) -> np.ndarray:
    length = round(duration * RATE)
    values = RNG.normal(0, 1, length + smoothing).astype(np.float32)
    if smoothing > 1:
        sums = np.cumsum(values, dtype=np.float64)
        values = ((sums[smoothing:] - sums[:-smoothing]) / math.sqrt(smoothing)).astype(np.float32)
    else:
        values = values[:length]
    return values[:length]


def whoosh(duration: float = .6, descending: bool = False) -> np.ndarray:
    time = np.arange(round(duration * RATE), dtype=np.float32) / RATE
    envelope = np.sin(np.pi * time / duration) ** 2
    pitch = (1600 * time - 1050 * time * time / duration) if descending else (350 * time + 700 * time * time / duration)
    return envelope * (noise(duration, 8) * .5 + np.sin(2 * np.pi * pitch) * .08)


def impact() -> np.ndarray:
    time = np.arange(round(.2 * RATE), dtype=np.float32) / RATE
    return (noise(.2, 3) * .25 + np.sin(2 * np.pi * 180 * time)) * np.exp(-time * 40)


def slide() -> np.ndarray:
    time = np.arange(round(1.1 * RATE), dtype=np.float32) / RATE
    return noise(1.1, 4) * np.sin(np.pi * time / 1.1) * .6


@lru_cache(maxsize=96)
def pluck(number: int, duration: float = 1.35) -> np.ndarray:
    """A short nylon-string tone with a brighter attack and a soft fundamental."""
    t = np.arange(round(duration * RATE), dtype=np.float32) / RATE
    phase = 2 * np.pi * midi(number) * t
    body = np.sin(phase) * np.exp(-t / .44)
    body += .32 * np.sin(2 * phase) * np.exp(-t / .25)
    body += .18 * np.sin(3 * phase) * np.exp(-t / .13)
    return body * np.minimum(t / .009, 1) * np.minimum((duration - t) / .08, 1)


def make_music(shots: list[dict], samples: int) -> np.ndarray:
    music = np.zeros((samples, 2), dtype=np.float32)
    # The opening's three-note question returns over different harmonies. Leave
    # rests for the actors, a sustained beat before the dart, and silence on
    # impact. Each section starts on its own downbeat when the edit changes.
    major = ((60, 64, 67, 71), (57, 60, 64, 67), (53, 57, 60, 64), (55, 59, 62, 65))
    minor = (major[1], major[2], (50, 53, 57, 60), major[3])
    # first cut, last cut, tempo, harmony, melody timings (beats), level
    sections = (
        (1, 8, 84, major, (0, 1.5, 2.5), 1.10),
        (9, 23, 102, major, (0, .75, 2.5), .98),
        (24, 24, 66, minor, (0, 2), .60),
        (25, 32, 78, minor, (0, 2.5), .66),
        (33, 35, 66, minor, (1.5,), .54),
        (37, 40, 78, minor, (0, 2.5), .68),
        (41, 44, 96, major, (0, 1.5, 2.5), 1.02),
        (45, 47, 68, major, (0, 2.5), .78),
        (49, 50, 72, major, (0, 2.5), .68),
        (51, 51, 106, major, (0, .75, 2.5), 1.05),
    )
    for first, last, tempo, chords, rhythm, level in sections:
        section = [shot for shot in shots if first <= shot["shot"] <= last]
        if not section:
            continue
        start = round(section[0]["start_seconds"] * RATE)
        end = round((section[-1]["start_seconds"] + section[-1]["duration_seconds"]) * RATE)
        bus = music[start:end]
        duration = len(bus) / RATE
        beat = 60 / tempo
        for bar, downbeat in enumerate(np.arange(.08, duration, 4 * beat)):
            if first == 51 and downbeat > duration - 2.5:
                break
            chord = chords[bar % len(chords)]
            add(bus, pluck(chord[0] - 12, 1.8), downbeat, .085 * level, -.06)
            for offset, note in ((.5, chord[1]), (2, chord[2])):
                add(bus, pluck(note), downbeat + offset * beat, .047 * level, -.34)
            phrase = (2, 3, 1) if bar % 2 == 0 else (1, 0, 2)
            for offset, degree in zip(rhythm, phrase):
                if bar % 4 == 3 and offset > 1:
                    continue
                note = chord[degree] + 12
                add(bus, wood(note), downbeat + offset * beat, .070 * level, .20)
            if first in (1, 41, 45, 51) and bar % 4 == 0:
                add(bus, bell(chord[2] + 24), downbeat + 3 * beat, .024 * level, .38)
        if first == 51 and duration > 2.5:
            for offset, note in ((0, 72), (.3, 76), (.62, 79), (1.05, 84)):
                add(bus, bell(note), duration - 2.2 + offset, .082, .12)
            add(bus, pluck(48, 1.8), duration - 1.5, .12)
        fade_in = min(len(bus), round((.45 if first != 25 else 1.4) * RATE))
        fade_out = min(len(bus), round((duration * .85 if first == 24 else .35) * RATE))
        bus[:fade_in] *= np.linspace(0, 1, fade_in, dtype=np.float32)[:, None]
        bus[-fade_out:] *= np.linspace(1, 0, fade_out, dtype=np.float32)[:, None]
    return music


def make_effects(shots: list[dict], samples: int) -> tuple[np.ndarray, list[dict]]:
    effects = np.zeros((samples, 2), dtype=np.float32)
    log = []
    def event(shot: dict, offset: float, name: str, signal: np.ndarray, gain: float, pan: float = 0) -> None:
        add(effects, signal, shot["start_seconds"] + offset, gain, pan)
        log.append({"shot": shot["shot"], "offset_seconds": offset, "effect": name})

    for shot in shots:
        number, duration = shot["shot"], shot["duration_seconds"]
        if number <= 7 or 45 <= number <= 49:
            for offset in np.arange(0, duration, 2.4):
                length = min(2.4, duration - float(offset))
                time = np.arange(round(length * RATE), dtype=np.float32) / RATE
                swell = np.sin(np.pi * time / length) ** 2
                event(shot, float(offset), "shore wash", noise(length, 65) * swell, .025, -.46)
                event(shot, float(offset), "retreating water", noise(length, 22) * swell, .011, .53)
        if number in (3, 13, 47):
            event(shot, .15, "Ruri flight", whoosh(.65), .045, .25)
        if number == 2:
            event(shot, .15, "boat reaches sand", impact(), .065)
        if number == 4:
            for offset in (.12, .3, .46):
                event(shot, offset, "rolling die", impact(), .04, -.1)
            rain_time = min(1.75, duration - 1)
            rain = noise(rain_time, 2)
            envelope = np.sin(np.linspace(0, np.pi, len(rain))) ** .7
            event(shot, .7, "brief rain", rain * envelope, .035)
            event(shot, duration * .58, "rainbow", bell(88), .065, .2)
        if number in (6, 25):
            event(shot, .08, "Pii slides", slide(), .055, -.28)
            event(shot, 1.03, "gentle stop", wood(87, .13), .04)
        if number == 8:
            for offset in (.15, .38, .68, 1.03, 1.48):
                event(shot, offset, "title die", impact(), .045)
            event(shot, 1.85, "title chime", bell(79), .06)
        if number in (18, 19, 20, 28):
            for offset, note in ((.18, 76), (.8, 79), (1.4, 84)):
                event(shot, offset, "diagram accent", wood(note, .3), .025, .1)
        if number == 33:
            event(shot, .35, "anticipation", wood(55, .55), .045)
        if number == 35:
            flight = min(2.4, duration - .2)
            event(shot, duration - flight, "dart flight", whoosh(flight, True), .065, .20)
        if number == 36:
            event(shot, .02, "dart hits center", impact(), .12)
        if number == 37:
            event(shot, .02, "surprise accent", wood(91, .3), .04)
        if number == 39:
            for offset in np.arange(.4, min(duration - .2, 5), .45):
                event(shot, float(offset), "point appears", wood(84, .12), .014)
        if number == 41:
            for fraction, pan in ((.1, -.24), (.3, 0), (.5, .24)):
                event(shot, duration * fraction, "knife cuts pancake", whoosh(.16, True), .055, pan)
            event(shot, duration * .5 + .23, "six equal slices", bell(84), .045)
        if number == 43:
            event(shot, .1, "friendship chime", bell(79), .035)
        if number == 44:
            rustle = noise(.53, 5) * np.sin(np.linspace(0, np.pi, round(.53 * RATE))) ** 2
            event(shot, duration * .45, "leaf wrapper", rustle, .021, .30)
        if number == 50:
            event(shot, .12, "theorem card", wood(79), .045)
        if number == 51:
            for offset, note in ((.1, 60), (.3, 64), (.5, 67)):
                event(shot, offset, "preview jars", wood(note), .045)
    return effects, log


def ffmpeg_executable() -> str:
    installed = shutil.which("ffmpeg")
    if installed:
        return installed
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except ImportError:
        raise RuntimeError("音声デコード用のffmpegを利用できません。") from None


def decode_mp3(path: Path, ffmpeg: str, segment: tuple[float, float | None] | None = None) -> tuple[np.ndarray, float, float]:
    # Measure exactly the stereo samples that enter the mix. ebur128 passes
    # them through while measuring gated loudness and inter-sample peaks.
    meter = f"aformat=sample_rates={RATE}:channel_layouts=stereo,ebur128=peak=true:framelog=verbose"
    if segment:
        start, end = segment
        trim = f"atrim=start={start}" + (f":end={end}" if end is not None else "")
        meter = f"{trim},asetpts=PTS-STARTPTS,{meter}"
    result = subprocess.run([ffmpeg, "-hide_banner", "-nostats", "-v", "info", "-i", str(path),
                             "-af", meter, "-f", "f32le", "pipe:1"], capture_output=True)
    if result.returncode:
        raise RuntimeError(f"MP3デコード失敗: {path.name}")
    signal = np.frombuffer(result.stdout, dtype="<f4").reshape(-1, 2).copy()
    summary = result.stderr.decode("utf-8", errors="replace")
    integrated = re.search(r"I:\s*([-\d.]+) LUFS", summary)
    true_peak = re.search(r"Peak:\s*([-\d.]+) dBFS", summary)
    if not len(signal) or not integrated or not true_peak:
        raise RuntimeError(f"Could not measure dialogue in {path.name}")
    loudness = float(integrated[1])
    if loudness <= -69:
        # Integrated loudness needs a 400 ms block. A very short interjection
        # can still be matched by its active full-band stereo energy.
        power = np.sum(signal ** 2, axis=1)
        active = power[power > power.max() * .005]
        if not len(active):
            raise RuntimeError(f"Silent dialogue in {path.name}")
        loudness = -0.691 + 10 * math.log10(float(active.mean()))
    return signal, loudness, float(true_peak[1])


def mouth_curve(signal: np.ndarray, fps: int) -> list[float]:
    """Measure the energy in each video frame, relative to that speaker's take."""
    count = math.ceil(len(signal) * fps / RATE)
    starts = np.arange(count, dtype=np.int64) * RATE // fps
    lengths = np.diff(np.append(starts, len(signal)))
    power = np.mean(signal ** 2, axis=1)
    rms = np.sqrt(np.add.reduceat(power, starts) / lengths)
    reference = max(float(np.percentile(rms, 85)), float(rms.max()) * .15, .0001)
    floor = reference * .06
    opening = np.clip((rms - floor) / (reference - floor), 0, 1) ** .72
    return [round(float(value), 3) for value in opening]


def make_voiceover(shots: list[dict], samples: int, fps: int) -> tuple[np.ndarray, list[dict], int, dict]:
    voiceover = np.zeros((samples, 2), np.float32)
    present = []
    curves = {}
    missing = 0
    ffmpeg = None
    for shot in shots:
        for entry in shot["entries"]:
            path = ROOT / entry["file"]
            if not path.is_file() or entry.get("status") != "generated":
                missing += 1
                continue
            if ffmpeg is None:
                ffmpeg = ffmpeg_executable()
            source_sha256 = hashlib.sha256(path.read_bytes()).hexdigest()
            if entry.get("sha256") and source_sha256 != entry["sha256"]:
                raise RuntimeError(f"採用テイクと音声ファイルが一致しません: {entry['id']}")
            signal, loudness, peak = decode_mp3(path, ffmpeg)
            curves[entry["id"]] = mouth_curve(signal, fps)
            target = -18.0
            if "小声" in entry["direction"] or "ぼそっと" in entry["direction"]:
                target -= 3.2
            if entry["parallel_group"]:
                target -= 5.2
                pan = {"frog": -.32, "rabbit": 0, "bear": .32}.get(entry["character"], 0)
                signal *= np.sqrt([1 - pan, 1 + pan])
                peak += 10 * math.log10(1 + abs(pan))
            gain_db = min(target - loudness, -1.8 - peak)
            gain = 10 ** (gain_db / 20)
            fade = min(round(.005 * RATE), len(signal) // 2)
            signal[:fade] *= np.linspace(0, 1, fade, dtype=np.float32)[:, None]
            signal[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)[:, None]
            start = shot["start_seconds"] + entry["offset_seconds"]
            if entry["offset_seconds"] + len(signal) / RATE > shot["duration_seconds"] + .03:
                raise RuntimeError(f"カット{shot['shot']}に音声が収まりません。音声manifestを再生成してください。")
            add(voiceover, signal, start, gain)
            present.append({"id": entry["id"], "file": entry["file"], "source_sha256": source_sha256, "start_seconds": start,
                            "decoded_duration_seconds": round(len(signal) / RATE, 4), "gain": round(gain, 4),
                            "source_lufs": loudness, "target_lufs": target, "mixed_lufs": round(loudness + gain_db, 2)})
    return voiceover, present, missing, curves


def duck_background(music: np.ndarray, effects: np.ndarray, speech: np.ndarray) -> None:
    """Ride the score and effects around actual utterances, with a short release."""
    hop = RATE // 50
    starts = np.arange(0, len(speech), hop)
    power = np.mean(speech ** 2, axis=1)
    rms = np.sqrt(np.add.reduceat(power, starts) / np.diff(np.append(starts, len(speech))))
    db = 20 * np.log10(np.maximum(rms, 1e-6))
    activity = np.clip((db + 40) / 17, 0, 1)
    # Anticipate consonants by 40 ms without making the music rise between syllables.
    padded = np.pad(activity, (0, 2))
    activity = np.maximum.reduce([padded[i:i+len(starts)] for i in range(3)])
    ride = np.zeros(len(starts) + 1, np.float32)
    for i, level in enumerate(activity):
        follow = .65 if level > ride[i] else .065
        ride[i+1] = ride[i] + follow * (level - ride[i])
    phase = np.arange(hop, dtype=np.float32) / hop
    for block in range(0, len(starts), 200):
        end = min(block + 200, len(starts))
        envelope = ride[block:end, None] + np.diff(ride[block:end+1])[:, None] * phase
        sample_slice = slice(block * hop, min(end * hop, len(speech)))
        envelope = envelope.ravel()[:len(music[sample_slice]), None]
        music[sample_slice] *= 10 ** (-6.8 / 20 * envelope)
        effects[sample_slice] *= 10 ** (-2.6 / 20 * envelope)


def write_wav(path: Path, signal: np.ndarray) -> dict:
    peak = float(np.max(np.abs(signal)))
    output_gain = min(1, .85 / max(peak, .001))
    pcm = (np.clip(signal * output_gain, -1, 1) * 32767).astype("<i2")
    temp = path.with_suffix(".tmp.wav")
    with wave.open(str(temp), "wb") as output:
        output.setnchannels(2)
        output.setsampwidth(2)
        output.setframerate(RATE)
        output.writeframes(pcm.tobytes())
    temp.replace(path)
    label = path.relative_to(ROOT) if path.is_relative_to(ROOT) else path
    return {"file": label.as_posix(), "peak_before_output_gain": round(peak, 5),
            "output_gain": round(output_gain, 5), "duration_seconds": len(signal) / RATE}


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    parser = argparse.ArgumentParser(description="第1話のオリジナルBGM・SE・Poe音声をミックス")
    parser.add_argument("--manifest", type=Path, default=DEFAULT_MANIFEST)
    parser.add_argument("--fps", type=int, default=FPS)
    args = parser.parse_args()
    if not 1 <= args.fps <= RATE:
        parser.error("--fps must be between 1 and the audio sample rate")
    manifest = json.loads(args.manifest.read_text(encoding="utf-8"))
    shots, samples = timeline(manifest, args.fps)
    OUTPUT.mkdir(parents=True, exist_ok=True)
    print(f"Original soundtrack: {samples / RATE:.3f}s / {args.fps}fps / {RATE}Hz", flush=True)
    music = make_music(shots, samples)
    effects, events = make_effects(shots, samples)
    voiceover, present, missing, curves = make_voiceover(shots, samples, args.fps)
    duck_background(music, effects, voiceover)
    instrumental = music
    instrumental += effects
    del effects
    files = {"instrumental": write_wav(OUTPUT / "instrumental.wav", instrumental)}
    if present:
        files["voiceover"] = write_wav(OUTPUT / "voiceover.wav", voiceover)
    if not missing:
        files["soundtrack"] = write_wav(OUTPUT / "soundtrack.wav", instrumental + voiceover)
    status = "complete" if not missing else ("partial_voice" if present else "instrumental_only")
    report = {
        "status": status, "fps": args.fps, "sample_rate": RATE, "duration_seconds": samples / RATE,
        "total_frames": sum(shot["frames"] for shot in shots), "present_dialogue": len(present), "missing_dialogue": missing,
        "music": "Original section-specific wood-key, nylon pluck and bell score, with a recurring three-note theme.",
        "mix": "Gated dialogue loudness matching with true-peak headroom; speech-driven music and effects gain.",
        "files": files, "shots": [{key: shot[key] for key in ("shot", "start_frame", "frames", "start_seconds", "duration_seconds")} for shot in shots],
        "dialogue": present, "effects": events,
    }
    lip_path = OUTPUT / "lip_sync.json"
    lip_temp = lip_path.with_suffix(".tmp.json")
    lip_temp.write_text(json.dumps({"fps": args.fps, "entries": curves}, separators=(",", ":")), encoding="utf-8")
    lip_temp.replace(lip_path)
    (OUTPUT / "audio_manifest.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{status}: voice {len(present)}/{len(present) + missing}; written " + ", ".join(files), flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
