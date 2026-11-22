"""Record and verify the ElevenLabs cast for the series finale."""
import argparse
import asyncio
from importlib.util import module_from_spec, spec_from_file_location
import json
import logging
from pathlib import Path
import re
import sys

HERE = Path(__file__).resolve().parent
BASE = HERE.parents[1]
TAKES = BASE / "voice" / "story6_eleven"
MIX_BUILD = BASE / "output" / ".story6-ending-audio"
spec = spec_from_file_location("story2_dialogue", HERE.parent / "story2" / "dialogue.py")
series = module_from_spec(spec)
spec.loader.exec_module(series)
CAST = {role: (name, voice, model, direction)
        for name, (role, voice, model, direction) in series.CAST.items()}
GROUPS = {"children": ("chick", "blue_bird", "rabbit"),
          "chorus": ("chick", "rabbit", "frog", "bear", "blue_bird", "penguin")}
DIRECTION = {
    2: "happily leading a group of children", 3: "startled, a small reaction",
    6: "calling down from overhead", 9: "frustrated", 11: "calling from far away",
    19: "urgent and clear; alert, with the four directions distinct",
    20: "bright, proud", 21: "calling urgently to the little rabbits",
    22: "calling urgently", 24: "alarmed, then dismayed",
    25: "gently reassuring, brave despite trembling",
    26: "determined, leaping", 27: "strained but pleased", 28: "warm, breathless",
    30: "a sneeze, then a warm self-deprecating joke", 32: "delighted to be included",
    33: "softly curious", 34: "quietly delighted", 36: "gentle, hopeful",
    37: "thoughtful, then quietly triumphant", 38: "warm, sincere",
    40: "a brief, surprised comic exclamation", 44: "warm goodbye to the audience",
}


def performances(film):
    for shot in film["shots"]:
        for index, (role, subtitle, reading) in enumerate(shot["lines"], 1):
            if not reading:
                continue
            ident = f"{shot['shot']:02d}_{index:02d}_{role}"
            if re.search(r"[^ぁ-ゖー、。！？…・「」『』〜～（）!?,.\s]", reading):
                raise ValueError(f"Unexpected reading characters at {ident}")
            for performer in GROUPS.get(role, (role,)):
                _, voice, model, timbre = CAST[performer]
                stem = f"{ident}_{performer}" if performer != role else ident
                acting = ("a little bunny replying with the group, bright and youthful"
                          if role == "children" else DIRECTION.get(shot["shot"], ""))
                tag = ", ".join(filter(None, (timbre, acting)))
                prompt = (f"[{tag}] {reading}" if model == series.V3 else reading)
                yield dict(id=stem, line_id=ident, performer=performer, voice=voice, model=model,
                           text=subtitle, reading=reading, prompt=prompt)


async def record(items):
    import httpx
    TAKES.mkdir(parents=True, exist_ok=True)
    manifest = TAKES / "poe-sources.json"
    cache = series.read_json(manifest) if manifest.exists() else {}
    key = series.read_api_key()
    if not key:
        raise SystemExit("Missing POE_API_KEY")
    # Keep only a couple of audio renders in flight. An aborted run retains
    # each successful take with its reading and checksum for the next run.
    slots = asyncio.Semaphore(2)
    failed = asyncio.Event()
    async with httpx.AsyncClient(timeout=httpx.Timeout(150, connect=12)) as client:
        async def one(item):
            ident = item["id"]
            if ident in cache:
                old = cache[ident]
                fields = [k for k in item if k != "prompt" or not old.get("context_take")]
                if any(old.get(k) != item[k] for k in fields) or series.digest(BASE / old["file"]) != old["sha256"]:
                    raise ValueError(f"Conflicting saved take for {ident}")
                return
            async with slots:
                if failed.is_set():
                    return
                path = TAKES / f"{ident}.mp3"
                if path.exists():
                    raise ValueError(f"Take exists without provenance for {ident}")
                print(f"Recording {ident} with {item['voice']}", flush=True)
                try:
                    await series.poe_take(client, key, item["model"], item["voice"], item["prompt"], path)
                except Exception as exc:
                    failed.set()
                    status = getattr(getattr(exc, "response", None), "status_code", None)
                    kind = type(exc).__name__
                    print(f"{ident}: {kind}, HTTP {status}", flush=True)
                    return
                cache[ident] = dict(**item, file=path.relative_to(BASE).as_posix(),
                                    sha256=series.digest(path), provider="Poe")
                series.save_json(manifest, cache)
                print(f"Saved {ident}", flush=True)
        await asyncio.gather(*(one(item) for item in items if item["performer"] != "penguin"))
    if failed.is_set():
        raise SystemExit("At least one Poe request failed")


def checked_requests(film, items):
    poe_sources = series.read_json(TAKES / "poe-sources.json")
    pii_sources = series.read_json(TAKES / "penguin-sources.json")
    by_line = {}
    for item in items:
        stem = item["id"]
        pii = item["performer"] == "penguin"
        source = (pii_sources if pii else poe_sources)[stem]
        path = TAKES / f"{stem}.mp3" if pii else BASE / source["file"]
        if any(source[key] != item[key] for key in ("reading", "voice", "model")):
            raise ValueError(f"Incorrect approved voice, model or reading for {stem}")
        if pii and (source["voice_id"] != "EXAVITQu4vr4xnSDxMaL" or not source["generation_id"]):
            raise ValueError(f"Invalid ElevenCreative provenance for {stem}")
        if not pii and (source["provider"] != "Poe" or source["text"] != item["text"]):
            raise ValueError(f"Invalid Poe provenance for {stem}")
        if series.digest(path) != source["sha256"]:
            raise ValueError(f"Modified recording for {stem}")
        trace = dict(id=stem, file=path.relative_to(BASE).as_posix(), performer=item["performer"],
                     voice=item["voice"], model=item["model"], sha256=source["sha256"],
                     provider="ElevenCreative" if pii else "Poe")
        if pii:
            trace.update(generation_id=source["generation_id"], voice_id=source["voice_id"])
        by_line.setdefault(item["line_id"], []).append(dict(path=str(path), recording=trace))
    requests = []
    for shot in film["shots"]:
        group = []
        for i, (role, subtitle, reading) in enumerate(shot["lines"], 1):
            ident = f"{shot['shot']:02d}_{i:02d}_{role}"
            group.append((ident, role, subtitle, reading, by_line.pop(ident) if reading else []))
        requests.append(group)
    if by_line:
        raise ValueError("Unmapped recordings")
    return requests


def mix(film, takes, build=MIX_BUILD):
    sys.path.insert(0, str(BASE / "browser"))
    from film_audio import build_audio
    build.mkdir(parents=True, exist_ok=True)
    film["audio_source"] = "ElevenLabs · ElevenCreative Sarah v4 / Poe v3 and Turbo v2.5"
    for shot in film["shots"]:
        shot.pop("voice_pauses", None)  # A splice in the retired local take.
    build_audio(6, film, build, checked_requests(film, takes))


def eleven_build(*, requests_only=False, build=MIX_BUILD):
    film = series.read_json(HERE / "film.json")
    takes = list(performances(film))
    if not requests_only:
        mix(film, takes, build)
        return
    build.mkdir(parents=True, exist_ok=True)
    approved = {}
    for name in ("poe-sources.json", "penguin-sources.json"):
        path = TAKES / name
        if path.is_file():
            approved.update(series.read_json(path))
    pending = []
    for take in takes:
        stem = take["id"]
        saved = approved.get(stem, {})
        path = BASE / saved["file"] if "file" in saved else TAKES / f"{stem}.mp3"
        if (not path.is_file() or saved.get("reading") != take["reading"]
                or saved.get("model") != take["model"] or saved.get("voice") != take["voice"]
                or series.digest(path) != saved.get("sha256")):
            pending.append(take)
    series.save_json(build / "voice-requests.json", pending)
    print(f"Story 6: {len(pending)} missing ElevenLabs performances", flush=True)


if __name__ == "__main__":
    logging.disable(logging.CRITICAL)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--record", action="store_true")
    parser.add_argument("--mix", action="store_true")
    parser.add_argument("--only", nargs="+")
    args = parser.parse_args()
    film = series.read_json(HERE / "film.json")
    takes = list(performances(film))
    if args.only:
        takes = [take for take in takes if take["id"] in args.only]
        if {take["id"] for take in takes} != set(args.only):
            parser.error("Unknown performance ID")
    print(f"{len(takes)} individual performances", flush=True)
    if args.record:
        asyncio.run(record(takes))
    if args.mix:
        if args.only:
            parser.error("A full set of recordings is required for --mix")
        mix(film, takes)
