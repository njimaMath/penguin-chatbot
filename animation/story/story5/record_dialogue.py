"""Record episode five from its reviewed Japanese readings through Poe's ElevenLabs bots."""
import argparse
import asyncio
import importlib.util
import logging
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
BASE = HERE.parents[1]
TAKES = BASE / "voice/story5_eleven"
spec = importlib.util.spec_from_file_location("series_voice", HERE.parent / "story2/dialogue.py")
series = importlib.util.module_from_spec(spec)
spec.loader.exec_module(series)
CAST = {role: (voice, model, register) for role, voice, model, register in series.CAST.values()}
CAST["elder"] = ("George", series.V3, "kind elderly man, resonant low voice")

# Acting notes belong to the v3 prompt, never to the on-screen dialogue.
ACTING = {
    2: "determined, a short upward lift", 3: "puzzled, calling into empty air",
    4: "soft and hungry", 7: "confident reassurance", 10: "questioning, eager",
    11: "thinking aloud, then a quiet realization", 15: "alarmed, trailing off",
    17: "frightened, a catch in the voice", 19: "suddenly hopeful",
    21: "gently questioning", 30: "projecting to a crowd",
    31: "calling urgently and clearly into the distance", 32: "gentle, distant",
    33: "uncertain, quietly", 35: "a small brave yes", 40: "afraid",
    43: "startled, then recognizing an old friend", 44: "shaky with relief",
    45: "surprised discovery", 47: "a short, breathy surprised vowel",
    48: "clear, joyous, welcoming", 49: "gentle, hopeful", 50: "joyful",
    52: "energetic and affectionate",
}


def plan(film):
    for shot in film["shots"]:
        for index, (role, text, reading) in enumerate(shot["lines"]):
            ident = f"{shot['shot']:02d}_{index+1:02d}_{role}"
            series.validate_hiragana(reading, ident)
            chorus = shot.get("chorus", {})
            performers = chorus["roles"] if chorus.get("line") == index else [role]
            for performer in performers:
                voice, model, register = CAST[performer]
                tags = ", ".join(x for x in (register, ACTING.get(shot["shot"])) if x)
                yield dict(id=f"{ident}__{performer}" if len(performers) > 1 else ident,
                           line_id=ident, performer=performer, text=text, reading=reading,
                           voice=voice, model=model, provider="ElevenCreative" if performer=="penguin" else "Poe",
                           prompt=f"[{tags}] {reading}" if model==series.V3 else reading)


async def record(only):
    import httpx
    TAKES.mkdir(exist_ok=True)
    manifest = TAKES / "poe.json"
    records = series.read_json(manifest) if manifest.exists() else {}
    lines = [line for line in plan(series.read_json(HERE / "film.json")) if line["provider"]=="Poe"]
    if only:
        if set(only) - {line["id"] for line in lines}:
            raise ValueError("Unknown recording identifier")
        lines = [line for line in lines if line["id"] in only]
    key = series.read_api_key()
    if not key:
        raise SystemExit("Poe key is not configured")
    guard = asyncio.Semaphore(3)
    async with httpx.AsyncClient(timeout=httpx.Timeout(180, connect=18)) as client:
        async def one(line):
            ident = line["id"]
            path = TAKES / f"{ident}.mp3"
            if ident in records:
                rec = records[ident]
                chosen = TAKES / rec["file"]
                if not (chosen.is_file() and series.digest(chosen)==rec["sha256"] and
                        rec.get("base_prompt", rec["prompt"])==line["prompt"] and
                        all(rec[k]==line[k] for k in ("voice","model","reading"))):
                    raise ValueError(f"Changed recording: {ident}")
                return
            if path.exists():
                raise FileExistsError(f"Unlisted recording: {ident}")
            async with guard:
                print(f"Recording {ident} via {line['model']} ({line['voice']})",flush=True)
                try:
                    await series.poe_take(client,key,line["model"],line["voice"],line["prompt"],path)
                except Exception as exc:
                    status=getattr(getattr(exc,"response",None),"status_code",None)
                    raise RuntimeError(f"{ident}: {type(exc).__name__} (HTTP {status})") from None
                records[ident] = {**line, "file":path.name,"sha256":series.digest(path)}
                series.save_json(manifest,records)
                print(f"Saved {ident}: {path.stat().st_size} bytes",flush=True)
        await asyncio.gather(*(one(line) for line in lines))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    logging.disable(logging.CRITICAL)
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--only",nargs="+")
    args=parser.parse_args()
    asyncio.run(record(args.only))
