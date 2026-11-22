"""Chamber score for the new cut, with room for breaths, calls and character turns."""
import numpy as np

from make_soundtrack import RATE, add, duck_background, pluck, wood
from story4_score import air, flute
from story5_score import bowed, celesta, foley


# Bass, inner voice, fifth, colour tone. A ringing E first belongs to the cold
# suspended harmony, then becomes the major third of the homecoming cadence.
CLOUD = ((50,57,62,64), (53,57,60,65), (48,55,62,64), (43,55,58,65))
ISLAND = ((48,55,60,64), (45,52,60,64), (41,53,57,60), (43,55,59,62))
ICE = ((50,57,62,65), (46,53,57,62), (43,55,58,62), (45,52,57,64))
SECTIONS = (
    (1,4, 68, CLOUD, "flight", 1.0),
    (5,5, 0, (), "die", 0.0),
    (6,8, 68, ISLAND, "waiting", .74),
    (9,14, 76, CLOUD, "board", .62),
    (15,15, 0, (), "silence", 0.0),
    (16,20, 62, ICE, "board", .60),
    (21,21, 0, (), "pause", 0.0),
    (22,25, 60, CLOUD, "memory", .86),
    (26,29, 79, ISLAND, "decision", .74),
    (30,31, 95, ICE, "relay", .84),
    (32,34, 63, CLOUD, "waiting", .70),
    (35,39, 82, ICE, "glide", .87),
    (40,43, 0, (), "fog", 0.0),
    (44,47, 66, ISLAND, "return", .82),
    (48,50, 78, ISLAND, "reunion", .96),
    (51,51, 66, ISLAND, "board", .64),
    (52,52, 104, ISLAND, "coda", .86),
)


def compose(bus, bpm, harmony, scene, level):
    beat = 60 / bpm
    span = len(bus) / RATE
    # The call D–E–A–F is heard alone in the clouds. The flute answers in
    # shorter phrases on the ground, resolving the call at the picnic.
    for bar, at in enumerate(np.arange(.18, span-.32, 4*beat)):
        if scene == "coda" and at > span-2.1:
            break
        bass, middle, fifth, colour = harmony[bar % len(harmony)]
        def note(instrument, pitch, offset, gain, pan, duration=None):
            tone = instrument(pitch) if duration is None else instrument(pitch, duration)
            add(bus, tone, at + offset*beat, gain*level, pan)
        if scene in ("flight", "memory", "glide", "return"):
            note(bowed, bass, 0, .093, -.24, round(3.8*beat, 3))
            if bar % 2 == 0:
                note(bowed, middle, .36, .049, .27, round(5.2*beat, 3))
        else:
            note(pluck, bass, 0, .095, -.20, 1.45)
        if scene == "flight":
            if bar % 4 == 0:
                for offset, pitch in ((.4,74),(1.2,76),(2.8,81)):
                    note(celesta,pitch,offset,.086,.22)
            if bar % 4 == 1:
                note(flute,77,.35,.068,-.13,1.52)
        elif scene in ("memory", "return", "waiting"):
            note(pluck, middle, .72, .067, .24, 1.78)
            note(pluck, fifth, 2.4, .052, -.33, 1.50)
            if bar % 4 in (0,2):
                note(flute,colour+12,1.08,.065,.12,1.14)
                if scene != "waiting":
                    note(flute,fifth+12,2.68,.055,.10,.91)
        elif scene == "board":
            note(pluck, middle, 1.35, .064, .26, 1.52)
            if bar % 2 == 0:
                note(pluck, colour, 2.66, .060, -.28, 1.20)
            if bar % 4 == 2:
                note(celesta, fifth+12, 3.18, .046, .23)
        elif scene in ("decision","relay","glide","coda"):
            pulse = (.5,1.5,2.25,3.5) if scene == "relay" else (.75,2.5)
            for i, offset in enumerate(pulse):
                note(pluck,(middle,fifth,colour,fifth)[i],offset,.066,-.27+.15*i, .98)
            if bar % 2 == 0:
                note(celesta,colour+12,.31,.068,.28)
                note(wood,fifth+12,1.28,.056,.13,.63)
            if scene in ("relay","coda"):
                note(wood,41,0,.085,-.09,.38)
                note(wood,48,2.65,.069,-.18,.25)
        elif scene == "reunion":
            # The first episode's G–B–E question, now played on music-box tines.
            phrase = (67,71,64) if bar % 2 == 0 else (64,60,67)
            for offset,pitch in zip((0,1.5,2.5),phrase):
                note(celesta,pitch+12,offset,.124,.24)
                note(celesta,pitch+12,offset+.15,.018,-.40)
            note(pluck,middle,.75,.079,-.33,1.60)
            note(bowed,fifth,2.05,.040,-.19,1.78)
    if scene == "coda":
        for delay, pitch in ((1.85,72),(1.57,76),(1.16,79),(.94,84)):
            add(bus,celesta(pitch),span-delay,.095,.18)
        add(bus,pluck(48,1.48),span-1.53,.16,-.07)
    fade_in = min(len(bus),round(.31*RATE))
    fade_out = min(len(bus),round(.75*RATE))
    bus[:fade_in] *= np.linspace(0,1,fade_in,dtype=np.float32)[:,None]
    bus[-fade_out:] *= np.linspace(1,0,fade_out,dtype=np.float32)[:,None]


def picture_effects(bus, shot):
    n, duration = shot["shot"], shot["duration"]
    if n == 1:
        # The moving title illustration precedes the first visible throw.
        cut = 1.35
        rng = np.random.default_rng(5101)
        for onset,pan in ((.12,-.28),(.41,-.15),(.78,.02)):
            add(bus,air(rng,.24,13),onset,.065,pan)
        foley(bus[round(cut*RATE):],{**shot, "duration": duration-cut})
    elif n == 24:
        rng = np.random.default_rng(5124)
        hit = duration*.50
        add(bus,air(rng,1.38,52),hit-1.38,.057,-.27)
        add(bus,air(rng,.29,17),hit-.04,.092,.07)
        add(bus,wood(42,.30),hit,.12,.07)
        add(bus,wood(86,.15),hit+.08,.11,.26)
    elif n == 43:
        impact = min(.43,max(.22,shot["lines"][0]["start"]-.06))
        add(bus,wood(45,.33),impact,.23,-.05)
        add(bus,wood(63,.24),impact+.023,.16,.10)
        add(bus,celesta(89),impact+.20,.036,.29)
    else:
        foley(bus,shot)
        # These movements in the new cut travel along the opposite screen axis.
        if n in (5,38,42):
            bus[:] = bus[:,::-1].copy()


def mix_remake_score(dialogue, shots, fps):
    for first,last,bpm,chords,style,level in SECTIONS:
        group = shots[first-1:last]
        begin = round(group[0]["start_frame"]*RATE/fps)
        end = round((group[-1]["start_frame"]+group[-1]["frames"])*RATE/fps)
        voices = dialogue[begin:end]
        music, effects = np.zeros_like(voices), np.zeros_like(voices)
        if bpm:
            compose(music,bpm,chords,style,level)
        for shot in group:
            a = round(shot["start_frame"]*RATE/fps)-begin
            b = round((shot["start_frame"]+shot["frames"])*RATE/fps)-begin
            picture_effects(effects[a:b],shot)
            if not shot["lines"]:
                continue
            time = np.arange(b-a,dtype=np.float32)/RATE
            envelope = np.zeros_like(time)
            for line in shot["lines"]:
                attack = np.clip((time-line["start"]+.21)/.19,0,1)
                release = np.clip((line["end"]+.42-time)/.39,0,1)
                envelope = np.maximum(envelope,np.minimum(attack,release))
            music[a:b] *= 1-.58*envelope[:,None]
            effects[a:b] *= 1-.33*envelope[:,None]
        duck_background(music,effects,voices)
        voices += music + effects
