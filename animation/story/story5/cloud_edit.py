"""Build the pond-and-cloud edit from the 720p cut linked by the editor."""
import argparse
import asyncio
import base64
import concurrent.futures
import hashlib
import json
import math
import mimetypes
import re
import subprocess
import sys
import wave
from pathlib import Path
from urllib.parse import unquote, urlsplit

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from playwright.async_api import async_playwright

HERE = Path(__file__).resolve().parent
BASE = HERE.parents[1]
sys.path.insert(0, str(BASE / "browser"))
from audio import dialogue_cues, score, stamp
from film_audio import FPS, RATE, VOICES, requests_for, take_audio
from render import FFMPEG, direction_strip, frame_state, render_shot
from story5_score import CLOUD, HOME, ICE, air, arrange, celesta, die_roll, foley, wood

EDIT = json.loads((HERE / "cloud-edit.json").read_text("utf-8"))
REFERENCE = BASE / EDIT["reference"]
BUILD = BASE / "output/.story5-cloud-edit"
VOICES_DIR = BASE / "voice/story5_cloud"
EDITION = "pond-and-cloud"
NEW = {s["shot"]: s for s in EDIT["scenes"]}
ADDRESSES = {int(n): v for n, v in EDIT["addresses"].items()}
CHANGED = set(NEW) | set(ADDRESSES) | {52}
EXCERPTS = {(13, 0): (13, 0, 7.66, None), (20, 1): (20, 0, 15.49, None),
            (52, 0): (52, 0, 0, 2.92), (52, 2): (52, 1, 0, None),
            (19, 0): (19, 0, 0, None)}


def load(path):
    return json.loads(path.read_text("utf-8-sig"))


def save(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2), "utf-8")


def digest(path):
    with path.open("rb") as src:
        return hashlib.file_digest(src, "sha256").hexdigest()


def original_shots():
    return load(REFERENCE / "episode.json")["shots"]


def approved_shots():
    result = []
    for old in original_shots():
        n = old["shot"]
        if EDIT["replace"][0] <= n <= EDIT["replace"][1]:
            if n in NEW:
                result.append({**NEW[n], "cast": []})
            continue
        rows = [[line[k] for k in ("character", "text", "speech_text")] for line in old["lines"]]
        if n in ADDRESSES:
            rows[0] = ADDRESSES[n]
        scene = {**old, "lines": rows}
        if n == 52:
            scene.update(lines=EDIT["preview"], heading="次回　最終話", effect="previewVoices")
        result.append(scene)
    return result


def take_requests():
    VOICES_DIR.mkdir(exist_ok=True)
    fresh = {}
    for scene in approved_shots():
        n = scene["shot"]
        if n not in CHANGED:
            continue
        for i, (*_, takes) in enumerate(requests_for(scene, VOICES_DIR)):
            if (n, i) in EXCERPTS or n == 52 or (n in ADDRESSES and i != 0):
                continue
            item, = takes
            if scene["lines"][i][0] == "penguin":
                raise ValueError("A new Pii take must come from ElevenCreative.")
            fresh[n, i] = item
    return fresh


def prepare_requests():
    BUILD.mkdir(exist_ok=True)
    pending = [v for v in take_requests().values() if not Path(v["path"]).is_file()]
    save(BUILD / "voice-requests.json", pending)
    print(f"{len(pending)} new local performances", flush=True)


def source_voice(old, index):
    rows = [[line[k] for k in ("character", "text", "speech_text")] for line in old["lines"]]
    entry = requests_for({"shot": old["shot"], "lines": rows}, BASE / "output/.film-voices")[index]
    return Path(entry[-1][0]["path"])


def local_name(path):
    return path.relative_to(BASE).as_posix()


def excerpt(clip, begin, end=None):
    return clip[round(begin * RATE):None if end is None else round(end * RATE)].copy()


def read_take(n, i, old, fresh):
    if (n, i) in EXCERPTS:
        number, line, first, last = EXCERPTS[n, i]
        path = source_voice(old[number], line)
        return excerpt(take_audio(str(path)), first, last), {"file": local_name(path), "trim": [first, last]}
    if n == 52 and i == 1:
        voice = EDIT["preview_voice"]
        for part in ("prefix", "ending"):
            if digest(BASE / voice[part]["file"]) != voice[part]["sha256"]:
                raise ValueError(f"The Sarah title source changed: {part}")
        start = excerpt(take_audio(str(BASE / voice["prefix"]["file"])), *voice["prefix"]["trim_seconds"])
        end = take_audio(str(BASE / voice["ending"]["file"]))
        return np.concatenate([start, np.zeros(round(.13*RATE), np.float32), end]), voice
    path = Path(fresh[n, i]["path"])
    return take_audio(str(path)), {"file": local_name(path), "voice": fresh[n, i]["voice"], "sha256": digest(path)}


def sample_at(frame):
    return round(frame * RATE / FPS)


def line_edit(n, i, row, signal, frame, recording):
    role, text, kana = row
    count = math.ceil(len(signal) * FPS / RATE)
    line = dict(id=f"{n:02d}_{i+1:02d}_{role}", character=role, speaker=VOICES[role][3],
                text=text, speech_text=kana, start=frame/FPS, end=(frame+count)/FPS,
                mouth=score.mouth_curve(signal[:, None], FPS), performance="recorded", recording=recording)
    pages = {
        (49, 0): ["ピーさんも、昔は飛んでたんだね。", "……わたし、また空を飛んでもいい？"],
        (21, 0): ["ピーさん……どうして、\nそんなことまで知ってるの……？"],
        (13, 0): ["一度でも元の場所に帰れる確率は、\nおよそ0.34だ。"],
        (20, 1): ["空で探せば、探すほうも\n迷子になるかもしれない。"],
    }.get((n, i))
    if pages:
        cues = dialogue_cues(line, FPS, pages=pages)
    else:
        cues = dialogue_cues(line, FPS, columns=22)
    return line, cues


def sound_bus(mix, shot):
    n, dur = shot["shot"], shot["duration"]
    music, effects = np.zeros_like(mix), np.zeros_like(mix)
    tempo, chords, style, gain = {
        9: (92, HOME, "village", .78), 10: (87, CLOUD, "cloud", .83),
        11: (75, CLOUD, "cloud", .65), 13: (70, HOME, "lesson", .75),
        15: (61, ICE, "memory", .60), 19: (96, HOME, "relay", .83),
        20: (74, ICE, "cloud", .72), 52: (100, HOME, "preview", .86),
    }[n]
    arrange(music, tempo, chords, style, gain)
    rng = np.random.default_rng(5100+n)
    for t in shot.get("beats", []):
        if n == 9:
            score.add(effects, air(rng, .16, 17), t, .10, -.24)
            score.add(effects, wood(72, .17), t, .092, .11)
        elif n == 10:
            die_roll(effects, t-.20, .21, .20)
            score.add(effects, air(rng, .31, 20), t, .075, -.09)
        elif n == 19 or n == 20:
            score.add(effects, air(rng, .48, 22), t, .097, .18)
    if n == 13:
        score.add(effects, celesta(76), .48, .060, .23)
    if n == 15:
        score.add(effects, air(rng, .26, 4), dur*.72, .075, .23)
    if n == 20:
        score.add(effects, wood(69, .18), dur-.64, .085, .18)
    if n == 52:
        foley(effects, shot)
    if n == 10:
        # Ruri calls out each turn over the die; keep its final click behind her vowels.
        effects *= .48
    score.duck_background(music, effects, mix)
    mix += music + effects


def set_beats(shot):
    n, lines = shot["shot"], shot["lines"]
    if n == 9:
        shot["beats"] = [lines[0]["start"]+2.00, lines[0]["end"]-.14]
    if n == 10:
        start, end = (lines[1][k] for k in ("start", "end"))
        length = end - start
        shot["beats"] = [start+.055*length, start+.30*length, start+.81*length]
    if n == 19:
        shot["beats"] = [lines[0]["end"]-.16]
    if n == 20:
        shot["beats"] = [1.30, shot["duration"]-1.26]


def replace_address(scene, old, bed, original_start, fresh):
    n = scene["shot"]
    before = old[n]["lines"][0]
    signal, recording = read_take(n, 0, old, fresh)
    old_voice = take_audio(str(source_voice(old[n], 0)))
    # Remove only the dry original voice from the PCM master. The score, foley
    # and the following speaker survive at the original positions and levels.
    at = sample_at(original_start+round(before["start"]*FPS))-sample_at(original_start)
    target = bed[at:at+len(old_voice)]
    hot = np.abs(old_voice) > .060
    gain = np.median(target[hot] / old_voice[hot, None], axis=0)
    if not np.all((gain > .53) & (gain < .90)):
        raise ValueError(f"Cannot isolate the old performance in cut {n}: {gain}")
    target -= old_voice[:, None]*gain
    following = round(old[n]["lines"][1]["start"]*FPS)
    start = min(round(before["start"]*FPS), following - 4 - math.ceil(len(signal)*FPS/RATE))
    if start < 1:
        raise ValueError(f"The new performance does not fit in cut {n}")
    line, cues = line_edit(n, 0, scene["lines"][0], signal, start, recording)
    onset = sample_at(original_start+start)-sample_at(original_start)
    bed[onset:onset+len(signal)] += signal[:, None]*gain
    return {**old[n], "lines": [line, *old[n]["lines"][1:]], "cues": cues + [
        c for c in old[n]["cues"] if c["start"] >= before["end"]
    ]}, bed


def assemble_sound():
    if digest(REFERENCE / "story5.mp4") != EDIT["reference_sha256"]:
        raise ValueError("The referenced 720p movie has changed.")
    old = {s["shot"]: s for s in original_shots()}
    fresh = take_requests()
    with wave.open(str(REFERENCE / "soundtrack.wav")) as inp:
        if inp.getparams()[:3] != (2, 2, RATE):
            raise ValueError("Unexpected reference soundtrack format")
        master = np.frombuffer(inp.readframes(inp.getnframes()), "<i2").reshape(-1, 2)
    cursor = 0
    shots, captions = [], []
    with wave.open(str(BUILD / "soundtrack.wav"), "wb") as wav:
        wav.setparams((2, 2, RATE, 0, "NONE", "not compressed"))
        for scene in approved_shots():
            n = scene["shot"]
            if n in NEW or n == 52:
                lines, cues, clips = [], [], []
                frame = {9:9, 10:8, 11:9, 13:15, 15:13, 19:10, 20:24, 52:11}[n]
                for i, row in enumerate(scene["lines"]):
                    signal, recording = read_take(n, i, old, fresh)
                    line, pages = line_edit(n, i, row, signal, frame, recording)
                    lines.append(line)
                    cues.extend(pages)
                    clips.append((frame, signal))
                    frame = round(line["end"]*FPS) + ({9:12, 10:12, 20:14, 52:14}.get(n, 8))
                frames = max(math.ceil(scene["minimum"]*FPS), frame + (29 if n in (10, 20, 52) else 10))
                if n == 20 and (cursor+frames-old[21]["start_frame"]) % 2:
                    frames += 1
                shot = {**scene, "lines": lines, "cues": cues, "frames": frames, "duration": frames/FPS}
                set_beats(shot)
                mix = np.zeros((sample_at(cursor+frames)-sample_at(cursor), 2), np.float32)
                for f, speech in clips:
                    score.add(mix, speech, f/FPS, 1.12)
                sound_bus(mix, shot)
                pcm = np.rint(np.clip(mix, -.98, .98)*32767).astype("<i2")
            else:
                shot = old[n].copy()
                start, frames = shot["start_frame"], shot["frames"]
                pcm = master[sample_at(start):sample_at(start+frames)]
                if n in ADDRESSES:
                    shot, signal = replace_address(scene, old, pcm.astype(np.float32)/32767, start, fresh)
                    pcm = np.rint(np.clip(signal, -1, 1)*32767).astype("<i2")
            assert len(pcm) == sample_at(cursor+frames)-sample_at(cursor), n
            wav.writeframesraw(pcm.tobytes())
            shot["start_frame"] = cursor
            shots.append(shot)
            for c in shot["cues"]:
                span = f"{stamp(cursor/FPS+c['start'])} --> {stamp(cursor/FPS+c['end'])}"
                captions.append(f"{len(captions)+1}\n{span}\n{c['speaker']}　{c['text']}")
            cursor += frames
    (BUILD / "story5.srt").write_text("\n\n".join(captions)+"\n", "utf-8")
    save(BUILD / "episode.json", dict(title="青い鳥は、かえれない", edition=EDITION, shots=shots,
        total_frames=cursor, fps=FPS, render_size=[1280,720], audio_source="Windows Japanese voices and Sarah (Eleven v4)"))
    print(f"{len(shots)} cuts, {cursor} frames, {cursor/FPS:.3f}s", flush=True)


BAND = 580
W, H = 1280, 720
FF = [FFMPEG, "-hide_banner", "-loglevel", "error", "-nostdin", "-xerror"]


def caption_key(cue):
    value = [cue[k] for k in ("character", "speaker", "text")]
    return hashlib.sha256(json.dumps(value, ensure_ascii=False).encode()).hexdigest()[:16]


def source_clips():
    clips = {}
    for n, row in enumerate((REFERENCE/"cuts/playlist.txt").read_text("ascii").splitlines(), 1):
        match = re.fullmatch(r"file '([0-9]{2}-[0-9a-f]{16}\.mp4)'", row)
        if not match or not match[1].startswith(f"{n:02d}-"):
            raise ValueError(f"Invalid original edit at {n}")
        clips[n] = REFERENCE / "cuts" / match[1]
    return clips


def cue_sequence(shot):
    sequence = [None] * shot["frames"]
    for cue in shot["cues"]:
        a, b = [round(cue[key]*FPS) for key in ("start", "end")]
        sequence[a:b] = [cue] * (b-a)
    return sequence


def clean_intervals(sequence):
    runs = []
    start = None
    for i, cue in enumerate([*sequence, None]):
        if cue and start is None:
            start = i
        elif cue is None and start is not None:
            # Both anchors are decoded frames from the very same source cut
            # where the old dialogue panel is absent.
            if start == 0 or i == len(sequence):
                raise ValueError("Missing an unobscured frame for the original caption")
            runs.append((start-1, i))
            start = None
    return runs


def source_bands(path, anchors):
    select = "+".join(f"eq(n\\,{n})" for n in anchors)
    strip = f"crop={W}:{H-BAND}:0:{BAND}"
    data = subprocess.check_output(FF+["-i", str(path), "-an", "-vf", f"select={select},{strip}",
                                       "-fps_mode", "passthrough", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"])
    stride = W*(H-BAND)*3
    if len(data) != stride*len(anchors):
        raise ValueError("Missing clean caption anchor")
    return {n: Image.frombytes("RGB", (W,H-BAND), data[i*stride:(i+1)*stride]) for i,n in enumerate(anchors)}


def clean_patch(shot, anchors, bounds, frame, rect):
    a,b = bounds
    x,y,xx,yy = rect
    # The original island paintings use a linear camera zoom around this
    # anchor. Reproject before blending so grass, sand and ink stay sharp.
    camera = shot["theme"] in {"board","village","coast","dusk","meadow","garden"}
    n, frames = shot["shot"], shot["frames"]
    pivot = (W*(.33 if n%2 else .66), H*.5-BAND)
    def patch(ref):
        if not camera:
            return anchors[ref].crop(rect)
        z0 = 1.012+(n%3)*.012
        scale = (z0+.025*ref/frames)/(z0+.025*frame/frames)
        return anchors[ref].transform((xx-x,yy-y),Image.Transform.AFFINE,
            (scale,0,pivot[0]*(1-scale)+x*scale,0,scale,pivot[1]*(1-scale)+y*scale),
            Image.Resampling.BILINEAR)
    return Image.blend(patch(a), patch(b), (frame-a)/(b-a))


def restyle_cut(shot, source, dest, caption_dir):
    sequence = cue_sequence(shot)
    intervals = clean_intervals(sequence)
    bounds = source_bands(source, sorted({n for pair in intervals for n in pair}))
    frames, stride = shot["frames"], W*(H-BAND)*3
    bubbles = {}
    for cue in shot["cues"]:
        k = caption_key(cue)
        if k not in bubbles:
            with Image.open(caption_dir / (k+".png")) as im:
                bubbles[k] = im.copy()
    patches = {}
    for lines, top in ((1,610), (2,599)):
        rect = (179,top-5-BAND,1102,711-BAND)
        width,height = rect[2]-rect[0],rect[3]-rect[1]
        mask=Image.new("L",(width,height))
        ImageDraw.Draw(mask).rounded_rectangle((2,2,width-3,height-3),radius=15,fill=255)
        patches[lines]=(rect,mask.filter(ImageFilter.GaussianBlur(1.1)))
    decode = FF+["-threads","2","-i",str(source),"-an","-vf",f"crop={W}:{H-BAND}:0:{BAND}",
                 "-f","rawvideo","-pix_fmt","rgb24","-"]
    temp=dest.with_suffix(".partial.mp4")
    encode = FF+["-y","-threads","2","-i",str(source),"-f","rawvideo","-pixel_format","rgb24",
        "-video_size",f"{W}x{H-BAND}","-framerate",str(FPS),"-i","pipe:0","-filter_complex_threads","2",
        "-filter_complex",f"[1:v]scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p[band];[0:v][band]overlay=0:{BAND}[v]",
        "-map","[v]","-an","-c:v","libx264","-threads","2","-preset","veryfast","-crf","20","-tune","animation",
        "-profile:v","main","-level:v","3.1","-refs","3","-bf","2","-pix_fmt","yuv420p",
        "-colorspace","bt709","-color_primaries","bt709","-color_trc","bt709","-video_track_timescale","24000",str(temp)]
    idx=0
    with subprocess.Popen(decode,stdout=subprocess.PIPE) as reader, subprocess.Popen(encode,stdin=subprocess.PIPE) as writer:
        try:
            for i,cue in enumerate(sequence):
                data=reader.stdout.read(stride)
                if len(data)!=stride:
                    raise ValueError(f"Short band at cut {shot['shot']} frame {i}")
                if cue:
                    while i >= intervals[idx][1]:
                        idx+=1
                    rect,mask=patches[2 if "\n" in cue["text"] else 1]
                    band=Image.frombytes("RGB",(W,H-BAND),data)
                    band.paste(clean_patch(shot,bounds,intervals[idx],i,rect),rect[:2],mask)
                    bubble=bubbles[caption_key(cue)]
                    band.paste(bubble,(0,0),bubble.getchannel("A"))
                    data=band.tobytes()
                writer.stdin.write(data)
            writer.stdin.close()
            if reader.wait() or writer.wait():
                raise RuntimeError(f"Caption composite failed at cut {shot['shot']}")
        finally:
            if reader.poll() is None: reader.kill()
            if writer.poll() is None: writer.kill()
    temp.replace(dest)
    print(f"Replaced dialogue panels in cut {shot['shot']:02d}",flush=True)


STAGE = """<!doctype html><html lang="ja"><meta charset="utf-8">
<canvas width="1280" height="720"></canvas>
<script>window.MathJax={tex:{inlineMath:[['$','$']]},svg:{fontCache:'none'},startup:{typeset:false}};</script>
<script src="/mathjax.js"></script><script src="/browser/stage.js" data-series-library></script>
<script src="/story/story5/film-art.js"></script><script src="/story/story5/cloud-edit.js"></script>
<script src="/browser/film-stage.js"></script></html>"""
BUBBLES = """<!doctype html><html lang="ja"><meta charset="utf-8">
<canvas width="1280" height="720"></canvas>
<script>document.querySelector('canvas').getContext('2d',{alpha:true});window.episodeScene={colors:{elder:'#946b63',chorus:'#88683e'}};</script>
<script src="/browser/stage.js" data-series-library></script></html>"""


async def pictures(channel, jobs):
    episode=load(BUILD/"episode.json")
    shots=episode["shots"]
    raw=original_shots()
    for scene in approved_shots():
        raw[scene["shot"]-1]=scene
    film={"title":episode["title"],"shots":raw}
    caption_dir=BUILD/"bubbles"
    cut_dir=BUILD/"cuts"
    qa=BUILD/"art-review"
    for folder in (caption_dir,cut_dir,qa): folder.mkdir(exist_ok=True)
    originals=source_clips()
    version=hashlib.sha256()
    for f in [Path(__file__),HERE/"cloud-edit.js",HERE/"cloud-edit.json",BASE/"browser/stage.js",
              BASE/"browser/film-stage.js",HERE/"film-art.js"]:
        version.update(f.read_bytes())
    outputs={}
    for s in shots:
        n=s["shot"]
        if n not in CHANGED and not s["cues"]:
            outputs[n]=originals[n]
        else:
            k=version.copy()
            k.update(json.dumps(s,ensure_ascii=False,sort_keys=True).encode())
            outputs[n]=cut_dir/f"{n:02d}-{k.hexdigest()[:12]}.mp4"
    async with async_playwright() as pw:
        browser=await pw.chromium.launch(channel=channel,headless=True)
        context=await browser.new_context(viewport={"width":W,"height":H},locale="ja-JP")
        async def serve(route):
            url=urlsplit(route.request.url)
            name=unquote(url.path)
            if url.netloc!="episode.local": return await route.abort()
            if name in ("/stage","/bubbles"):
                return await route.fulfill(body=STAGE if name=="/stage" else BUBBLES,content_type="text/html; charset=utf-8")
            if name=="/film.json":
                return await route.fulfill(json=film)
            path=(BASE/name.lstrip("/")).resolve()
            if name=="/mathjax.js": path=BASE/"output/.story2-build/math/node_modules/mathjax/es5/tex-svg.js"
            if not path.is_relative_to(BASE) or not path.is_file(): return await route.abort()
            await route.fulfill(path=path,content_type="text/javascript" if path.suffix==".js" else mimetypes.guess_type(path.name)[0])
        await context.route("**/*",serve)
        sheet=await context.new_page()
        await sheet.goto("http://episode.local/bubbles")
        seen=set()
        for s in shots:
            for cue in s["cues"]:
                k=caption_key(cue)
                if k in seen: continue
                seen.add(k)
                png=await sheet.evaluate("""([q,top])=>{
                    const src=document.querySelector('canvas'),c=src.getContext('2d');
                    c.clearRect(0,0,1280,720);window.storyOneArt.caption({...q,role:q.character});
                    if(c.getImageData(0,top-1,1280,1).data.some(x=>x))throw Error('Caption exceeds strip');
                    const out=document.createElement('canvas');out.width=1280;out.height=720-top;
                    out.getContext('2d').drawImage(src,0,-top);
                    return out.toDataURL().split(',')[1];
                }""",[cue,BAND])
                (caption_dir/(k+".png")).write_bytes(base64.b64decode(png))
        await sheet.close()
        queue=asyncio.Queue()
        for s in shots:
            if s["shot"] in CHANGED and not outputs[s["shot"]].exists(): queue.put_nowait(s)
        async def actor_worker():
            page=await context.new_page()
            try:
                await page.goto("http://episode.local/stage")
                await page.evaluate("window.prepareFilm()")
                while not queue.empty():
                    s=queue.get_nowait(); n=s["shot"]
                    timing={"lines":s["lines"],"cues":s["cues"],"beats":s.get("beats",[])}
                    await direction_strip(page,s,FPS,timing,qa/f"{n:02d}.jpg")
                    await render_shot(page,s,FPS,outputs[n],later=True,timing=timing)
                    print(f"Animated cut {n:02d}",flush=True)
            finally: await page.close()
        with concurrent.futures.ThreadPoolExecutor(max_workers=max(1,jobs//2)) as pool:
            loop=asyncio.get_running_loop()
            recaption=[loop.run_in_executor(pool,restyle_cut,s,originals[s["shot"]],outputs[s["shot"]],caption_dir)
                       for s in shots if s["shot"] not in CHANGED and not outputs[s["shot"]].exists()]
            await asyncio.gather(*recaption,*(actor_worker() for _ in range(min(max(1,jobs//2),queue.qsize()))))
        await browser.close()
    playlist=cut_dir/"edit.txt"
    playlist.write_text("ffconcat version 1.0\n"+"".join(
        f"file '{outputs[s['shot']].as_posix()}'\nduration {s['frames']/FPS:.9f}\n" for s in shots),"utf-8")
    candidate=BUILD/"story5.partial.mp4"
    subprocess.run(FF+["-y","-f","concat","-safe","0","-i",str(playlist),"-i",str(BUILD/"soundtrack.wav"),
        "-i",str(BUILD/"story5.srt"),"-map","0:v","-map","1:a","-map","2:s","-c:v","copy","-c:a","aac",
        "-b:a","144k","-c:s","mov_text","-metadata:s:a:0","language=jpn","-metadata:s:s:0","language=jpn",
        "-metadata","title=第5話「青い鳥は、かえれない」","-disposition:s:0","0","-movflags","+faststart",str(candidate)],check=True)
    candidate.replace(BUILD/"story5.mp4")
    print(f"Staged {BUILD/'story5.mp4'}",flush=True)


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command",choices=("requests","sound","picture","build"))
    parser.add_argument("--jobs",type=int,default=6)
    parser.add_argument("--channel",default="chrome")
    args=parser.parse_args()
    if args.command in ("requests","build"):
        prepare_requests()
        if args.command=="build" and load(BUILD/"voice-requests.json"):
            subprocess.run(["powershell.exe","-NoProfile","-ExecutionPolicy","Bypass","-File",
                str(BASE/"browser/film-voices.ps1"),"-Requests",str(BUILD/"voice-requests.json")],check=True)
    if args.command in ("sound","build"): assemble_sound()
    if args.command in ("picture","build"): asyncio.run(pictures(args.channel,max(2,args.jobs)))
