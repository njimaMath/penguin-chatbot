"""Read the storyboard, check the cast and readings, and record episode two."""
from __future__ import annotations

import argparse
import asyncio
from contextlib import aclosing
import hashlib
import json
import logging
from pathlib import Path
import re
import sys

HERE = Path(__file__).resolve().parent
BASE = HERE.parents[1]
TAKES = BASE / "voice/story2"
BUILD = BASE / "output/.story2-build"
sys.path.insert(0, str(BASE / "voice"))
from episode1_voice import read_api_key, validate_hiragana
from poe_tts import download_audio, quiet_sdk_error

V3 = "ElevenLabs-v3"
TURBO = "ElevenLabs-v2.5-Turbo"
CREATIVE = "eleven_v4"
CAST = {
    "ゴロー": ("bear", "James", V3, "warm middle-aged man"),
    "ピヨ": ("chick", "Kuon", V3, "very high-pitched, chirpy"),
    "ルリ": ("blue_bird", "Hope", V3, "bright, clear high voice"),
    "ケロ": ("frog", "Bill", TURBO, ""),
    "ミミ": ("rabbit", "River", TURBO, ""),
    "ピー": ("penguin", "Sarah", CREATIVE, "quiet, androgynous, unhurried with a soft falling cadence"),
}
SPEECH = re.compile(r"(ゴロー|ピヨ|ルリ|ケロ|ミミ|ピー)(?:（[^）]*）)?「(.*?)」")


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def episode():
    readings = {}
    for row in (HERE / "readings.tsv").read_text(encoding="utf-8").splitlines():
        if row and not row.startswith("#"):
            key, speaker, display, reading, direction = row.split("\t")
            if key in readings:
                raise ValueError(f"Duplicate reading {key}")
            readings[key] = (speaker, display, reading, direction)
    shots = []
    source = (HERE / "story2.txt").read_text(encoding="utf-8-sig")
    for row in source.splitlines():
        if not re.match(r"^\|\s*\d+\s*\|", row):
            continue
        number, length, scene, sound = (col.strip() for col in row.strip("|").split("|"))
        shot = int(number)
        entries = []
        for n, (speaker, text) in enumerate(SPEECH.findall(sound), 1):
            text = text.replace("**", "")
            key = f"{shot:02d}.{n}"
            name, original, reading, direction = readings.pop(key)
            if (name, original) != (speaker, text):
                raise ValueError(f"Storyboard and reading disagree at {key}: {text}")
            role, voice, model, timbre = CAST[name]
            if reading:
                validate_hiragana(reading, key)
            elif text.strip("…"):
                raise ValueError(f"Empty reading at {key}")
            tag = ", ".join(s for s in (timbre, direction) if s)
            entries.append(dict(id=f"{shot:02d}_{n:02d}_{role}", character=role, speaker=name,
                                text=text, speech_text=reading, direction=direction, voice=voice,
                                model=model, tag=tag))
        shots.append(dict(shot=shot, minimum=int(length), scene=scene, entries=entries))
    if readings or [s["shot"] for s in shots] != list(range(1, 59)):
        raise ValueError("Check all 58 storyboard rows and reading IDs")
    return shots


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def save_json(path, data):
    temp = path.with_suffix(".tmp.json")
    temp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temp.replace(path)


def sources():
    path = TAKES / "manifest.json"
    return read_json(path) if path.is_file() else {}


def adopt(entries, line, path, model, prompt, *, origin="Poe"):
    record = dict(file=path.relative_to(BASE).as_posix(), sha256=digest(path),
                  text=line["text"], reading=line["speech_text"], voice=line["voice"],
                  model=model, provider=origin, prompt=prompt)
    if origin == "ElevenCreative":
        record["voice_id"] = "EXAVITQu4vr4xnSDxMaL"
    entries[line["id"]] = record
    save_json(TAKES / "manifest.json", entries)


def check_take(line, take):
    path = BASE / take["file"]
    if (take["text"] != line["text"] or take["reading"] != line["speech_text"]
            or take["voice"] != line["voice"] or digest(path) != take["sha256"]):
        raise ValueError(f"Recording or reading mismatch: {line['id']}")
    return path


async def poe_take(client, key, model, voice, prompt, dest):
    import fastapi_poe as poe
    parameters = {"voice_1": voice} if model == V3 else {}
    message = prompt if model == V3 else f"{prompt} --voice {voice}"
    query = poe.QueryRequest(version="1.2", type="query", user_id="", conversation_id="",
                             message_id="", query=[poe.ProtocolMessage(
                                 role="user", content=message, parameters=parameters)])
    async with aclosing(poe.stream_request(query, bot_name=model, api_key=key, session=client,
                                           num_tries=1, on_error=quiet_sdk_error)) as stream:
        async for part in stream:
            if part.attachment and part.attachment.content_type.lower().startswith("audio/"):
                await download_audio(part.attachment.url, dest)
                return
    raise RuntimeError("No audio attachment")


async def record(lines, only):
    import httpx
    TAKES.mkdir(exist_ok=True)
    cache = sources()
    key = read_api_key()
    if not key:
        raise SystemExit("POE_API_KEY is not configured")
    async with httpx.AsyncClient(timeout=httpx.Timeout(180, connect=15)) as client:
        for line in lines:
            ident, role, model = line["id"], line["character"], line["model"]
            if not line["speech_text"] or (only and ident not in only):
                continue
            if role == "penguin":
                continue
            if ident in cache and (cache[ident]["text"], cache[ident]["reading"]) == (
                line["text"], line["speech_text"]
            ):
                check_take(line, cache[ident])
                if cache[ident]["model"] != model:
                    raise ValueError(f"Different approved model already present: {ident}")
                continue
            if ident == "58_02_chick":
                old = BASE / "voice/story1_poe_v3"
                source = read_json(old / "manifest.json")["entries"]["51_02_chick"]
                path = old / source["file"]
                if source["reading"] != line["speech_text"] or digest(path) != source["sha256"]:
                    raise ValueError("Preview signoff no longer matches episode one")
                adopt(cache, line, path, model, source["prompt"])
                print(f"Reused series signoff {ident}", flush=True)
                continue
            prompt = line["speech_text"] if model == TURBO else f'[{line["tag"]}] {line["speech_text"]}'
            fingerprint = hashlib.sha256("\0".join((line["voice"], model, prompt)).encode()).hexdigest()[:12]
            path = TAKES / f"{role}-{fingerprint}.mp3"
            if not path.is_file():
                print(f"Recording {ident} / {line['voice']} / {model}", flush=True)
                try:
                    await poe_take(client, key, model, line["voice"], prompt, path)
                except Exception as exc:
                    status = getattr(getattr(exc, "response", None), "status_code", None)
                    raise SystemExit(f"{ident}: {type(exc).__name__}, HTTP {status}; generation stopped") from None
            adopt(cache, line, path, model, prompt)
            print(f"Saved {ident}", flush=True)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    logging.disable(logging.CRITICAL)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--record-poe", action="store_true")
    parser.add_argument("--only", nargs="+", help="Record these line IDs")
    args = parser.parse_args()
    rows = episode()
    lines = [entry for shot in rows for entry in shot["entries"]]
    print(f"{len(rows)} cuts, {sum(bool(line['speech_text']) for line in lines)} spoken lines, "
          f"{sum(s['minimum'] for s in rows)} requested seconds before voice timing", flush=True)
    if args.record_poe:
        asyncio.run(record(lines, args.only))
