"""Build episodes 4–6 from their approved dialogue sources."""
from __future__ import annotations

import argparse
import hashlib
import json
import math
from pathlib import Path
import re
import subprocess

import numpy as np

from audio import detect_edges, dialogue_cues, score, stamp
from render import BASE, EPISODES, FFMPEG


FPS = 24
RATE = score.RATE
VOICES = {
    "rabbit": ("Haruka", 0, 1, "ミミ"),
    "chick": ("Ayumi", 2, 7, "ピヨ"),
    "frog": ("Ichiro", 1, 3, "ケロ"),
    "bear": ("Ichiro", -1, -5, "ゴロー"),
    "blue_bird": ("Ayumi", 0, 3, "ルリ"),
    "penguin": ("Haruka", -1, -4, "ピー"),
    "elder": ("Ichiro", -2, -8, "長老"),
}
READING = re.compile(r"[ぁ-ゖー、。！？…・「」『』〜～――－（）!?,.\s]+")


def read_film(story):
    path = BASE / "story" / f"story{story}" / "film.json"
    film = json.loads(path.read_text(encoding="utf-8-sig"))
    if [shot["shot"] for shot in film["shots"]] != list(range(1, EPISODES[story][0] + 1)):
        raise ValueError(f"Invalid shot order for {path}")
    return film


def requests_for(shot, directory):
    line_requests = []
    for index, (role, subtitle, reading) in enumerate(shot["lines"]):
        ident = f"{shot['shot']:02d}_{index + 1:02d}_{role}"
        if reading and not READING.fullmatch(reading):
            raise ValueError(f"Check hiragana for {ident}: {reading}")
        chorus = shot.get("chorus", {})
        roles = chorus.get("roles") if chorus.get("line") == index else None
        if role == "chorus":
            roles = ("rabbit", "chick", "frog", "bear", "blue_bird", "penguin")
        if role == "children":
            roles = ("chick", "blue_bird", "rabbit")
        takes = []
        for performer in (roles or (role,)) if reading else ():
            voice, rate, pitch, _ = VOICES[performer]
            if role == "children":
                pitch += 4
            # A Japanese comma produces an audible pause where the engine
            # would otherwise ignore the screenplay's doubled ellipsis.
            spoken = re.sub(r"…{1,}", "、", reading.strip("… "))
            spoken = re.sub(r"[「」『』“”]", "", spoken)
            key = hashlib.sha256(repr((voice, rate, pitch, spoken)).encode()).hexdigest()[:20]
            takes.append(dict(id=ident, voice=voice, rate=rate, pitch=pitch, reading=spoken,
                              path=str(directory / f"{key}.wav")))
        line_requests.append((ident, role, subtitle, reading, takes))
    return line_requests


def stage_requests(story, film, build):
    directory = BASE / "output" / ".film-voices"
    directory.mkdir(exist_ok=True)
    requests = [requests_for(shot, directory) for shot in film["shots"]]
    pending = {item["path"]: item for lines in requests for *_, takes in lines for item in takes
               if not Path(item["path"]).is_file()}
    path = build / "voice-requests.json"
    path.write_text(json.dumps(list(pending.values()), ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Story {story}: {len(pending)} new voice takes", flush=True)
    return requests


def take_audio(path):
    data = subprocess.check_output([FFMPEG, "-v", "error", "-i", path,
                                    "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"])
    signal = np.frombuffer(data, dtype="<f4").reshape(-1, 1)
    signal = detect_edges(signal)[:, 0]
    clip = min(round(RATE * .018), len(signal) // 2)
    signal[:clip] *= np.linspace(0, 1, clip)
    signal[-clip:] *= np.linspace(1, 0, clip)
    rms = np.sqrt(np.mean(signal ** 2))
    return signal * min(.77 / np.max(np.abs(signal)), .13 / max(.001, rms))


def mix_takes(takes):
    clips = [take_audio(item["path"]) for item in takes]
    if len(clips) == 1:
        return clips[0]
    offsets = [round(i * .027 * RATE) for i in range(len(clips))]
    signal = np.zeros(max(len(clip) + offset for clip, offset in zip(clips, offsets)), np.float32)
    for clip, offset in zip(clips, offsets):
        signal[offset:offset + len(clip)] += clip / (len(clips) ** .74)
    return signal


def external_performance(takes):
    """Place independently recorded ensemble members in the stereo picture."""
    clips = [take_audio(take["path"]) for take in takes]
    data = {"recordings": [take["recording"] for take in takes]}
    if len(clips) == 1:
        return clips[0], data
    offsets = [round(i * .021 * RATE) for i in range(len(clips))]
    length = max(len(clip) + at for clip, at in zip(clips, offsets))
    bus = np.zeros((length, 2), np.float32)
    envelopes = {}
    for take, clip, at, pan in zip(takes, clips, offsets, np.linspace(-.60, .60, len(clips))):
        score.add(bus, clip, at / RATE, len(clips) ** -.66, pan)
        envelopes[take["recording"]["performer"]] = score.mouth_curve(np.pad(clip, (at, 0))[:, None], FPS)
    data["mouth_envelopes"] = envelopes
    return bus, data


def build_audio(story, film, build, requests):
    shots, clips = [], []
    muted_clips = []
    start_frame = 0
    for shot, line_requests in zip(film["shots"], requests, strict=True):
        lines, cues = [], []
        entrance = shot.get("dialogue_start", .60 if shot.get("board") else .42)
        next_frame = math.ceil(FPS * entrance)
        for index, (ident, role, text, reading, takes) in enumerate(line_requests):
            speaker = VOICES.get(role, (None, None, None, "子うさぎたち" if role == "children" else "みんな"))[3]
            if not takes:
                continue
            if "recording" in takes[0]:
                voice, recording_info = external_performance(takes)
            else:
                voice, recording_info = mix_takes(takes), {}
            if not recording_info and (pause := shot.get("voice_pauses", {}).get(ident)):
                # Extend a measured breath in the take to hold its picture edit.
                split = round(pause["at"] * RATE)
                gap = np.zeros(round(pause["seconds"] * RATE), dtype=voice.dtype)
                if not 0 < split < len(voice) or abs(voice[split]) > .001:
                    raise ValueError(f"Voice pause outside a breath for {ident}")
                voice = np.concatenate((voice[:split], gap, voice[split:]))
            if index in shot.get("remote", []):
                tail = np.zeros(len(voice) + round(.30 * RATE), np.float32)
                tail[:len(voice)] = voice
                tail[-len(voice):] += .22 * voice
                voice = tail * .84
            start = next_frame / FPS
            next_frame += math.ceil(len(voice) / RATE * FPS)
            line = dict(id=ident, character=role, speaker=speaker, text=text, speech_text=reading,
                        start=start, end=next_frame / FPS,
                        mouth=score.mouth_curve(voice.reshape(len(voice), -1), FPS),
                        performance="recorded", **recording_info)
            chorus = shot.get("chorus", {})
            if chorus.get("line") == index:
                line.update(speaker="みんな", performers=chorus["roles"])
            lines.append(line)
            pages = film.get("caption_pages", {}).get(ident)
            cues.extend(dialogue_cues(line, FPS, columns=22, pages=pages))
            clip = (start_frame / FPS + start, voice)
            clips.append(clip)
            if ident in shot.get("muted_lines", ()):
                line["performance"] = "caption_only"
                muted_clips.append(clip)
            next_frame += round(.29 * FPS)
        frames = max(math.ceil(shot["minimum"] * FPS), next_frame + round(.48 * FPS))
        shots.append({**shot, "start_frame": start_frame, "lines": lines, "cues": cues,
                      "frames": frames, "duration": frames / FPS})
        start_frame += frames
    mix = np.zeros((round(start_frame * RATE / FPS), 2), dtype=np.float32)
    for start, voice in clips:
        score.add(mix, voice, start, 1.12)
    if story == 4:
        from story4_score import mix_lantern_score
        mix_lantern_score(mix, shots, FPS)
    if story == 5:
        from story5_score import mix_flight_score
        mix_flight_score(mix, shots, FPS)
    if story == 6:
        from story6_score import mix_ice_score
        mix_ice_score(mix, shots, FPS)
    scale = min(1, .865 / max(.001, np.max(np.abs(mix))))
    # Keep the score at its approved levels, including the gain changes under speech.
    for start, voice in muted_clips:
        score.add(mix, voice, start, -1.12)
    mix *= scale
    score.write_wav(build / "soundtrack.wav", mix)
    captions = []
    for shot in shots:
        offset = shot["start_frame"] / FPS
        for cue in shot["cues"]:
            captions.append(f"{len(captions)+1}\n{stamp(offset+cue['start'])} --> "
                            f"{stamp(offset+cue['end'])}\n{cue['speaker']}　{cue['text']}")
    (build / f"story{story}.srt").write_text("\n\n".join(captions) + "\n", encoding="utf-8")
    episode = dict(title=film["title"], fps=FPS, shots=shots, total_frames=start_frame,
                   audio_source=film.get("audio_source", "Windows Japanese voices"))
    if "render_size" in film:
        episode["render_size"] = film["render_size"]
    (build / "episode.json").write_text(json.dumps(episode, ensure_ascii=False), encoding="utf-8")
    print(f"Story {story}: {len(clips) - len(muted_clips)} lines, {len(captions)} captions, {start_frame / FPS:.2f} seconds", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("stories", nargs="+", type=int, choices=(4, 5, 6))
    parser.add_argument("--requests-only", action="store_true")
    args = parser.parse_args()
    for number in args.stories:
        if number == 4:
            import runpy
            remake = runpy.run_path(str(BASE / "story/story4/sound.py"))
            if args.requests_only:
                print("Story 4 uses the recorded ElevenLabs takes in voice/story4/manifest.json")
            else:
                remake["build"]()
            continue
        if number == 5:
            import sys
            sys.path.insert(0, str(BASE / "story/story5"))
            from sound import BUILD, build, write_requests
            if args.requests_only:
                write_requests(BUILD)
            else:
                build(BUILD)
            continue
        import sys
        sys.path.insert(0, str(BASE / "story/story6"))
        from eleven_dialogue import eleven_build
        eleven_build(requests_only=args.requests_only)
