"""Build episode one's Japanese dialogue edit, captions, mouth curves and stereo mix."""

import argparse
import hashlib
import json
import math
from pathlib import Path
import re
import sys

import numpy as np

from retakes import ANIMATION, FOLLOW_UPS, LEAD_INS, PICKUPS, pickup_path

sys.path.insert(0, str(ANIMATION / "production"))
import make_soundtrack as score
from captions import wrap

RATE = score.RATE
STAGING = ANIMATION / "output/.story1-build"
ORIGINALS = ANIMATION / "voice/story1_approved"
V4_VOICES = ANIMATION / "voice/story1_v4"
POE_V3_VOICES = ANIMATION / "voice/story1_poe_v3"
POE_RURI_V3_VOICES = ANIMATION / "voice/story1_poe_v3_ruri"
V4_MODEL = "eleven_v4"
V3_MODEL = "eleven_v3"
TURBO_MODEL = "eleven_turbo_v2_5"
V4_CAST = {
    "chick": "Jessica",
    "penguin": "Sarah",
    "rabbit": "River",
    "frog": "Bill",
    "bear": "George",
    "blue_bird": "Hina – cute and friendly",
}
POE_V3_ROLES = {"chick", "rabbit", "frog", "bear"}
RESTORED_TURBO_ROLES = {"rabbit", "frog"}

# Time an entrance against its visual event, and leave listening space for
# uncertainty, reassurance, or a joke. Values are seconds from picture cut.
ENTRANCE = {2: .75, 3: .55, 4: 2.28, 6: 1.08, 9: .52, 15: .35, 17: .43,
            18: .5, 19: .44, 20: .38, 22: .18, 24: .62, 25: .99, 28: .55,
            30: .75, 34: .42, 37: .11, 40: .55, 41: .72, 45: .55, 46: .42,
            47: .25, 49: .47, 50: .92, 51: .48}
REPLY = {9: .18, 12: .39, 13: .21, 14: .31, 16: .13, 17: .30, 22: .12,
         26: .22, 31: .28, 32: .12, 34: .36, 41: .40, 42: .30, 46: .55,
         49: .59, 51: .31}
TARGET = {3: -17.2, 12: -17.6, 22: -17.9, 24: -21, 25: -19.2, 30: -20,
          37: -16.9, 40: -19.2, 42: -20, 45: -19.3, 46: -20, 49: -20.4,
          50: -18.5, 51: -17.5}


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def detect_edges(signal, *, with_offset=False):
    """Remove delivery-service padding while retaining breath and final consonants."""
    hop = RATE // 100
    starts = np.arange(0, len(signal), hop)
    lengths = np.diff(np.append(starts, len(signal)))
    rms = np.sqrt(np.add.reduceat(np.mean(signal ** 2, axis=1), starts) / lengths)
    threshold = max(.00022, float(np.percentile(rms, 85)) * .009)
    active = np.flatnonzero(rms > threshold)
    if not len(active):
        raise ValueError("The recording is silent.")
    a = max(0, int(starts[active[0]]) - round(.095 * RATE))
    b = min(len(signal), int(starts[active[-1]]) + hop + round(.135 * RATE))
    trimmed = signal[a:b].copy()
    return (trimmed, a) if with_offset else trimmed


def v4_recordings(shots):
    manifest = read_json(V4_VOICES / "manifest.json")
    if manifest["model"] != V4_MODEL:
        raise ValueError(f"Expected {V4_MODEL} in the recording manifest.")
    selections = manifest["entries"]
    entries = {entry["id"]: entry for shot in shots for entry in shot["entries"]}
    missing = sorted(entries.keys() - selections.keys())
    extra = sorted(selections.keys() - entries.keys())
    if missing or extra:
        raise ValueError(f"V4 recording IDs differ. Missing: {missing}. Unexpected: {extra}.")
    for identifier, entry in entries.items():
        take = selections[identifier]
        if take["reading"] != entry["speech_text"]:
            raise ValueError(f"V4 recording reading differs for {identifier}")
        if take["voice"] != V4_CAST[entry["character"]]:
            raise ValueError(f"Unexpected V4 voice for {identifier}: {take['voice']}")
        if not re.fullmatch(r"[a-f0-9]{64}", take["sha256"]):
            raise ValueError(f"Invalid V4 recording checksum for {identifier}")
    return selections


def poe_v3_recordings(shots, *, directory=None, roles=POE_V3_ROLES):
    directory = POE_V3_VOICES if directory is None else directory
    manifest = read_json(directory / "manifest.json")
    if manifest["model"] != V3_MODEL or manifest["provider"] != "Poe":
        raise ValueError("Expected the Poe Eleven v3 model.")
    voices = manifest["voices"]
    if voices.keys() != roles or any(not isinstance(voice, str) or not voice.strip()
                                    for voice in voices.values()):
        raise ValueError("Name the selected Poe voice for each role in the recording set.")
    selections = manifest["entries"]
    entries = {entry["id"]: entry for shot in shots for entry in shot["entries"]
               if entry["character"] in roles}
    missing = sorted(entries.keys() - selections.keys())
    extra = sorted(selections.keys() - entries.keys())
    if missing or extra:
        raise ValueError(f"Poe v3 recording IDs differ. Missing: {missing}. Unexpected: {extra}.")
    for identifier, entry in entries.items():
        take = selections[identifier]
        if take["reading"] != entry["speech_text"]:
            raise ValueError(f"Poe v3 recording reading differs for {identifier}")
        if take["file"] not in (f"{identifier}.mp3", f"{identifier}.wav"):
            raise ValueError(f"Unexpected Poe v3 recording name for {identifier}")
        if not re.fullmatch(r"[a-f0-9]{64}", take["sha256"]):
            raise ValueError(f"Invalid Poe v3 recording checksum for {identifier}")
    return {identifier: {**take, "voice": voices[entries[identifier]["character"]],
                         "directory": directory}
            for identifier, take in selections.items()}


def read_take(entry, fps, ffmpeg, *, v4=None, poe_v3=None):
    identifier = entry["id"]
    if poe_v3 is not None:
        path = poe_v3.get("directory", POE_V3_VOICES) / poe_v3["file"]
        expected = poe_v3["sha256"]
        kind = "poe-v3"
    elif v4 is not None:
        path = V4_VOICES / f"{identifier}.wav"
        expected = v4["sha256"]
        kind = "v4"
    elif identifier in PICKUPS:
        path = pickup_path(entry)
        expected = read_json(ANIMATION / "voice/story1_pickups/checksums.json")[identifier]
        kind = "pickup"
    else:
        path = (ANIMATION.parent / entry["recording_source"] if "recording_model" in entry
                else ORIGINALS / f"{identifier}.mp3")
        expected = entry["sha256"]
        kind = "approved"
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    if digest != expected:
        raise ValueError(f"Recording checksum mismatch for {identifier}")
    segment = None
    if kind == "pickup" and (identifier in LEAD_INS or identifier in FOLLOW_UPS):
        edit = read_json(ANIMATION / "voice/story1_pickups/context_edits.json")[identifier]
        if edit["source_sha256"] != digest:
            raise ValueError(f"Set the isolation boundaries for the new {identifier} recording.")
        segment = (edit["start"], edit["end"])
    signal, loudness, peak = score.decode_mp3(path, ffmpeg, segment)
    signal = detect_edges(signal)
    reference_duration = entry["duration_seconds"]
    if poe_v3 is not None:
        # Allow for a new cast's phrasing using the script estimate as well as the old take.
        reference_duration = max(reference_duration, entry["estimated_duration_seconds"])
    if len(signal) / RATE < .18 or len(signal) / RATE > reference_duration * 2.1 + .8:
        raise ValueError(f"Unexpected spoken duration for {identifier}: {len(signal)/RATE:.2f}s")
    target = TARGET.get(entry["shot"], -18.6)
    if "小声" in entry["direction"] or "ぼそっと" in entry["direction"]:
        target = min(target, -22.0)
    pan = 0
    if entry["parallel_group"]:
        target = -23.2
        pan = {"frog": -.36, "rabbit": 0, "bear": .36}[entry["character"]]
    gain_db = min(target - loudness, -1.8 - peak - 10 * math.log10(1 + abs(pan)))
    signal *= (10 ** (gain_db / 20) * np.sqrt([1 - pan, 1 + pan])).astype(np.float32)
    fade = min(round(.004 * RATE), len(signal) // 2)
    signal[:fade] *= np.linspace(0, 1, fade, dtype=np.float32)[:, None]
    signal[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)[:, None]
    line = {k: entry[k] for k in ("id", "character", "speaker", "voice", "text")}
    line.update(recording=kind, source=path.relative_to(ANIMATION).as_posix(),
                sha256=digest, target_lufs=target, gain_db=round(gain_db, 2),
                mouth=score.mouth_curve(signal, fps))
    if poe_v3 is not None:
        line.update(voice=poe_v3["voice"], model=V3_MODEL, provider="Poe")
    elif v4 is not None:
        line.update(voice=v4["voice"], model=V4_MODEL)
    elif kind == "approved" and "recording_model" in entry:
        line["model"] = entry["recording_model"]
    return line, signal


def caption_pages(text):
    """Keep complete clauses together within a two-line subtitle."""
    display = re.sub(r'"([^"]*)"', r'「\1」', text)
    clauses = re.findall(r"[^。！？、]+[。！？、]*", display.strip()) or [display]
    pages, page = [], ""
    for clause in clauses:
        if len(page + clause) > 32:
            if page:
                pages.append(page.strip())
            pieces = wrap(clause.strip(), 32)
            pages.extend(pieces[:-1])
            page = pieces[-1]
        else:
            page += clause
    if page:
        pages.append(page.strip())
    return pages


def dialogue_cues(line, fps, end=None, speaker=None, *, columns=18, pages=None):
    if pages is None:
        pages = caption_pages(line["text"])
    else:
        original = re.sub(r'"([^"]*)"', r'「\1」', line["text"])
        if not pages or "".join("".join(pages).split()) != "".join(original.split()):
            raise ValueError(f"Caption wording differs from {line['id']}")
        columns = None  # Keep the line breaks chosen for these pages.
    lo = round(line["start"] * fps)
    hi = max(lo + len(pages), math.ceil((end or line["end"]) * fps - 1e-8))
    weights = np.array([len(p.replace("\n", "")) for p in pages])
    fractions = np.cumsum(weights)[:-1] / weights.sum()
    mouth = line["mouth"]
    boundaries = [lo]
    for index, fraction in enumerate(fractions):
        ideal = lo + fraction * (hi - lo)
        left = max(boundaries[-1] + 1, round(ideal - .30 * fps))
        right = min(hi - (len(pages) - 1 - index), round(ideal + .30 * fps))
        # Snap a page change to a local pause close to its expected time.
        def cost(frame):
            rel = max(0, min(len(mouth) - 1, frame - lo))
            return mouth[rel] + abs(frame - ideal) / fps * .72
        boundaries.append(min(range(left, right + 1), key=cost))
    boundaries.append(hi)
    return [{"start": a / fps, "end": b / fps, "speaker": speaker or line["speaker"],
             "character": line["character"], "text": page if columns is None else "\n".join(wrap(page, columns))}
            for a, b, page in zip(boundaries, boundaries[1:], pages)]


def stamp(seconds):
    s, ms = divmod(round(seconds * 1000), 1000)
    m, s = divmod(s, 60)
    h, m = divmod(m, 60)
    return f"{h:02}:{m:02}:{s:02},{ms:03}"


def stage_audio(staging, fps, voice_set="auto"):
    manifest = read_json(ANIMATION / "production/voice_manifest.json")
    for key in ("source", "readings_source"):
        expected = manifest["source_sha256" if key == "source" else "readings_sha256"]
        if hashlib.sha256((ANIMATION.parent / manifest[key]).read_bytes()).hexdigest() != expected:
            raise ValueError(f"Update the voice manifest to match {manifest[key]}")
    if voice_set == "auto":
        if (POE_RURI_V3_VOICES / "manifest.json").is_file():
            voice_set = "poe-mixed"
        elif (POE_V3_VOICES / "manifest.json").is_file():
            voice_set = "poe-v3"
        elif (V4_VOICES / "manifest.json").is_file():
            voice_set = "v4"
    restore_turbo = voice_set == "poe-mixed"
    use_v4 = voice_set in ("v4", "poe-v3", "poe-mixed")
    selections = v4_recordings(manifest["shots"]) if use_v4 else {}
    poe_selections = poe_v3_recordings(manifest["shots"]) if voice_set in ("poe-v3", "poe-mixed") else {}
    if restore_turbo:
        poe_selections.update(poe_v3_recordings(manifest["shots"], directory=POE_RURI_V3_VOICES,
                                                roles={"blue_bird"}))
    staging.mkdir(parents=True, exist_ok=True)
    ffmpeg = score.ffmpeg_executable()
    edits, clips, subtitles = [], [], []
    total_frames = 0
    for shot in manifest["shots"]:
        n = shot["shot"]
        lines, cues = [], []
        offset = round(ENTRANCE.get(n, .3) * fps) / fps
        chorus = bool(shot["entries"] and shot["entries"][0]["parallel_group"])
        for i, entry in enumerate(shot["entries"]):
            if restore_turbo and entry["character"] in RESTORED_TURBO_ROLES:
                line, signal = read_take(entry, fps, ffmpeg)
                line.update(model=TURBO_MODEL, provider="Poe")
            else:
                line, signal = read_take(entry, fps, ffmpeg, v4=selections.get(entry["id"]),
                                         poe_v3=poe_selections.get(entry["id"]))
            start = offset + (i / fps if chorus else 0)
            end = start + len(signal) / RATE
            line.update(start=start, end=end)
            clips.append((total_frames / fps + start, signal))
            lines.append(line)
            if not chorus:
                cues.extend(dialogue_cues(line, fps))
                offset = math.ceil((end + REPLY.get(n, .25)) * fps - 1e-8) / fps
        if chorus:
            cues.extend(dialogue_cues(lines[0], fps, max(line["end"] for line in lines),
                                      speaker="ケロ・ミミ・ゴロー"))
        tail = .68 if n in (24, 30, 39, 46, 49) else .42
        duration = max(shot["source_duration_seconds"], max((l["end"] for l in lines), default=0) + tail)
        frames = math.ceil(duration * fps - 1e-8)
        start = total_frames / fps
        for cue in cues:
            timing = f'{stamp(start + cue["start"])} --> {stamp(start + cue["end"])}'
            subtitles.append(f'{len(subtitles)+1}\n{timing}\n{cue["speaker"]}：{cue["text"]}')
        edits.append(dict(shot=n, start_frame=total_frames, frames=frames, start=start,
                          duration=frames/fps, lines=lines, cues=cues))
        total_frames += frames
    episode = dict(fps=fps, total_frames=total_frames, duration=total_frames/fps, shots=edits)
    if restore_turbo:
        episode["voice_models"] = {line["character"]: line["model"]
                                   for shot in edits for line in shot["lines"]}
    elif poe_selections:
        episode["voice_models"] = {role: V3_MODEL if role in POE_V3_ROLES else V4_MODEL
                                   for role in V4_CAST}
    elif use_v4:
        episode["voice_model"] = V4_MODEL
    staged_json = staging / "episode.tmp.json"
    staged_json.write_text(json.dumps(episode, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    staged_json.replace(staging / "episode.json")
    (staging / "story1.srt").write_text("\n\n".join(subtitles) + "\n", encoding="utf-8-sig")
    print(f"{len(clips)} performances / {total_frames} frames / {len(subtitles)} captions", flush=True)
    struct = [{"shot": s["shot"], "start_seconds": s["start"], "duration_seconds": s["duration"]} for s in edits]
    samples = round(total_frames / fps * RATE)
    voiceover = np.zeros((samples, 2), dtype=np.float32)
    for start, clip in clips:
        score.add(voiceover, clip, start)
    clips.clear()
    score.RNG = np.random.default_rng(20261117)
    music = score.make_music(struct, samples)
    effects, _ = score.make_effects(struct, samples)
    score.duck_background(music, effects, voiceover)
    music += effects
    del effects
    music += voiceover
    del voiceover
    score.write_wav(staging / "soundtrack.wav", music)
    print(f"Soundtrack staged at {staging}", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--staging", type=Path, default=STAGING)
    parser.add_argument("--fps", type=int, default=24)
    parser.add_argument("--voice-set", choices=("auto", "poe-mixed", "poe-v3", "v4", "legacy"),
                        default="auto", help="Choose the current or an archived cast mix")
    args = parser.parse_args()
    if not 8 <= args.fps <= 60:
        parser.error("--fps must be between 8 and 60")
    stage_audio(args.staging.resolve(), args.fps, args.voice_set)
