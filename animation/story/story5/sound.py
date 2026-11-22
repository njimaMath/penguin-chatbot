"""Build the new episode-five edit exclusively from its ElevenLabs performances."""
import argparse
import hashlib
import json
import math
from pathlib import Path
import re
import sys

import numpy as np

from record_dialogue import BASE, HERE, TAKES, plan

sys.path.insert(0, str(BASE / "browser"))
from audio import dialogue_cues, score, stamp
from captions import wrap
from film_audio import FPS, RATE, VOICES, mix_takes, read_film
from remake_score import mix_remake_score

BUILD = BASE / "output/.story5-remake-build"
SOURCE = "ElevenLabs via Poe (v3 and Turbo v2.5) and ElevenCreative MCP (Sarah, Eleven v4)"
# Allow the viewer to see the new space, register an emotion, or read the board.
ENTRANCE = {2:.60, 3:.72, 4:.57, 6:.60, 8:.98, 15:.48, 16:.95, 17:.38, 21:.75,
            22:.65, 24:.72, 30:.43, 31:.24, 32:.66, 35:.44, 37:.64, 39:.76,
            40:.40, 41:.75, 43:.54, 44:.32, 46:.70, 47:1.20, 48:.48, 51:.68}
REPLY = {7:.29, 10:.40, 15:.66, 21:.67, 30:.34, 31:.13, 32:.55, 37:.70,
         43:.48, 45:.32, 48:.18, 49:.65, 50:.22, 51:.74, 52:.42}
TAIL = {4:.98, 5:1.35, 8:1.05, 15:1.05, 17:.93, 21:1.06, 25:.96, 35:1.25,
        40:.81, 41:.89, 43:.82, 44:1.02, 47:1.0, 48:1.20, 49:.88, 52:1.50}
# Each new page starts at an audible clause. The kana anchors supply the time
# weights where compact printed formulas take appreciably longer to say.
PAGE_STARTS = {
    "09_01_penguin": (("2次元なら","にじげんなら"),("3次元では","さんじげんでは")),
    "10_02_penguin": (("その中に","そのなかに"),("だから","だから")),
    "11_01_chick": (("でも、今度は","でも、こんどは"),("足しても","たしても")),
    "12_01_penguin": (("ボレル","ぼれる"),("帰ってきたなら","かえってきたなら")),
    "13_01_penguin": (("回数の平均","かいすうのへいきん"),("一度でも","いちどでも")),
    "16_01_penguin": (("「酔っぱらい","よっぱらい"),("でも、酔っぱらった","でも、よっぱらった")),
    "18_01_penguin": (("調和級数","ちょうわきゅうすう"),),
    "20_01_penguin": (("差も、","さも、"),("3次元では","さんじげんでは"),("空で探せば","そらでさがせば")),
    "25_01_penguin": (("地面なら","じめんなら"),),
    "26_01_penguin": (("ルリに、","るりに、"),),
    "27_01_penguin": (("一緒に一歩","いっしょにいっぽ"),("すると、","すると、"),("でたらめに","でたらめに")),
    "49_01_blue_bird": (("……わたし","……わたし"),),
}


def load(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def write_json(path, data):
    temp = path.with_suffix(".tmp.json")
    temp.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    temp.replace(path)


def source_takes(film):
    poe_path = TAKES / "poe.json"
    mcp_path = TAKES / "mcp_penguin.json"
    poe = load(poe_path) if poe_path.exists() else {}
    mcp = load(mcp_path) if mcp_path.exists() else {}
    by_line = {}
    for planned in plan(film):
        ident = planned["id"]
        expected = planned["reading"]
        records = mcp.get("lines", {}) if planned["performer"] == "penguin" else poe
        rec = records.get(ident)
        out = by_line.setdefault(planned["line_id"], [])
        if rec is None:
            out.append(None)
            continue
        if planned["performer"] == "penguin":
            if rec["voice_id"] != "EXAVITQu4vr4xnSDxMaL" or rec["model_id"] != "eleven_v4":
                raise ValueError(f"Wrong Sarah preset for {ident}")
            filename = rec["filename"]
        else:
            if rec["model"] != planned["model"] or rec["voice"] != planned["voice"] or rec["provider"] != "Poe":
                raise ValueError(f"Wrong Poe preset for {ident}")
            filename = rec["file"]
        path = TAKES / filename
        if path.parent.resolve() != TAKES.resolve() or rec["reading"] != expected:
            raise ValueError(f"Recording path or approved reading mismatch at {ident}")
        if hashlib.sha256(path.read_bytes()).hexdigest() != rec["sha256"]:
            raise ValueError(f"Recording digest mismatch at {ident}")
        out.append(dict(id=ident, performer=planned["performer"], voice=planned["voice"],
                        model=planned["model"], provider=planned["provider"],
                        file=path.relative_to(BASE).as_posix(), sha256=rec["sha256"]))
    return by_line


def write_requests(destination):
    destination.mkdir(parents=True, exist_ok=True)
    film = read_film(5)
    by_line = source_takes(film)
    recorded = {take["id"] for group in by_line.values() for take in group if take}
    requests = [item for item in plan(film) if item["id"] not in recorded]
    write_json(destination / "voice-requests.json", requests)
    print(f"{len(requests)} ElevenLabs recordings pending", flush=True)


def caption_edit(line, pages):
    starts = PAGE_STARTS.get(line["id"], ())
    if not starts:
        return dialogue_cues(line, FPS, columns=22, pages=pages)
    text = re.sub(r'"([^"]*)"', r'「\1」', line["text"])
    reading = line["speech_text"]
    display_edges = [0] + [text.index(caption) for caption, _ in starts] + [len(text)]
    spoken_edges = [reading.index(spoken) for _, spoken in starts]
    pages = ["\n".join(wrap(text[a:b], 22)) for a,b in zip(display_edges,display_edges[1:])]
    cues = dialogue_cues(line, FPS, columns=22, pages=pages)
    begin = round(line["start"] * FPS)
    end = round(line["end"] * FPS)
    last = begin
    for i, offset in enumerate(spoken_edges):
        ideal = begin + (end-begin) * offset / len(reading)
        lo = max(last+1, round(ideal - .42*FPS))
        hi = min(end-len(cues)+i+1, round(ideal + .42*FPS))
        def cost(frame):
            return line["mouth"][min(frame-begin, len(line["mouth"])-1)] + abs(frame-ideal)/FPS*.68
        last = min(range(lo,hi+1),key=cost)
        cues[i]["end"] = cues[i+1]["start"] = last/FPS
    return cues


def arrange(film, catalog, partial):
    cursor = 0
    shots, clips, pending = [], [], []
    for original in film["shots"]:
        n = original["shot"]
        lines, cues = [], []
        pos = math.ceil(FPS * ENTRANCE.get(n, .66 if original.get("board") else .45))
        for index, (role, text, reading) in enumerate(original["lines"]):
            ident = f"{n:02d}_{index + 1:02d}_{role}"
            takes = catalog[ident]
            chorus = original.get("chorus", {})
            speaker = "みんな" if chorus.get("line") == index else VOICES[role][3]
            line = dict(id=ident, character=role, speaker=speaker, text=text, speech_text=reading, start=pos/FPS)
            if chorus.get("line") == index:
                line["performers"] = chorus["roles"]
            if all(takes):
                signal = mix_takes([{"path": str(BASE / t["file"])} for t in takes])
                if index in original.get("remote", []):
                    delay = round(RATE * .22)
                    reflected = np.zeros(len(signal) + delay, np.float32)
                    reflected[:len(signal)] = .89 * signal
                    reflected[delay:] += .12 * signal
                    signal = reflected
                if not .10 < len(signal) / RATE < max(9, len(reading) * .8):
                    raise ValueError(f"Unusual speech duration for {ident}: {len(signal)/RATE:.2f}s")
                frames = math.ceil(len(signal) * FPS / RATE)
                line.update(mouth=score.mouth_curve(signal[:, None], FPS), performance="recorded",
                            recordings=takes)
                clips.append(((cursor + pos) / FPS, signal))
            else:
                if not partial:
                    raise ValueError(f"Missing ElevenLabs recording for {ident}")
                pending.append(ident)
                frames = max(12, round(len(reading) * FPS / 5.5))
                line.update(mouth=[.35] * frames, performance="layout")
            pos += frames
            line["end"] = pos / FPS
            lines.append(line)
            cues.extend(caption_edit(line, film.get("caption_pages", {}).get(ident)))
            if index + 1 < len(original["lines"]):
                pos += round(FPS * REPLY.get(n, .32))
        frames = max(math.ceil(original["minimum"] * FPS), pos + math.ceil(FPS * TAIL.get(n, .66)))
        shots.append({**original, "start_frame": cursor, "frames": frames, "duration": frames/FPS,
                      "lines": lines, "cues": cues})
        cursor += frames
    return dict(title=film["title"], fps=FPS, render_size=[1920,1080], shots=shots, total_frames=cursor,
                audio_source=SOURCE, pending_audio=pending), clips


def build(destination, partial=False):
    destination.mkdir(parents=True, exist_ok=True)
    film = read_film(5)
    episode, clips = arrange(film, source_takes(film), partial)
    if partial and (destination / "soundtrack.wav").exists():
        raise ValueError("A finished soundtrack is already staged. Use the complete build.")
    if not partial:
        mix = np.zeros((round(episode["total_frames"] * RATE / FPS), 2), np.float32)
        for onset, signal in clips:
            score.add(mix, signal, onset, 1.12)
        mix_remake_score(mix, episode["shots"], FPS)
        score.write_wav(destination / "soundtrack.wav", mix)
        captions = []
        for shot in episode["shots"]:
            offset = shot["start_frame"] / FPS
            for cue in shot["cues"]:
                timing = f"{stamp(offset+cue['start'])} --> {stamp(offset+cue['end'])}"
                captions.append(f"{len(captions)+1}\n{timing}\n{cue['speaker']}　{cue['text']}")
        (destination / "story5.srt").write_text("\n\n".join(captions) + "\n", encoding="utf-8")
    write_json(destination / "episode.json", episode)
    print(f"{len(clips)}/62 lines, {len(episode['shots'])} cuts, {episode['total_frames']/FPS:.3f} seconds", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--build", type=Path, default=BUILD)
    parser.add_argument("--partial-timing", action="store_true")
    args = parser.parse_args()
    build(args.build, args.partial_timing)
