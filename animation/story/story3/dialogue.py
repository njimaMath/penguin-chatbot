"""Validate the episodic readings and record the established Poe cast."""
from __future__ import annotations

import argparse
import asyncio
import importlib.util
import logging
from pathlib import Path
import re
import sys

HERE = Path(__file__).resolve().parent
BASE = HERE.parents[1]
TAKES = BASE / "voice/story3"
BUILD = BASE / "output/.story3-build"
voice_tools_spec = importlib.util.spec_from_file_location(
    "story2_voice_tools", HERE.parent / "story2/dialogue.py"
)
voice_tools = importlib.util.module_from_spec(voice_tools_spec)
voice_tools_spec.loader.exec_module(voice_tools)
V3, TURBO, CREATIVE = voice_tools.V3, voice_tools.TURBO, voice_tools.CREATIVE
digest, read_json, save_json = voice_tools.digest, voice_tools.read_json, voice_tools.save_json
CAST = {
    **voice_tools.CAST,
    "ケロママ": ("frog_mom", "Aki - Soft and Calm", CREATIVE, "a gentle, calm mother"),
}
VOICE_IDS = {"penguin": "EXAVITQu4vr4xnSDxMaL", "frog_mom": "WMgOZbpTeDXopZbv3Zdz"}
SPEECH = re.compile(r"(" + "|".join(sorted(CAST, key=len, reverse=True)) + r")(?:（[^）]*）)?「(.*?)」")

# The keys are the original lines in the storyboard. Bind each edit to its cut
# and its original wording so that a later source edit is caught before recording.
SCRIPT_EDITS = {
    ("24.1", "どの積み木も、2ルートn分の1より高い。最初のN個を足すと、ルートNの半分より大きい。Nを大きくすれば、どこまでも大きくなる"):
        "どの積み木も、2ルートn分の1以上の高さがある。最初のN個を足すと、少なくともルートNの半分になる。Nを大きくすれば、どこまでも大きくなる",
    ("40.2", 'そっちの向きには、"独立"という条件が要る。家に帰る出来事どうしは、独立じゃない。帰ったばかりなら、家の近くにいるからな'):
        "独立なら、そっちの向きも成り立つ。家に帰る出来事どうしは、独立じゃない。2歩目に帰ったとすると、4歩目に家にいる確率は2分の1。何も知らないときは、16分の6だ",
    ("43.1", "1次元でさえ、2n歩たってもまだ帰っていない確率は、さっきのルートパイエヌ分の1と同じ。平均の時間は、その合計だから、また無限大。2次元は、もっと遅い"):
        "1次元でさえ、2n歩たってもまだ帰っていない確率は、その歩数で原点にいる確率と同じ。だいたいルートパイエヌ分の1だ。平均の時間は、その合計だから、また無限大。2次元は、もっと遅い",
}


def episode():
    readings = {}
    for row in (HERE / "readings.tsv").read_text(encoding="utf-8-sig").splitlines():
        if row and not row.startswith("#"):
            key, speaker, display, reading, direction = row.split("\t")
            if key in readings:
                raise ValueError(f"Duplicate reading {key}")
            readings[key] = (speaker, display, reading, direction)
    shots = []
    for row in (HERE / "story3.txt").read_text(encoding="utf-8-sig").splitlines():
        if not re.match(r"^\|\s*\d+\s*\|", row):
            continue
        number, length, scene, sound = (col.strip() for col in row.strip("|").split("|"))
        shot = int(number)
        entries = []
        for index, (speaker, text) in enumerate(SPEECH.findall(sound), 1):
            key = f"{shot:02d}.{index}"
            text = text.replace("**", "")
            text = SCRIPT_EDITS.get((key, text), text)
            name, display, reading, direction = readings.pop(key)
            if (name, display) != (speaker, text):
                raise ValueError(f"Storyboard and reading disagree at {key}: {text}")
            role, voice, model, timbre = CAST[speaker]
            voice_tools.validate_hiragana(reading, key)
            tag = ", ".join(value for value in (timbre, direction) if value)
            entries.append(dict(id=f"{shot:02d}_{index:02d}_{role}", character=role, speaker=name,
                                text=text, speech_text=reading, direction=direction, voice=voice,
                                model=model, tag=tag))
        shots.append(dict(shot=shot, minimum=int(length), scene=scene, entries=entries))
    if readings or [shot["shot"] for shot in shots] != list(range(1, 55)):
        raise ValueError("Check all 54 storyboard rows and reading IDs")
    return shots


def sources():
    path = TAKES / "manifest.json"
    return read_json(path) if path.is_file() else {}


def check_take(line, take):
    path = voice_tools.check_take(line, take)
    if take["model"] != line["model"]:
        raise ValueError(f"Unexpected recording model: {line['id']}")
    if line["model"] == CREATIVE and (
        take.get("voice_id") != VOICE_IDS[line["character"]]
        or take.get("provider") != "ElevenCreative"
    ):
        raise ValueError(f"Unexpected ElevenCreative recording voice: {line['id']}")
    return path


def prompt_for(line):
    return line["speech_text"]


def recording_record(line, path, prompt, provider):
    record = dict(file=path.relative_to(BASE).as_posix(), sha256=digest(path),
                  text=line["text"], reading=line["speech_text"], voice=line["voice"],
                  model=line["model"], provider=provider, prompt=prompt)
    if provider == "ElevenCreative":
        record["voice_id"] = VOICE_IDS[line["character"]]
    return record


async def record_poe(lines):
    import httpx

    destination = TAKES / "japanese-poe"
    destination.mkdir(parents=True, exist_ok=True)
    manifest = destination / "manifest.json"
    cache = read_json(manifest) if manifest.is_file() else {}
    earlier = sources()
    missing = []
    for line in lines:
        if line["model"] == CREATIVE:
            continue
        ident = line["id"]
        if ident in cache:
            check_take(line, cache[ident])
            if cache[ident]["prompt"] != prompt_for(line):
                raise ValueError(f"Cached take does not use the reviewed Japanese-only prompt: {ident}")
            continue
        if ident in earlier and earlier[ident]["prompt"] == prompt_for(line):
            check_take(line, earlier[ident])
            cache[ident] = earlier[ident]
        else:
            missing.append(line)
    save_json(manifest, cache)
    if not missing:
        return
    key = voice_tools.read_api_key()
    if not key:
        raise SystemExit("POE_API_KEY is not configured")
    async with httpx.AsyncClient(timeout=httpx.Timeout(180, connect=18)) as client:
        for line in missing:
            ident = line["id"]
            path = destination / f"{ident}.mp3"
            prompt = prompt_for(line)
            if path.exists():
                raise FileExistsError(f"Review unlisted existing take first: {ident}")
            print(f"Recording {ident} / {line['voice']} / {line['model']}", flush=True)
            try:
                await voice_tools.poe_take(client, key, line["model"], line["voice"], prompt, path)
            except Exception as exc:
                status = getattr(getattr(exc, "response", None), "status_code", None)
                raise SystemExit(f"{ident}: {type(exc).__name__}, HTTP {status}; generation stopped") from None
            cache[ident] = recording_record(line, path, prompt, "Poe")
            save_json(manifest, cache)
            print(f"Saved {ident}", flush=True)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    logging.disable(logging.CRITICAL)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--record-poe", action="store_true")
    parser.add_argument("--only", nargs="+", help="Record these line IDs")
    parser.add_argument("--creative-plan", action="store_true",
                        help="Print the reviewed ElevenCreative lines as JSON")
    args = parser.parse_args()
    shots = episode()
    lines = [entry for shot in shots for entry in shot["entries"]]
    if args.only:
        if set(args.only) - {line["id"] for line in lines}:
            parser.error("--only contains an unknown recording ID")
        lines = [line for line in lines if line["id"] in args.only]
    if args.creative_plan:
        import json
        print(json.dumps([
            dict(id=line["id"], reading=line["speech_text"], voice_id=VOICE_IDS[line["character"]],
                 prompt=prompt_for(line))
            for line in lines if line["model"] == CREATIVE
        ], ensure_ascii=False))
    else:
        seconds = sum(shot["minimum"] for shot in shots)
        print(f"{len(shots)} cuts, {len(lines)} spoken lines, {seconds} seconds before voice timing", flush=True)
        if args.record_poe:
            asyncio.run(record_poe(lines))
