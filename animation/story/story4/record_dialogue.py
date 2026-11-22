"""Record the episode-four cast through the series' ElevenLabs Poe bots."""
from __future__ import annotations

import argparse
import asyncio
import importlib.util
import json
import logging
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
TAKES = ROOT / "voice" / "story4"
spec = importlib.util.spec_from_file_location("poe_cast", HERE.parent / "story2/dialogue.py")
poe_cast = importlib.util.module_from_spec(spec)
spec.loader.exec_module(poe_cast)

CAST = {role: (voice, model, timbre) for role, voice, model, timbre in poe_cast.CAST.values()}
CAST["elder"] = ("George", poe_cast.V3, "elderly gentle Japanese village elder, resonant low voice")
DIRECTION = {
    "01_01_rabbit": "welcomes a friend, fond of the lantern ritual",
    "02_01_chick": "quick delighted discovery, then a small puzzled pause",
    "03_01_elder": "grandfatherly pride, amused confidence",
    "04_01_rabbit": "a quiet aside, worried",
    "06_01_elder": "explains the game carefully, with a pause between the two possibilities",
    "07_01_elder": "measured explanation building to cheerful reassurance",
    "07_02_bear": "an easy good-natured reply",
    "09_01_chick": "invites friends to play, then misses an absent friend",
    "10_01_chick": "reassures herself, with innocent optimism",
    "11_01_frog": "quiet rueful surprise",
    "12_01_bear": "starts proudly and stops short, startled by the empty board",
    "13_01_chick": "uneasy, watching the single branch",
    "14_01_rabbit": "breath catches, watching the lights go dark",
    "15_01_chick": "spots a light still burning, surprised",
    "18_01_chick": "works the algebra aloud, growing certain; carefully enunciate the numbers",
    "21_01_rabbit": "an anxious question, unhurried",
    "22_01_elder": "one low, quiet syllabic utterance of dismay",
    "23_01_chick": "brings up a serious question with curiosity",
    "25_01_bear": "recognizes an old mistake; speaks the number clearly",
    "26_01_elder": "humbles himself and asks for help",
    "28_01_frog": "a practical suggestion",
    "28_02_bear": "brisk cheerful gardening joke",
    "30_01_chick": "pleased to find two answers; carefully enunciates the fraction",
    "30_02_chick": "a short puzzled question addressed to a friend",
    "32_01_rabbit": "relieved, with a moment of doubt",
    "34_01_rabbit": "with quiet gratitude",
    "35_01_elder": "speaks softly, with a smile after the pause",
    "36_01_chick": "gentle and worried, saving a light for a friend",
    "36_02_frog": "a quiet, reassuring recollection",
    "40_01_blue_bird": "lost among the clouds, then a clear gentle preview announcement",
    "40_02_chick": "happily",
}


def plan():
    rows = []
    film = poe_cast.read_json(HERE / "film.json")
    for shot in film["shots"]:
        for index, (role, text, reading) in enumerate(shot["lines"], 1):
            if role == "penguin" or not reading:
                continue
            key = f"{shot['shot']:02d}_{index:02d}_{role}"
            poe_cast.validate_hiragana(reading, key)
            voice, model, timbre = CAST[role]
            direction = DIRECTION[key]
            # Keep performance notes away from the spoken text for Turbo.
            prompt = reading
            if model == poe_cast.V3:
                prompt = f"[{timbre}, {direction}] {reading}"
            rows.append(dict(id=key, role=role, text=text, speech_text=reading, direction=direction,
                             prompt=prompt, model=model, voice=voice, provider="Poe"))
    if set(DIRECTION) != {row["id"] for row in rows}:
        raise ValueError("Check the script line IDs against the performance notes")
    return rows


async def record(rows):
    import httpx

    TAKES.mkdir(exist_ok=True)
    manifest = TAKES / "manifest.poe.json"
    records = poe_cast.read_json(manifest) if manifest.exists() else {}
    key = poe_cast.read_api_key()
    if not key:
        raise SystemExit("Poe credential unavailable")
    queue = asyncio.Queue()
    for row in rows:
        ident = row["id"]
        if ident in records:
            prior = records[ident]
            source = TAKES / prior["file"]
            # Selected pickups can have new punctuation, acting directions or
            # surrounding context. Their source prompt and edit live with the take.
            fields = ("id", "role", "text", "speech_text", "model", "voice", "provider")
            if (any(prior[field] != row[field] for field in fields)
                    or prior["sha256"] != poe_cast.digest(source)):
                raise ValueError(f"Existing take does not match: {ident}")
        else:
            queue.put_nowait(row)
    errors = []
    async with httpx.AsyncClient(timeout=httpx.Timeout(200, connect=20)) as client:
        async def worker():
            while not queue.empty() and not errors:
                row = queue.get_nowait()
                ident = row["id"]
                dest = TAKES / f"{ident}.mp3"
                if dest.exists():
                    raise FileExistsError(f"Existing unindexed recording: {ident}")
                print(f"Recording {ident} ({row['voice']})", flush=True)
                try:
                    await poe_cast.poe_take(client, key, row["model"], row["voice"], row["prompt"], dest)
                except Exception as exc:
                    status = getattr(getattr(exc, "response", None), "status_code", None)
                    errors.append(f"{ident}: {type(exc).__name__} HTTP {status}")
                    break
                records[ident] = dict(**row, file=dest.name, sha256=poe_cast.digest(dest))
                poe_cast.save_json(manifest, dict(sorted(records.items())))
                print(f"Saved {ident}", flush=True)
        await asyncio.gather(*(worker() for _ in range(min(3, queue.qsize()))))
        if errors:
            raise SystemExit("\n".join(errors))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    logging.disable(logging.CRITICAL)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--record", action="store_true")
    parser.add_argument("--only", nargs="+")
    options = parser.parse_args()
    rows = plan()
    if options.only:
        if set(options.only) - {row["id"] for row in rows}:
            parser.error("unknown dialogue ID")
        rows = [row for row in rows if row["id"] in options.only]
    if options.record:
        asyncio.run(record(rows))
    else:
        print(json.dumps(rows, ensure_ascii=False))
