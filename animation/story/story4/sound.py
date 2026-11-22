"""Edit episode four from the seven ElevenLabs actors and its original music stems."""
from __future__ import annotations

import argparse
import difflib
import hashlib
import json
import math
from pathlib import Path
import sys
import unicodedata

import numpy as np

HERE = Path(__file__).resolve().parent
BASE = HERE.parents[1]
BUILD = BASE / "output" / ".story4-remake"
TAKES = BASE / "voice" / "story4"
sys.path.insert(0, str(BASE / "browser"))
import audio
from audio import score

FPS, RATE = 24, score.RATE
SPEAKERS = {"rabbit":"ミミ", "elder":"長老", "chick":"ピヨ", "penguin":"ピー",
            "frog":"ケロ", "bear":"ゴロー", "blue_bird":"ルリ"}
LEAD = {1:1.00, 2:.45, 3:.60, 4:.77, 8:.61, 10:.45, 11:.78, 12:.52,
        13:.42, 14:1.05, 15:.60, 16:.72, 19:.75, 21:.75, 22:.92,
        24:.74, 26:.74, 28:.63, 31:.76, 34:.77, 35:.89, 36:.68, 38:2.33, 39:.90, 40:.67}
REPLY = {7:.33, 15:.68, 25:.44, 28:.21, 30:.78, 36:.61, 40:.75}
TAIL = {4:.96, 8:.81, 10:1.42, 12:.85, 14:.90, 15:.93, 19:.91, 21:.96,
        22:.97, 26:.83, 30:.84, 34:.77, 35:.94, 36:1.39, 38:1.32, 40:1.41}
QUIET = {"04_01_rabbit":-20.4, "08_01_penguin":-19.4, "13_01_chick":-19.7,
         "14_01_rabbit":-20.3, "15_02_penguin":-20.9, "21_01_rabbit":-19.9,
         "22_01_elder":-20.3, "26_01_elder":-19.8, "35_01_elder":-19.5,
         "36_01_chick":-20.0, "38_01_penguin":-21.8, "40_01_blue_bird":-20.6}


def read(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def checksum(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def save_json(path, content):
    pending = path.with_suffix(".partial.json")
    pending.write_text(json.dumps(content, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    pending.replace(path)


def letters(text):
    return "".join(c for c in unicodedata.normalize("NFKC", text).lower() if c.isalnum())


def place_captions(line, pages, words, trim):
    cues = audio.dialogue_cues(line, FPS, columns=22, pages=pages)
    if len(cues) == 1 or not words:
        return cues
    written = [letters(cue["text"]) for cue in cues]
    heard, times = [], []
    for word in words:
        token = letters(word["text"])
        heard.extend(token)
        times.extend([word["start"]] * len(token))
    matcher = difflib.SequenceMatcher(None, "".join(written), "".join(heard), autojunk=False)
    matches = {a+i: b+i for a,b,length in matcher.get_matching_blocks() for i in range(length)}
    boundary = 0
    for i, page in enumerate(written[:-1]):
        boundary += len(page)
        if boundary not in matches:
            continue
        start = line["start"] + times[matches[boundary]] - trim
        at = round(start * FPS) / FPS
        if cues[i]["start"] + .42 <= at <= cues[i+1]["end"] - .42:
            cues[i]["end"] = at
            cues[i+1]["start"] = at
    return cues


def arrange(film):
    catalog = read(TAKES / "manifest.json")
    words = {}
    for name in ("scribe.poe.json", "scribe.sarah.json"):
        if (TAKES / name).is_file():
            words.update(read(TAKES / name)["lines"])
    ffmpeg = score.ffmpeg_executable()
    frames = 0
    cuts, clips, blocks, seen = [], [], [], set()
    for raw in film["shots"]:
        number = raw["shot"]
        pos = math.ceil(FPS * LEAD.get(number, .62 if raw.get("board") else .44))
        lines, cues = [], []
        for idx, (role, text, reading) in enumerate(raw["lines"], 1):
            if not reading:
                continue
            ident = f"{number:02d}_{idx:02d}_{role}"
            take = catalog[ident]
            source = TAKES / take["file"]
            if ((role, text, reading) != (take["role"], take["text"], take["speech_text"])
                    or take["sha256"] != checksum(source)):
                raise ValueError("Take disagrees with script or checksum: " + ident)
            if take["model"] not in ("ElevenLabs-v3", "ElevenLabs-v2.5-Turbo", "eleven_v4"):
                raise ValueError("Unexpected voice model at " + ident)
            seen.add(ident)
            signal, lufs, peak = score.decode_mp3(source, ffmpeg)
            signal, first = audio.detect_edges(signal, with_offset=True)
            # Set quiet asides separately; allow each actor's performance dynamics through.
            gain = min(QUIET.get(ident, -18.4) - lufs, -2.5 - peak, 14.)
            signal *= 10 ** (gain / 20)
            fade = min(round(.007 * RATE), len(signal) // 2)
            signal[:fade] *= np.linspace(0, 1, fade, dtype=np.float32)[:, None]
            signal[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)[:, None]
            start = pos / FPS
            line_frames = math.ceil(len(signal) / RATE * FPS)
            mouth = score.mouth_curve(signal, FPS)
            line = dict(id=ident, character=role, speaker=SPEAKERS[role], text=text, speech_text=reading,
                        start=start, end=(pos + line_frames) / FPS, mouth=mouth,
                        source=source.relative_to(BASE).as_posix(), sha256=take["sha256"],
                        source_trim_start=round(first / RATE, 5), gain_db=round(gain, 3),
                        voice=take["voice"], model=take["model"], provider=take["provider"], performance="recorded")
            lines.append(line)
            alignment = take.get("caption_alignment", words.get(ident))
            cues.extend(place_captions(line, film.get("caption_pages", {}).get(ident), alignment, first/RATE))
            clips.append(((frames + pos) / FPS, signal))
            pos += line_frames + round(REPLY.get(number,.34) * FPS)
        tail = (lines[-1]["end"] if lines else 0) + TAIL.get(number, .61)
        length = math.ceil(max(tail, raw["minimum"]) * FPS - 1e-8)
        for cue in cues:
            offset = frames / FPS
            tc = f"{audio.stamp(offset+cue['start'])} --> {audio.stamp(offset+cue['end'])}"
            blocks.append(f"{len(blocks)+1}\n{tc}\n{cue['speaker']}　{cue['text']}")
        cuts.append(dict(**{k:v for k,v in raw.items() if k!="lines"}, start_frame=frames, frames=length,
                         duration=length/FPS, lines=lines, cues=cues))
        frames += length
    if seen != set(catalog):
        raise ValueError("Unused or missing dialogue in the actor manifest")
    mix = np.zeros((round(frames / FPS * RATE), 2), np.float32)
    for start, signal in clips:
        score.add(mix, signal, start)
    return cuts, frames, mix, blocks


def add_music(mix, cuts):
    ffmpeg = score.ffmpeg_executable()
    sources, levels, records = {}, {}, []
    for name in ("festival", "family", "night-air", "woodwork"):
        path = HERE / "sound" / (name + ".mp3")
        signal, level, peak = score.decode_mp3(path, ffmpeg)
        sources[name], levels[name] = signal, level
        records.append(dict(name=name, file=path.relative_to(BASE).as_posix(), sha256=checksum(path),
                            seconds=round(len(signal)/RATE,3), integrated_lufs=level, true_peak_dbtp=peak))
    music = np.zeros_like(mix)
    atmosphere = np.zeros_like(mix)
    def start(n):
        return cuts[n-1]["start_frame"] / FPS
    def end(n):
        cut = cuts[n-1]
        return (cut["start_frame"] + cut["frames"]) / FPS
    def excerpt(bus, name, at, duration, source_in, gain, fade_in, fade_out):
        first = round(source_in * RATE)
        length = min(round(duration * RATE), len(sources[name])-first, len(bus)-round(at*RATE))
        if length <= 0:
            return
        signal = sources[name][first:first+length].copy()
        for seconds, entering in ((fade_in, True), (fade_out, False)):
            n = min(round(seconds*RATE), length//2)
            if n > 0:
                curve = .5-.5*np.cos(np.linspace(0,np.pi,n,dtype=np.float32))
                if entering:
                    signal[:n] *= curve[:,None]
                else:
                    signal[-n:] *= curve[::-1,None]
        score.add(bus, signal, at, 10**(gain/20))
    # Keep the opening, the game and the title cadence internally continuous.
    # The explanations in the middle have room to breathe between musical cues.
    for name, first, last, source_in, target in (
        ("festival",1,5,0,-23.7), ("festival",9,13,20,-26.1),
        ("family",14,18,0,-28.9), ("family",21,23,33,-31.0),
        ("festival",28,28,30,-27.8), ("family",32,36,18,-27.3),
        ("festival",40,40,54,-26.5),
    ):
        duration = end(last) - start(first)
        source_in = min(source_in, max(0, len(sources[name]) / RATE - duration))
        excerpt(music,name,start(first),duration,source_in,
                target-levels[name],.46 if first in (1,28) else 1.25,1.18 if first!=40 else 1.9)

    # The night breeze has its own stereo perspective. Overlap long passages
    # gently, keeping the four-second silent theorem shot completely clear.
    for first,last,target in ((1,4,-51.), (8,10,-52.), (14,15,-43.5),
                              (21,23,-44.5), (26,26,-45.), (34,36,-46.), (37,38,-36.5)):
        onset, stop = start(first), end(last)
        at = onset
        while at < stop - .07:
            seconds = min(16.,stop-at)
            excerpt(atmosphere,"night-air",at,seconds,.65,target-levels["night-air"],
                    .9 if at==onset else 1.15,1.15)
            if seconds >= stop-at-.002: break
            at += seconds-1.15
    # Real wood transients from the foley session. The first impact inside
    # each region is placed on the screen contact rather than the clip onset.
    for n, at, source_in, length, db in (
        (4,.48,.34,.32,-3.), (4,.68,1.32,.26,-8.),
        (5,1.14,1.32,.28,-1.), (5,1.42,.34,.34,2.),
        (11,1.15,.34,.26,1.), (12,1.15,1.65,.28,.5), (13,1.15,1.32,.29,1.6),
        (22,.50,1.65,.32,3.), (22,.88,.34,.32,-2.7),
    ):
        excerpt(atmosphere,"woodwork",start(n)+at-.023,length,source_in,db,.006,.055)
    # A very short wisp of the same recorded air accompanies the feather.
    excerpt(atmosphere,"night-air",start(38)+1.69,.61,5.2,12.,.26,.28)
    # Mimi speaks softly beside the dark house. Ease the festival down before
    # her aside and restore it as the picture moves into the title.
    first, last = round(start(4)*RATE), round(end(4)*RATE)
    duration = (last-first)/RATE
    t = np.arange(last-first,dtype=np.float32)/RATE
    ride = np.minimum(np.clip(t/.43,0,1), np.clip((duration-t)/.54,0,1))
    music[first:last] *= (10 ** (-5.0/20 * ride))[:,None]
    score.duck_background(music,atmosphere,mix)
    mix += music
    mix += atmosphere
    return records


def build(destination=BUILD, *, dialogue_only=False):
    film = read(HERE / "film.json")
    cuts, frames, mix, blocks = arrange(film)
    destination.mkdir(parents=True, exist_ok=True)
    stems = [] if dialogue_only else add_music(mix, cuts)
    levels = score.write_wav(destination / "soundtrack.wav", mix)
    timing = dict(edition="elevenlabs-remake", title=film["title"], fps=FPS, render_size=[1920,1080],
                  shots=cuts, total_frames=frames, audio_source="ElevenLabs recorded dialogue",
                  dialogue_manifest="voice/story4/manifest.json",
                  dialogue_manifest_sha256=checksum(TAKES / "manifest.json"), score=stems,
                  mix_status="dialogue edit" if dialogue_only else "final mix", audio_levels=levels)
    (destination / "story4.srt").write_text("\n\n".join(blocks)+"\n", encoding="utf-8")
    save_json(destination / "episode.json", timing)
    print(f"{len(cuts)} cuts, {frames} frames, {frames/FPS:.3f} s, {len(blocks)} subtitle cues, {timing['mix_status']}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--staging", type=Path, default=BUILD)
    parser.add_argument("--dialogue-only", action="store_true")
    options = parser.parse_args()
    build(options.staging, dialogue_only=options.dialogue_only)
