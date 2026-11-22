"""Render the episode at fixed frame times with Playwright and encode a staged MP4."""

from __future__ import annotations

import argparse
import asyncio
import base64
import hashlib
import json
import mimetypes
from pathlib import Path
from urllib.parse import unquote, urlsplit

import imageio_ffmpeg
from playwright.async_api import async_playwright
from series_build import require_same_audio, stage_series_inputs
from series5_build import stage_inputs as stage_five_inputs, validate_locked_tracks


BASE = Path(__file__).resolve().parents[1]
STAGE = BASE / "output" / ".story1-build"
ORIGIN = "http://story1.local"
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
EPISODES = {
    1: (51, "第1話「ランダムってなんですか？」"),
    2: (58, "第2話「クマのはちみつ必勝法」"),
    3: (54, "第3話「カエルは、おうちにかえる」"),
    4: (40, "第4話「うさぎはふえる？ きえる？」"),
    5: (52, "第5話「青い鳥は、かえれない」"),
    6: (44, "第6話「ほとんど確実に、ともだち」"),
}


def asset_files():
    browser = BASE / "browser"
    for path in browser.iterdir():
        if path.is_file() and path.suffix in {".html", ".js", ".png", ".webp", ".json", ".woff2"}:
            yield path
    for folder in (browser / "assets", BASE / "characters", BASE / "production" / "art"):
        if folder.exists():
            yield from (p for p in folder.rglob("*") if p.is_file())


def frame_state(shot, frame, fps):
    t = frame / fps
    active = [line for line in shot["lines"] if line["start"] <= t < line["end"]]
    cue = next((c for c in shot["cues"] if c["start"] <= t < c["end"]), None)
    mouths = {}
    for line in active:
        values = line["mouth"]
        index = int((t - line["start"]) * fps)
        value = values[min(index, len(values) - 1)] if values else 0
        mouths[line["character"]] = value
        for role in line.get("performers", ()):
            mouths[role] = value
        if line["character"] == "chorus":
            for role in ("rabbit", "chick", "frog", "bear", "blue_bird", "penguin"):
                mouths[role] = value
        if line["character"] != "children":
            for role, envelope in line.get("mouth_envelopes", {}).items():
                mouths[role] = envelope[index] if 0 <= index < len(envelope) else 0
    line = None
    if cue:
        line = {**cue, "role": cue["character"]}
    return {"shot": shot["shot"], "t": t, "duration": shot["frames"] / fps,
            "line": line, "mouth": mouths.get(line["role"], 0) if line else 0,
            "mouths": mouths, "lineStarts": [entry["start"] for entry in shot["lines"]],
            "cueTimes": [{k: cue[k] for k in ("start", "end", "text")} for cue in shot["cues"]]}


async def run_encoder(command):
    process = await asyncio.create_subprocess_exec(*command)
    if await process.wait():
        raise RuntimeError(f"FFmpeg failed while writing {command[-1]}")


async def direction_strip(page, shot, fps, timing, dest):
    states = [frame_state(shot, int((shot["frames"] - 1) * p), fps) for p in (.12, .50, .88)]
    pixels = await page.evaluate("""([states, timing]) => {
        const canvas = document.querySelector('canvas');
        const strip = document.createElement('canvas');
        strip.width = 384 * states.length;
        strip.height = 216;
        const ctx = strip.getContext('2d');
        states.forEach((state, i) => {
            window.drawFrame({...state, ...timing});
            ctx.drawImage(canvas, i * 384, 0, 384, 216);
        });
        return strip.toDataURL('image/jpeg', .93).split(',')[1];
    }""", [states, timing])
    dest.write_bytes(base64.b64decode(pixels))


async def render_shot(page, shot, fps, dest, *, later=False, full_hd=False, timing=None):
    pending = dest.with_suffix(".partial.mp4")
    command = [FFMPEG, "-hide_banner", "-loglevel", "error", "-y", "-f", "image2pipe",
               "-framerate", str(fps), "-vcodec", "mjpeg", "-i", "pipe:0", "-an",
               "-vf", "scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709:"
                      "flags=bicubic+accurate_rnd+full_chroma_int,format=yuv420p",
               "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
               "-c:v", "libx264", "-threads", "2" if later else "3",
               "-preset", "veryfast" if later else "slow", "-tune", "animation",
               "-profile:v", "high" if full_hd else "main", "-level:v", "4.0" if full_hd else "3.1",
               "-refs", "3", "-bf", "2", "-maxrate", "18M" if full_hd else "8M",
               "-bufsize", "24M" if full_hd else "8M", "-crf", "19" if full_hd else "24",
               "-video_track_timescale", "24000", str(pending)]
    encoder = await asyncio.create_subprocess_exec(*command, stdin=asyncio.subprocess.PIPE)
    try:
        batch_size = 12 if later else 8
        quality = 0.95 if full_hd else (0.91 if later else 0.96)
        for first in range(0, shot["frames"], batch_size):
            states = [frame_state(shot, n, fps)
                      for n in range(first, min(first + batch_size, shot["frames"]))]
            batch = await page.evaluate("""([states, quality, timing]) => {
                const canvas = document.querySelector('canvas');
                return states.map(state => {
                    window.drawFrame(timing ? {...state, ...timing} : state);
                    return canvas.toDataURL('image/jpeg', quality).split(',')[1];
                });
            }""", [states, quality, timing])
            for frame in batch:
                encoder.stdin.write(base64.b64decode(frame, validate=True))
            await encoder.stdin.drain()
        encoder.stdin.close()
        if await encoder.wait():
            raise RuntimeError(f"Encoding shot {shot['shot']} failed")
        pending.replace(dest)
    finally:
        if encoder.returncode is None:
            encoder.kill()
            await encoder.wait()
        pending.unlink(missing_ok=True)


async def render(build, jobs, channel, contact, story=1, ready_only=False, cuts=None, remake=False,
                 series_style=False, prepared_six=None):
    series_style = series_style or (story == 5 and build.name == ".story5-series" and not remake)
    boards = {}
    if story == 6:
        from series6_build import stage_inputs as stage_six_inputs
        boards = stage_six_inputs(build) if prepared_six is None else prepared_six
        if not (contact or ready_only or cuts):
            await render(build, jobs, channel, True, story=6, prepared_six=boards)
    if series_style:
        if story not in (4, 5) or remake:
            raise ValueError("The series stage requires episode 4 or 5 and its own staging directory")
        if story == 5:
            reference_movie, boards = stage_five_inputs(build, BASE)
        else:
            stage_series_inputs(build, BASE / "output", FFMPEG)
        if not (contact or ready_only or cuts):
            (build / "qa-ready.sha256").unlink(missing_ok=True)
    episode = json.loads((build / "episode.json").read_text(encoding="utf-8"))
    fps = episode["fps"]
    render_size = tuple(episode.get("render_size", (1280, 720)))
    if render_size not in {(1280, 720), (1920, 1080)}:
        raise ValueError(f"Unsupported animation dimensions: {render_size}")
    full_hd = render_size == (1920, 1080)
    remake = remake or (story == 4 and not series_style and episode.get("edition") == "elevenlabs-remake")
    remake = remake or (story == 5 and not series_style and "ElevenLabs" in episode.get("audio_source", ""))
    if remake and (story not in (4, 5) or not full_hd):
        raise ValueError("The remake stage requires a full-HD episode 4 or 5 timeline")
    shots = episode["shots"]
    count, title = EPISODES[story]
    if [s["shot"] for s in shots] != list(range(1, count + 1)):
        raise ValueError(f"Expected {count} shots in script order")
    if cuts and not all(1 <= cut <= count for cut in cuts):
        raise ValueError(f"Preview cut numbers must be between 1 and {count}")
    inputs = {"/" + p.relative_to(BASE).as_posix(): p for p in asset_files()}
    stage_url = "/browser/stage.html"
    if story > 1:
        source = BASE / "story" / f"story{story}"
        if series_style and story == 5:
            files = list(source.glob("story1-*.*"))
            files.extend(p for p in (source / "series-art").rglob("*") if p.is_file())
            files.extend(p for p in (source / "story1-art").rglob("*") if p.is_file())
            files.append(source / "remake-math.js")
        elif series_style:
            files = [p for p in source.rglob("*") if p.is_file() and
                     p.relative_to(source).parts[0].startswith("series")]
            files.extend([source / "remake-math.js", source / "keyframes" / "notebook.png",
                          source / "keyframes" / "tokens.png", source / "art" / "moon-ridge.png",
                          source / "art" / "cottage.png"])
        else:
            files = [
                *(p for p in source.iterdir() if p.is_file() and p.suffix in {".html", ".js"}),
                *(p for folder in ("keyframes", "art", "remake-art") for p in (source / folder).rglob("*") if p.is_file()),
            ]
        inputs.update({"/" + p.relative_to(BASE).as_posix(): p for p in files})
        math_bundle = Path("math/node_modules/mathjax/es5/tex-svg.js")
        mathjax = build / math_bundle
        if not mathjax.is_file() and story >= 3:
            mathjax = BASE / "output" / ".story2-build" / math_bundle
        if not mathjax.is_file():
            raise FileNotFoundError(f"MathJax bundle missing: {build / math_bundle}")
        inputs["/mathjax/tex-svg.js"] = mathjax
        stage_url = f"/story/story{story}/stage.html"
        if story >= 4:
            inputs["/film.json"] = source / "film.json"
            if not series_style:
                inputs["/film-art.js"] = source / "film-art.js"
            stage_url = "/browser/film-stage.html"
            title = episode["title"]
        if series_style:
            stage_url = "/story/story5/story1-stage.html" if story == 5 else "/story/story4/series-stage.html"
            if stage_url not in inputs:
                raise FileNotFoundError(source / "series-stage.html")
            inputs["/episode.json"] = build / "episode.json"
        if remake:
            stage_url = f"/story/story{story}/remake-stage.html"
            if stage_url not in inputs:
                raise FileNotFoundError(source / "remake-stage.html")
            if story == 5:
                title = EPISODES[5][1]
            if story == 4:
                import runpy
                flashback = "story/story2/keyframes/c018-020_jar-mountain.png"
                inputs["/" + flashback] = BASE / flashback
                prepare = runpy.run_path(str(source / "motion_atlas.py"))["prepare"]
                inputs.update(prepare(source, build, FFMPEG))
    fingerprint = hashlib.sha256(Path(__file__).read_bytes())
    for name, path in sorted(inputs.items()):
        fingerprint.update(name.encode() + path.read_bytes())
    fingerprint.update(repr((fps, render_size, stage_url)).encode())
    cut_dir = build / "cuts"
    cut_dir.mkdir(exist_ok=True)
    queue = asyncio.Queue()
    outputs = []
    for shot in shots:
        if cuts and shot["shot"] not in cuts:
            continue
        if shot["shot"] in boards:
            outputs.append(boards[shot["shot"]])
            continue
        key = fingerprint.copy()
        # Local animation can be reused when an earlier edit shifts the whole shot.
        local = {k: shot[k] for k in ("shot", "frames", "duration", "lines", "cues")}
        key.update(json.dumps(local, ensure_ascii=False, sort_keys=True).encode())
        path = cut_dir / f"{shot['shot']:02d}-{key.hexdigest()[:16]}.mp4"
        outputs.append(path)
        if ready_only and any(line.get("performance") == "layout" for line in shot["lines"]):
            continue
        if contact or not path.is_file():
            queue.put_nowait((shot, path))

    if series_style and story == 5 and not cuts:
        # This records the precise sources of the mixed original/new edit.
        (build / "shot-files.json").write_text(json.dumps(
            {s["shot"]: p.name for s, p in zip(shots, outputs, strict=True)}, indent=2), "utf-8")

    async with async_playwright() as pw:
        if story == 6 and channel is None and not Path(pw.chromium.executable_path).is_file():
            channel = "chrome"
        browser = await pw.chromium.launch(channel=channel, headless=True)
        context = await browser.new_context(viewport={"width": 1280, "height": 720},
                                            device_scale_factor=1, locale="ja-JP")

        async def serve(route):
            url = urlsplit(route.request.url)
            path = inputs.get(unquote(url.path)) if url.netloc == "story1.local" else None
            if path is None:
                await route.abort()
                return
            mime = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
            if path.suffix == ".js":
                mime = "text/javascript"
            await route.fulfill(path=path, content_type=mime)

        await context.route("**/*", serve)

        async def worker():
            page = await context.new_page()
            try:
                await page.goto(ORIGIN + stage_url)
                if full_hd:
                    await page.evaluate("""([width, height]) => {
                        const canvas = document.querySelector('canvas');
                        if (canvas.width === width && canvas.height === height) return;
                        const scaleX = width / canvas.width, scaleY = height / canvas.height;
                        canvas.width = width;
                        canvas.height = height;
                        canvas.getContext('2d').setTransform(scaleX, 0, 0, scaleY, 0, 0);
                    }""", render_size)
                await page.evaluate("window.prepareFilm()")
                while not queue.empty():
                    shot, dest = queue.get_nowait()
                    timing = None
                    if remake or series_style:
                        lines = [{k: line[k] for k in ("id", "character", "speaker", "text", "start", "end")}
                                 for line in shot["lines"]]
                        timing = {"lines": lines, "cues": shot["cues"]}
                        if series_style:
                            await page.evaluate("n => window.prepareEpisodeShot?.(n)", shot["shot"])
                        elif story == 4:
                            await page.evaluate("n => window.prepareEpisodeShot(n)", shot["shot"])
                    if contact:
                        # Choose a voiced moment where possible, for caption review.
                        cues = shot["cues"]
                        t = (cues[0]["start"] + cues[0]["end"]) / 2 if cues else shot["duration"] / 2
                        state = frame_state(shot, int(t * fps), fps)
                        if timing:
                            state.update(timing)
                        frame = await page.evaluate("""s => {
                            window.drawFrame(s);
                            return document.querySelector('canvas').toDataURL().split(',')[1];
                        }""", state)
                        (build / f"sample-{shot['shot']:02d}.png").write_bytes(base64.b64decode(frame))
                        if remake or series_style:
                            await direction_strip(page, shot, fps, timing, build / f"movement-{shot['shot']:02d}.jpg")
                    else:
                        await render_shot(page, shot, fps, dest, later=story >= 4, full_hd=full_hd, timing=timing)
                    print(f"Rendered shot {shot['shot']:02d} ({shot['frames']} frames)", flush=True)
            finally:
                await page.close()

        try:
            async with asyncio.TaskGroup() as tasks:
                for _ in range(min(jobs, queue.qsize())):
                    tasks.create_task(worker())
        finally:
            await browser.close()
    if contact or ready_only or cuts:
        return outputs
    playlist = cut_dir / "playlist.txt"
    playlist.write_text("".join(f"file '{p.name}'\n" for p in outputs), encoding="ascii")
    if story == 6:
        from series6_build import assemble
        assemble(build, playlist, episode, FFMPEG)
        return
    temp = build / f"story{story}.partial.mp4"
    if series_style and story == 5:
        await run_encoder([FFMPEG, "-hide_banner", "-loglevel", "error", "-y",
                           "-f", "concat", "-safe", "1", "-i", str(playlist),
                           "-i", str(reference_movie), "-map", "0:v:0", "-map", "1:a:0",
                           "-map", "1:s:0", "-c", "copy", "-map_metadata", "1",
                           "-disposition:s:0", "0", "-write_btrt", "0",
                           "-movflags", "+faststart", str(temp)])
        report = validate_locked_tracks(reference_movie, temp, episode, boards, FFMPEG)
        (build / "locked-tracks.json").write_text(json.dumps(report, indent=2), "utf-8")
        temp.replace(build / "story5.mp4")
        return
    subtitle_input = ["-i", str(build / f"story{story}.srt")] if story >= 4 else []
    subtitle_output = (["-map", "2:s:0", "-c:s", "mov_text", "-metadata:s:s:0", "language=jpn",
                        "-disposition:s:0", "0"] if story >= 4 else [])
    audio_bitrate = {4: "192k" if remake else "144k", 5: "160k" if remake else "144k",
                     6: "224k" if full_hd else "144k"}.get(story, "144k")
    audio = build / ("reference-audio.m4a" if series_style else "soundtrack.wav")
    audio_options = ["-c:a", "copy"] if series_style else ["-c:a", "aac", "-b:a", audio_bitrate]
    await run_encoder([FFMPEG, "-hide_banner", "-loglevel", "error", "-y",
                       "-f", "concat", "-safe", "1", "-i", str(playlist),
                       "-i", str(audio), *subtitle_input,
                       "-map", "0:v", "-map", "1:a", *subtitle_output,
                       "-c:v", "copy", *audio_options,
                       "-metadata", f"title={title}",
                       "-metadata:s:a:0", "language=jpn", "-movflags", "+faststart", str(temp)])
    if series_style:
        require_same_audio(audio, temp, FFMPEG)
    movie = build / f"story{story}.mp4"
    temp.replace(movie)
    if series_style:
        with movie.open("rb") as handle:
            checksum = hashlib.file_digest(handle, "sha256").hexdigest()
        marker = build / "qa-ready.partial.sha256"
        marker.write_text(checksum + "\n", encoding="ascii")
        marker.replace(build / "qa-ready.sha256")
        print(f"Final series movie SHA256 {checksum}", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--build", type=Path)
    parser.add_argument("--story", type=int, choices=EPISODES, default=1)
    parser.add_argument("--jobs", type=int, default=4, choices=range(1, 17))
    parser.add_argument("--channel", default=None, help="Use chrome or msedge for a system browser")
    parser.add_argument("--contact", action="store_true", help="Save a single sample PNG for each shot")
    parser.add_argument("--cuts", type=int, nargs="+", help="Preview only these cuts without muxing the episode")
    parser.add_argument("--ready-only", action="store_true", help="Cache cuts with complete voice timing without muxing")
    parser.add_argument("--remake", action="store_true", help="Use the earlier remake visuals of episode 4 or 5")
    parser.add_argument("--series-style", action="store_true",
                        help="Use episode 1's style and the released audio (default for episode 4 and 5)")
    args = parser.parse_args()
    if args.series_style and (args.story not in (4, 5) or args.remake):
        parser.error("--series-style requires --story 4 or 5 and cannot be combined with --remake")
    build_name = {4: ".story4-remake", 5: ".story5-remake-build", 6: ".story6-muted-signoff"}.get(
        args.story, f".story{args.story}-build")
    series = args.series_style or (args.story == 5 and not args.remake and args.build is None)
    if args.story == 4 and not args.remake and (args.build is None or args.build.name == ".story4-series"):
        series = True
    build = args.build or BASE / "output" / (f".story{args.story}-series" if series else build_name)
    asyncio.run(render(build.resolve(), args.jobs, args.channel, args.contact, args.story, args.ready_only,
                       set(args.cuts) if args.cuts else None, args.remake, series))
