"""Create the timed dialogue, stereo soundtrack and captions for Story 3."""
from __future__ import annotations

import argparse
import hashlib
import json
import math
from pathlib import Path
import subprocess
import sys

import numpy as np

from dialogue import BASE, BUILD, CREATIVE, TAKES, check_take, digest, episode, prompt_for, read_json, recording_record, save_json, sources

sys.path.insert(0, str(BASE / "browser"))
import audio
from audio import score

FPS, RATE = 24, score.RATE
LEAD = {2: .57, 5: 1.14, 8: .42, 9: .54, 11: .84, 12: .62, 13: 1.21, 15: .65,
        17: 1.25, 20: .52, 22: .51, 23: .66, 25: .55, 28: .62, 30: .56,
        33: 3.25, 37: .52, 39: .53, 41: .53, 43: .47, 44: .72, 45: .76,
        49: .49, 50: 1.08, 51: .56, 53: .80, 54: .66}
REPLY = {10: .44, 12: .58, 14: .40, 16: .32, 17: .37, 22: .42, 24: .46,
         30: .43, 33: .30, 36: .42, 38: .34, 40: .53, 41: .35, 53: .55, 54: .67}
TAIL = {6: .64, 11: .55, 24: .70, 27: .67, 30: .72, 33: .59, 43: .74,
        44: .78, 45: .73, 48: .52, 49: .64, 50: .76, 51: .66, 54: 1.32}


def on_frame(seconds):
    return math.ceil(seconds * FPS - 1e-8) / FPS


def adopt_creative(shots, ffmpeg, catalog):
    folder = TAKES / "creative"
    for line in (entry for shot in shots for entry in shot["entries"] if entry["model"] == CREATIVE):
        ident = line["id"]
        if ident in catalog:
            check_take(line, catalog[ident])
            continue
        # .jp is reserved for takes submitted with the reviewed reading alone.
        source = folder / f"{ident}.jp"
        if not source.is_file():
            continue
        target = folder / f"{ident}.wav"
        temporary = folder / f"{ident}.tmp.wav"
        subprocess.run([ffmpeg, "-nostdin", "-hide_banner", "-loglevel", "error", "-y",
                        "-i", str(source), "-map", "0:a:0", "-vn", "-c:a", "pcm_s16le",
                        str(temporary)], check=True)
        temporary.replace(target)
        record = recording_record(line, target, prompt_for(line), "ElevenCreative")
        catalog[ident] = record
        print(f"Adopted completed recording {ident}", flush=True)
    save_json(TAKES / "manifest.json", catalog)


def apply_edits(catalog, edits, ffmpeg):
    """Make separate, traceable corrected takes for an isolated mix."""
    revised = dict(catalog)
    folder = TAKES / "edits"
    folder.mkdir(exist_ok=True)
    for ident, edit in edits.items():
        original = catalog[ident]
        source = (BASE / edit.get("source", original["file"])).resolve(strict=True)
        if not source.is_relative_to(TAKES.resolve()):
            raise ValueError(f"An edited take must come from the story's recording folder: {ident}")
        checksum = digest(source)
        segments = edit.get("segments", [[0, None]])
        prompt = edit.get("prompt", original["prompt"])
        fingerprint = hashlib.sha256(json.dumps([checksum, segments, prompt]).encode()).hexdigest()[:10]
        target = folder / f"{ident}-{fingerprint}.wav"
        if not target.exists():
            filters = []
            for index, (start, end) in enumerate(segments):
                if start < 0 or (end is not None and end - start < .05):
                    raise ValueError(f"Invalid edit boundaries for {ident}")
                end_filter = f":end={end}" if end is not None else ""
                exit_fade = f",afade=t=out:st={end-start-.012}:d=0.012" if end is not None else ""
                filters.append(f"[0:a]atrim=start={start}{end_filter},asetpts=PTS-STARTPTS,"
                               f"afade=t=in:d=0.012{exit_fade}[seg{index}]")
            labels = "".join(f"[seg{index}]" for index in range(len(segments)))
            filters.append(f"{labels}concat=n={len(segments)}:v=0:a=1[out]")
            temporary = target.with_suffix(".tmp.wav")
            subprocess.run([ffmpeg, "-nostdin", "-hide_banner", "-loglevel", "error", "-y",
                            "-i", str(source), "-filter_complex", ";".join(filters), "-map", "[out]",
                            "-c:a", "pcm_s16le", str(temporary)], check=True)
            temporary.replace(target)
        revised[ident] = dict(original, file=target.relative_to(BASE).as_posix(), sha256=digest(target),
                              prompt=prompt, edit=dict(source=source.relative_to(BASE).as_posix(),
                              source_sha256=checksum, segments=segments, reason=edit["reason"]))
    return revised


def arrange(shots, catalog, ffmpeg):
    cuts, clips, blocks = [], [], []
    frames_total = 0
    required = {line["id"] for shot in shots for line in shot["entries"]}
    if required - catalog.keys():
        raise ValueError("Missing recordings: " + ", ".join(sorted(required - catalog.keys())))
    for shot in shots:
        n = shot["shot"]
        pos = on_frame(LEAD.get(n, .38))
        lines, cues = [], []
        start = frames_total / FPS
        for entry in shot["entries"]:
            line = {key: entry[key] for key in ("id", "character", "speaker", "text", "speech_text")}
            ident = line["id"]
            take = catalog[ident]
            path = check_take(entry, take)
            signal, lufs, peak = score.decode_mp3(path, ffmpeg)
            signal = audio.detect_edges(signal)
            target = -20.6 if ident in ("02_01_chick", "12_01_penguin", "45_01_frog_mom") else -18.9
            gain = min(target - lufs, -2.4 - peak, 15.0)
            signal *= 10 ** (gain / 20)
            fade = min(round(.005 * RATE), len(signal) // 2)
            signal[:fade] *= np.linspace(0, 1, fade, dtype=np.float32)[:, None]
            signal[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)[:, None]
            seconds = len(signal) / RATE
            if not .24 <= seconds <= len(entry["speech_text"]) / 3.2 + 1.3:
                raise ValueError(f"Review unexpected duration {seconds:.2f}s for {ident}")
            line.update(start=pos, end=pos + seconds, source=take["file"], sha256=take["sha256"],
                        voice=take["voice"], model=take["model"], provider=take["provider"],
                        gain_db=round(gain, 2), mouth=score.mouth_curve(signal, FPS), performance="recorded")
            clips.append((start + pos, signal))
            lines.append(line)
            cues.extend(audio.dialogue_cues(line, FPS, columns=None))
            pos = on_frame(line["end"] + REPLY.get(n, .26))
        tail = max((line["end"] for line in lines), default=0) + TAIL.get(n, .54)
        frames = math.ceil(max(tail, shot["minimum"]) * FPS - 1e-8)
        for cue in cues:
            time = f'{audio.stamp(start + cue["start"])} --> {audio.stamp(start + cue["end"])}'
            blocks.append(f'{len(blocks) + 1}\n{time}\n{cue["speaker"]}：{cue["text"]}')
        cuts.append(dict(shot=n, start=start, start_frame=frames_total, frames=frames,
                         duration=frames / FPS, lines=lines, cues=cues))
        frames_total += frames
    return cuts, clips, blocks, frames_total


def score_and_effects(cuts, samples):
    music = np.zeros((samples, 2), np.float32)
    effects = np.zeros_like(music)
    morning = ((62, 66, 69, 73), (59, 62, 66, 69), (55, 59, 62, 69), (57, 61, 64, 69))
    mist = ((59, 62, 66, 69), (55, 59, 62, 66), (52, 55, 59, 62), (54, 57, 61, 64))
    sections = ((1, 4, 65, mist, .53), (5, 7, 91, morning, .78), (8, 14, 94, morning, .71),
                (15, 22, 102, morning, .72), (23, 28, 88, morning, .65), (29, 37, 96, mist, .73),
                (38, 40, 74, mist, .52), (41, 46, 70, morning, .62), (47, 51, 106, morning, .78),
                (53, 53, 81, morning, .62), (54, 54, 67, mist, .58))
    for first, last, bpm, harmony, level in sections:
        start = cuts[first - 1]["start"]
        end = cuts[last - 1]["start"] + cuts[last - 1]["duration"]
        bus = music[round(start * RATE):round(end * RATE)]
        beat = 60 / bpm
        for index, t in enumerate(np.arange(.05, len(bus) / RATE - .12, 4 * beat)):
            chord = harmony[index % 4]
            score.add(bus, score.pluck(chord[0] - 12, 1.65), t, .090 * level, -.13)
            for off, note in ((.5, chord[2]), (1.5, chord[1]), (2.75, chord[3])):
                score.add(bus, score.pluck(note), t + off * beat, .051 * level, -.28)
            tuned = ((1., chord[1]), (3., chord[2])) if first in (1, 29, 38, 54) else (
                (.1, chord[2]), (1.3, chord[3]), (2.25, chord[1]))
            for off, note in tuned:
                score.add(bus, score.wood(note + 12), t + off * beat, .051 * level, .24)
            if index % 4 == 1:
                score.add(bus, score.bell(chord[3] + 12), t + 3.1 * beat, .044 * level, .37)
        fade = min(len(bus) // 2, round(.42 * RATE))
        bus[:fade] *= np.linspace(0, 1, fade, dtype=np.float32)[:, None]
        bus[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)[:, None]

    score.RNG = np.random.default_rng(30231)
    events = []
    for cut in cuts:
        n, d = cut["shot"], cut["duration"]

        def event(t, label, signal, gain, pan=0):
            score.add(effects, signal, cut["start"] + t, gain, pan)
            events.append(dict(shot=n, seconds=round(t, 3), effect=label))

        if n in (1, 9, 50):
            for t, pan in ((.14, -.2), (.30, -.06), (.48, .08), (.63, .20)):
                event(t, "roulette or die rattle", score.wood(72 + round(t * 7), .16), .086, pan)
        if n in (1, 4, 16, 17, 29, 33):
            hops = {1: (1.1, 2.35, 3.60, 4.85), 4: (.42, 1.24),
                    16: (.52, 1.25, 2., 2.75), 17: (.54, 1.22),
                    29: tuple((i + .78) * d * .099 for i in range(8)),
                    33: (.56, .99, 1.43, 1.90, 2.53, 3.20, d * .74, d * .86)}[n]
            for index, t in enumerate(hops):
                event(t, "water or stone hop", score.wood(73 + index % 3, .28), .082, -.32 + index % 4 * .18)
                if n in (1, 4, 29, 33):
                    event(t + .04, "short water splash", score.whoosh(.17, True), .035)
        if n in (5, 8):
            for t, pitch in ((.25, 96), (.38, 99), (.65, 98)):
                event(t, "morning birds", score.wood(pitch, .14), .056, .32)
        if n == 6:
            event(.16, "drip from the cap", score.wood(88, .24), .105)
        if n == 7:
            for t, note in ((.22, 77), (.42, 81), (.62, 84), (.91, 91)):
                event(t, "title motif", score.wood(note, .32), .091, .13)
            event(.91, "title chime", score.bell(86), .10, .16)
        if n in (11, 13, 48, 50, 51):
            event({11: .15, 13: .03, 48: .18, 50: .84, 51: .43}[n],
                  "wing or slide movement", score.slide() if n == 13 else score.whoosh(.62), .096, -.27)
        if n in (15, 16, 19, 25, 26, 32):
            event(.39, "coin or token", score.bell(88, .41), .095, .19)
        if n in (17, 22, 28, 29, 33, 37, 42):
            t = {17: 1.22, 22: d * .62, 28: d * .36, 29: d * .77,
                 33: d * .86, 37: .39, 42: d * .36}[n]
            event(t, "home lantern", score.bell(91, .85), .093, .32)
        if n in (23, 24, 35, 36, 38):
            for index in range(4):
                event(.29 + .47 * index, "probability block", score.wood(70 + 3 * index, .29), .054)
        if n in (31, 34, 39, 40, 43, 53):
            event(.19, "chalk against slate", score.whoosh(.27, True), .044, -.20)
        if n == 45:
            event(.30, "pot lid", score.wood(54, .31), .125, -.11)
        if n == 46:
            event(.38, "surprised leap", score.wood(78, .44), .090, .16)
        if n == 50:
            event(.77, "die lands", score.impact(), .11)
        if n == 52:
            t = np.arange(round(d * RATE), dtype=np.float32) / RATE
            chord = sum(np.sin(2 * np.pi * score.midi(note) * t) for note in (34, 41, 47))
            swell = np.sin(np.pi * (t / d)) ** 1.6
            event(0, "low suspense chord", chord * swell, .052)
        if n == 54:
            for offset, note in ((.08, 79), (.38, 74), (.90, 67)):
                event(d - 1.65 + offset, "closing lanterns", score.bell(note), .067, .20)
    return music, effects, events


def build(adopt=False, destination=BUILD, edit_plan=None, take_manifest=None):
    shots = episode()
    ffmpeg = score.ffmpeg_executable()
    catalog = sources() if take_manifest is None else read_json(take_manifest)
    if adopt:
        adopt_creative(shots, ffmpeg, catalog)
    if edit_plan is not None:
        if destination.resolve() == BUILD.resolve():
            raise ValueError("Stage voice edits in a separate folder for playback before replacing the candidate")
        catalog = apply_edits(catalog, read_json(edit_plan), ffmpeg)
    cuts, clips, blocks, frames = arrange(shots, catalog, ffmpeg)
    samples = round(frames / FPS * RATE)
    mix = np.zeros((samples, 2), np.float32)
    for start, signal in clips:
        score.add(mix, signal, start)
    clips.clear()
    music, effects, events = score_and_effects(cuts, samples)
    score.duck_background(music, effects, mix)
    mix += music
    mix += effects
    destination.mkdir(parents=True, exist_ok=True)
    levels = score.write_wav(destination / "soundtrack.wav", mix)
    (destination / "story3.srt").write_text("\n\n".join(blocks) + "\n", encoding="utf-8-sig")
    save_json(destination / "episode.json", dict(fps=FPS, total_frames=frames, duration=frames / FPS,
                                                shots=cuts, effects=events, pending_audio=[],
                                                audio_levels=levels))
    if edit_plan is not None or take_manifest is not None:
        save_json(destination / "voice_manifest.json", catalog)
    print(f"{len(cuts)} cuts, {frames} frames, {frames/FPS:.3f}s, {len(blocks)} caption cues, "
          f"{len(catalog)} source recordings", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--adopt-creative", action="store_true", help="Validate and include downloaded takes")
    parser.add_argument("--staging", type=Path, default=BUILD, help="Folder for the candidate mix and timing")
    parser.add_argument("--edits", type=Path, help="JSON takes to trim or replace in an isolated build")
    parser.add_argument("--voice-manifest", type=Path, help="Use this alternate manifest of checked recordings")
    args = parser.parse_args()
    build(adopt=args.adopt_creative, destination=args.staging, edit_plan=args.edits,
          take_manifest=args.voice_manifest)
