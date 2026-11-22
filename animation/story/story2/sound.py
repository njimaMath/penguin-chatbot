"""Time shots from the performances, then mix the episode's music and effects."""
import argparse
import math
from pathlib import Path
import sys

import numpy as np

from dialogue import BASE, BUILD, CREATIVE, check_take, episode, save_json, sources
sys.path.insert(0, str(BASE / "browser"))
import audio
from audio import score

FPS, RATE = 24, score.RATE
LEAD = {2:.65, 3:.42, 7:.62, 8:.80, 11:1.15, 12:.64, 15:.54, 17:.58,
        21:1.06,22:1.67,23:.45, 24:.63, 26:.65, 28:.22, 29:2.51, 30:.30, 31:.48, 32:1.39, 33:1.03,
        34:.63, 37:.64, 38:.55, 39:.56, 40:.55, 42:1.24, 45:1.45, 46:.65, 49:.73, 56:.52, 57:1.06, 58:1.02}
REPLY = {7:.17, 9:.40, 10:.35, 12:.21, 13:.19, 16:.16, 19:.44, 23:.27, 24:.31, 26:.74,
         30:.38, 35:.45, 44:.30, 48:.39, 49:.42, 52:.50, 53:.42, 55:.61, 56:.76, 58:.68}


def on_frame(seconds):
    return math.ceil(seconds * FPS - 1e-8) / FPS


def score_and_effects(shots, samples):
    music = np.zeros((samples, 2), np.float32)
    effects = np.zeros_like(music)
    notes = ((60,64,67,71), (57,60,64,67), (53,57,60,64), (55,59,62,67))
    darker = ((57,60,64,67), (53,57,60,65), (50,53,57,60), (52,56,59,62))
    sections = (
        (1,3,67,darker,.50), (5,17,104,notes,1.), (18,22,114,notes,.95),
        (23,27,78,darker,.70), (34,40,76,notes,.58), (41,46,111,notes,.88),
        (47,48,72,darker,.52), (49,52,86,notes,.74), (53,56,73,notes,.80),
        (57,57,70,notes,.59), (58,58,65,darker,.62))
    for first,last,bpm,harmony,level in sections:
        start = shots[first-1]["start"]
        end = shots[last-1]["start"] + shots[last-1]["duration"]
        bus = music[round(start*RATE):round(end*RATE)]
        length, beat = len(bus)/RATE, 60/bpm
        for i, time in enumerate(np.arange(.04, length-.32, 4*beat)):
            chord = harmony[i % 4]
            score.add(bus,score.pluck(chord[0]-12,1.8),time,.089*level,-.12)
            for off, deg in ((.5,1),(1.5,2),(2.75,1)):
                score.add(bus,score.pluck(chord[deg]),time+off*beat,.045*level,-.32)
            melody = ((0,2),(1.5,3),(2.25,1)) if i%2==0 else ((.5,2),(2,0))
            if first in (1,23,47,58):
                melody = ((1,1),(2.75,0))
            for off, deg in melody:
                score.add(bus,score.wood(chord[deg]+12),time+off*beat,.064*level,.26)
            if i%4==0 and first in (5,18,41,53):
                score.add(bus,score.bell(chord[2]+24),time+3*beat,.030*level,.39)
        fade = min(len(bus),round(.42*RATE))
        bus[:fade] *= np.linspace(0,1,fade,dtype=np.float32)[:,None]
        bus[-fade:] *= np.linspace(1,0,fade,dtype=np.float32)[:,None]

    score.RNG = np.random.default_rng(21023)
    events = []
    def sparkle(note=91, length=.84):
        t = np.arange(round(length*RATE),dtype=np.float32)/RATE
        phase = 2*np.pi*score.midi(note)*t
        return (np.sin(phase)*np.exp(-t*5)+.42*np.sin(phase*2.67)*np.exp(-t*13)
                +.18*np.sin(phase*4.19)*np.exp(-t*22))*np.minimum(t/.003,1)
    for shot in shots:
        n, d = shot["shot"], shot["duration"]
        def event(t,label,sound,volume,pan=0):
            score.add(effects,sound,shot["start"]+t,volume,pan)
            events.append(dict(shot=n,seconds=round(t,3),effect=label))
        if n==1:
            event(.18,"falling coin",sparkle(99,1.7),.14,.36)
            event(d*.63,"coin spins",sparkle(94),.060,-.10)
        if n==4:
            event(.24,"rewind",score.whoosh(.48,True),.11,-.25)
        if n==5:
            for t in (.12,.35,.54,.68):
                event(t,"rolling title coin",score.wood(73,.2),.072)
            event(.90,"title chime",sparkle(91),.10,.20)
        if n in (8,27,45,53,56):
            event(.10,"Ruri's wings",score.whoosh(.70),.053,.32)
        if n in (11,12,21,22,24,27,46,49):
            count={22:2,46:3}.get(n,1)
            for i in range(count):
                if n==46:t=(.65,1.73,3.00)[i]-.30
                elif n in (11,21):t=.64
                elif n==12:t=.20
                elif n==22:t=(.68,1.53)[i]-.37
                elif n==49:t=.15
                else:t=(.20+i*.30)*d if count>1 else (.12 if n!=27 else .61)*d
                event(t,"coin rings",sparkle(90-i*2),.094,.21)
                if n!=27:event(t+.37,"coin caught",score.impact(),.046,.05)
        if n in (13,14,18,20,23,26,53,54):
            if n==23:
                for i in range(5):
                    event((i+.40)*d/5,"falling streak",sparkle(90-3*i),.10,.30-i*.12)
            elif n in (14,26):
                for i in range(5 if n==14 else 1):
                    event(.17+i*.19,"abacus beads",score.wood(83-i%3,.13),.061,-.18)
            else:
                for i in range(3 if n in (13,18,53) else 1):
                    event(.19+i*.62,"honey jar",score.wood(65+4*i,.44),.068,i*.11-.13)
        if n in (25,28):
            for t in np.arange(.17,d-.2,1.10 if n==25 else 1.34):
                event(t,"quiet heartbeat",score.wood(40,.35),.067)
        if n==29:
            for t,note in ((.73,88),(1.46,85),(1.80,82),(2.05,80),(2.17,78)):
                event(t,"coin bounces",sparkle(note,.28),.084)
            event(2.25,"coin settles on edge",score.wood(88,.13),.048)
        if n==32:event(.36*d,"coin falls flat",score.impact(),.16,-.06)
        if n==33:
            event(.04,"loss",score.bell(44,1.8),.23)
        if n in (33,45,58):
            length=min(2.6,d-.55)
            wind=score.noise(length,92)*np.sin(np.linspace(0,np.pi,round(length*RATE)))**2
            event(.16,"wind across the clearing",wind,.035,-.26)
        if n in (34,38,39,51,57):
            event(.14,"chalk touches the board",score.wood(81,.28),.035,.18)
        if n==58:
            for offset,note in ((0,72),(.28,76),(.55,79),(1.0,84)):
                event(d-2.23+offset,"closing bells",score.bell(note),.065,.19)
    return music,effects,events


def build(layout=False):
    catalog = sources()
    cuts, clips, blocks = [], [], []
    frames_total = 0
    missing = []
    for shot in episode():
        n = shot["shot"]
        pos = on_frame(LEAD.get(n,.34))
        lines,cues = [],[]
        for entry in shot["entries"]:
            line = {k:entry[k] for k in ("id","character","speaker","text","speech_text")}
            ident = line["id"]
            if not entry["speech_text"]:
                duration = .96
                line.update(mouth=[],performance="silence")
            elif ident not in catalog:
                if not layout:
                    raise ValueError("A required recording is missing: "+ident)
                missing.append(ident)
                duration=max(1.,len(entry["speech_text"])/6.3)
                line.update(mouth=[0]*math.ceil(duration*FPS),performance="layout")
            else:
                take=catalog[ident]
                if take["model"]!=entry["model"]:
                    raise ValueError("Unexpected recording model: "+ident)
                if take["model"]==CREATIVE and (take.get("voice_id")!="EXAVITQu4vr4xnSDxMaL" or take["provider"]!="ElevenCreative"):
                    raise ValueError("Unverified Sarah recording: "+ident)
                path=check_take(entry,take)
                signal,lufs,peak=score.decode_mp3(path,score.ffmpeg_executable())
                signal=audio.detect_edges(signal)
                target=-20.4 if n in (2,26,31,32,33,55,56) else -18.3
                gain=min(target-lufs,-2.3-peak,13.)
                signal*=10**(gain/20)
                fade=min(210,len(signal)//2)
                signal[:fade]*=np.linspace(0,1,fade,dtype=np.float32)[:,None]
                signal[-fade:]*=np.linspace(1,0,fade,dtype=np.float32)[:,None]
                duration=len(signal)/RATE
                line.update(source=take["file"],sha256=take["sha256"],voice=take["voice"],
                            model=take["model"],provider=take["provider"],gain_db=round(gain,2),
                            mouth=score.mouth_curve(signal,FPS),performance="recorded")
                clips.append((frames_total/FPS+pos,signal))
            line.update(start=pos,end=pos+duration)
            lines.append(line)
            if line["performance"]=="silence":
                cues.append(dict(start=pos,end=on_frame(pos+duration),speaker=line["speaker"],
                                 character=line["character"],text=line["text"]))
            else:
                # Each page fits the wide caption strip without splitting Japanese words or numbers.
                pages=audio.dialogue_cues(line,FPS,columns=None)
                # A take can include measured starts for its later subtitle pages.
                if ident in catalog and "caption_page_offsets" in catalog[ident]:
                    offsets=catalog[ident]["caption_page_offsets"]
                    for previous, following, offset in zip(pages[:-1],pages[1:],offsets,strict=True):
                        change=on_frame(pos+offset)
                        if not previous["start"] < change < pages[-1]["end"]:
                            raise ValueError(f"Subtitle page outside recording: {ident}")
                        previous["end"]=following["start"]=change
                cues.extend(pages)
            pos=on_frame(line["end"]+REPLY.get(n,.24))
        tail=.77 if n in (4,17,26,29,32,33,40,55,56,58) else .45
        duration = max(shot["minimum"],max((line["end"] for line in lines),default=0)+tail)
        frames=math.ceil(duration*FPS-1e-8)
        start=frames_total/FPS
        for cue in cues:
            time=f'{audio.stamp(start+cue["start"])} --> {audio.stamp(start+cue["end"])}'
            blocks.append(f'{len(blocks)+1}\n{time}\n{cue["speaker"]}：{cue["text"]}')
        cuts.append(dict(shot=n,start=start,start_frame=frames_total,frames=frames,
                         duration=frames/FPS,lines=lines,cues=cues))
        frames_total+=frames
    BUILD.mkdir(exist_ok=True)
    samples=round(frames_total/FPS*RATE)
    mix=np.zeros((samples,2),np.float32)
    for start,signal in clips:score.add(mix,signal,start)
    clips.clear()
    music,effects,events=score_and_effects(cuts,samples)
    score.duck_background(music,effects,mix)
    mix+=music;mix+=effects
    score.write_wav(BUILD/"soundtrack.wav",mix)
    (BUILD/"story2.srt").write_text("\n\n".join(blocks)+"\n",encoding="utf-8-sig")
    save_json(BUILD/"episode.json",dict(fps=FPS,total_frames=frames_total,duration=frames_total/FPS,
                                        shots=cuts,effects=events,pending_audio=missing))
    print(f"{len(cuts)} cuts, {frames_total} frames, {frames_total/FPS:.3f}s, {len(blocks)} subtitle cues, "
          f"{len(missing)} pending recordings",flush=True)


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--layout",action="store_true",help="Stage a picture edit while recordings are in progress")
    args=parser.parse_args()
    build(args.layout)
