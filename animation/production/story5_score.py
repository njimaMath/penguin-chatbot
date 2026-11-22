"""Score and synchronous effects for Ruri's flight and journey home."""
from functools import lru_cache

import numpy as np

from make_soundtrack import RATE, add, bell, duck_background, midi, pluck, wood
from story4_score import air, flute


# Four-note voicings are shared by the cloud music and the music-box reprise.
# The first inversion leaves the question hanging until the return to F major.
CLOUD = ((50, 57, 65, 69), (46, 53, 62, 65), (53, 60, 67, 69), (48, 55, 62, 64))
HOME = ((53, 60, 65, 69), (50, 57, 65, 69), (46, 53, 62, 65), (48, 55, 64, 67))
ICE = ((50, 57, 64, 65), (46, 53, 60, 65), (43, 55, 62, 65), (45, 57, 62, 64))
SECTIONS = (
    (1, 4, 64, CLOUD, "cloud", 1.02),
    (5, 5, 0, (), "title", 0),
    (6, 8, 69, HOME, "village", .68),
    (9, 14, 70, CLOUD, "lesson", .60),
    (15, 15, 0, (), "pause", 0),
    (16, 21, 62, ICE, "lesson", .56),
    (22, 25, 59, CLOUD, "memory", .79),
    (26, 28, 74, HOME, "village", .66),
    (29, 31, 89, ICE, "relay", .85),
    (32, 35, 65, CLOUD, "cloud", .79),
    (36, 40, 72, ICE, "ice", .87),
    (41, 42, 0, (), "wind", 0),
    (43, 44, 0, (), "meeting", 0),
    (45, 47, 65, HOME, "home", .73),
    (48, 50, 73, HOME, "box", .91),
    (51, 51, 68, HOME, "lesson", .63),
    (52, 52, 100, HOME, "preview", .86),
)


@lru_cache(maxsize=64)
def bowed(note, duration):
    """Softly bowed string with a slow attack and two slightly drifting voices."""
    time = np.arange(round(duration * RATE), dtype=np.float32) / RATE
    fundamental = 2 * np.pi * midi(note) * time
    vibrato = .105 * np.sin(2 * np.pi * 4.4 * time)
    sound = np.zeros_like(time)
    for detune in (.9988, 1.0013):
        phase = fundamental * detune + vibrato
        sound += .33 * np.sin(phase) + .095 * np.sin(2 * phase) + .039 * np.sin(3 * phase)
    attack = np.sin(np.minimum(1, time / .37) * np.pi / 2) ** 2
    release = np.minimum(1, (duration - time) / .46) ** 2
    return sound * attack * release


@lru_cache(maxsize=32)
def celesta(note):
    time = np.arange(round(1.85 * RATE), dtype=np.float32) / RATE
    phase = 2 * np.pi * midi(note) * time
    sound = np.sin(phase) * np.exp(-2.3 * time)
    sound += .29 * np.sin(2.01 * phase) * np.exp(-5.4 * time)
    sound += .15 * np.sin(3.99 * phase) * np.exp(-8.9 * time)
    return sound * np.minimum(1, time / .006) * np.minimum(1, (1.85 - time) / .05)


def arrange(bus, tempo, chords, style, level):
    beat = 60 / tempo
    duration = len(bus) / RATE
    for bar, onset in enumerate(np.arange(.12, duration - .28, 4 * beat)):
        if style == "preview" and onset > duration - 2.3:
            break
        root, fifth, third, upper = chords[bar % len(chords)]
        if style in ("cloud", "ice", "memory", "home") and bar % 2 == 0:
            add(bus, bowed(root, round(5.2 * beat, 3)), onset, .078 * level, -.22)
            add(bus, bowed(fifth, round(4.1 * beat, 3)), onset + .24 * beat, .045 * level, .25)
        else:
            add(bus, pluck(root, 1.8), onset, .078 * level, -.13)
        if style in ("lesson", "village", "relay", "preview", "box", "home"):
            add(bus, pluck(fifth, 1.37), onset + .75 * beat, .063 * level, -.32)
            add(bus, pluck(third, 1.40), onset + 2.5 * beat, .054 * level, .31)
        if style == "box":
            # The island theme (G–B–E, E–C–G in the first episode) on tines.
            degrees = (third, upper, fifth) if bar % 2 == 0 else (fifth, root, third)
            for offset, pitch in zip((0, 1.5, 2.5), degrees):
                add(bus, celesta(pitch + 12), onset + offset * beat, .11 * level, .13)
                add(bus, celesta(pitch + 12), onset + offset * beat + .17, .014 * level, -.48)
        elif style in ("cloud", "ice", "home", "memory") and bar % 4 in (0, 2):
            # A rising call in the sky, played in reverse on the ice.
            notes = (fifth + 12, third + 12, upper + 12)
            if style == "ice":
                notes = notes[::-1]
            for offset, note in zip((.5, 1.5, 3.0), notes):
                tone = flute(note, .84) if style == "memory" else celesta(note)
                add(bus, tone, onset + offset * beat, .065 * level, .20)
        elif style in ("relay", "preview", "village"):
            for offset, pitch in ((.5, third), (1.75, upper), (3.25, fifth)):
                add(bus, wood(pitch + 12, .77), onset + offset * beat, .068 * level, .17)
            if style != "village":
                add(bus, wood(42, .39), onset, .10 * level, .22)
                add(bus, wood(48, .29), onset + 2 * beat, .062 * level, -.22)
        elif style == "lesson" and bar % 4 == 0:
            add(bus, bell(upper + 12, 1.35), onset + 1.5 * beat, .040 * level, .26)
    if style == "preview":
        for offset, pitch in ((.0, 72), (.24, 77), (.48, 81), (.88, 84)):
            add(bus, celesta(pitch), duration - 2.0 + offset, .095, .13)
        add(bus, pluck(53, 1.48), duration - 1.45, .16, -.13)
    for seconds, edge in ((.30, "in"), (.71, "out")):
        n = min(len(bus), round(seconds * RATE))
        fade = np.linspace(0, 1, n, dtype=np.float32)[:, None]
        if edge == "in":
            bus[:n] *= fade
        else:
            bus[-n:] *= fade[::-1]


def die_roll(bus, time, length, pan):
    for i, frac in enumerate((.02, .28, .52, .71, .85, .95)):
        gain = (.095 - .009 * i) if i != 5 else .12
        add(bus, wood(76 - 2 * i, .15), time + frac * length, gain, pan + frac * .18)
        add(bus, wood(61 - i, .21), time + frac * length + .014, gain * .59, pan)


def foley(bus, shot):
    n, duration = shot["shot"], shot["duration"]
    rng = np.random.default_rng(5000 + n)
    if n == 1:
        for i in range(5):
            time = i * duration / 5
            die_roll(bus, time, .38, .22)
            for offset in (.39, .58):
                add(bus, air(rng, .22, 12), time + offset, .048, -.35 + .10 * i)
    elif n == 2:
        for i in range(4):
            add(bus, air(rng, .25, 14), .28 + .39 * i, .058 - .005 * i, -.13)
        add(bus, air(rng, 1.60, 74), duration * .29, .020, .36)
    elif n == 5:
        die_roll(bus, .06, 1.38, -.35)
        add(bus, bell(77, 1.20), 1.44, .080, .10)
    elif n == 24:
        add(bus, air(rng, 1.42, 43), duration * .55, .041, -.21)
        add(bus, wood(79, .13), duration * .72, .088, -.12)
    elif n == 30:
        for i, fraction in enumerate((.33, .49, .56, .66, .70, .75, .79)):
            add(bus, wood((72, 76, 77, 81)[i % 4], .38), duration * fraction, .101, -.39 + i * .12)
    elif n == 31:
        for i in range(9):
            add(bus, wood((38, 45, 43)[i % 3], .46), .19 + i * .60, .16, .02)
    elif n == 35:
        add(bus, air(rng, duration * .76, 42), duration * .10, .058, .19)
    elif n == 36:
        add(bus, air(rng, 1.7, 38), .30, .038, .08)
        add(bus, air(rng, .29, 22), 2.20, .087, .02)
        add(bus, wood(44, .24), 2.30, .11, .01)
    elif n in (38, 42):
        for idx, pan in enumerate((-.48, .02, .44)):
            add(bus, air(rng, duration * .44, 6), duration * (.02 + idx * .25), .070 - idx * .008, pan)
    elif n in (37, 40, 41):
        add(bus, air(rng, .43, 11), duration * .20, .031, -.31)
    elif n == 43:
        add(bus, wood(45, .33), .40, .23, -.05)
        add(bus, wood(63, .24), .423, .16, .10)
        add(bus, celesta(89), .60, .036, .29)
    elif n == 44:
        add(bus, bowed(65, 2.55), 1.04, .059, -.20)
        add(bus, bowed(69, 2.15), 1.39, .040, .25)
    elif n == 52:
        for i in range(4):
            add(bus, air(rng, .12, 3), duration * (.09 + .054 * i), .090, -.32 + i * .12)
        splash = duration * .63
        add(bus, air(rng, .46, 7), splash - .04, .11, -.08)
        add(bus, wood(45, .33), splash, .12, -.03)
        for delay, note in ((.16, 73), (.27, 80), (.41, 78)):
            add(bus, wood(note, .21), splash + delay, .038, .21)
    # Low wind across the glacial exterior. Short breaths drift between channels.
    if n in (1, 2, 3, 4, 8, 23, 32, 33, 35, 36, 38, 39, 41, 42):
        for pan, fraction, width in ((-.56, .02, 114), (.59, .33, 86)):
            add(bus, air(rng, duration * .62, width), duration * fraction, .014, pan)


def mix_flight_score(dialogue, shots, fps):
    for first, last, tempo, chords, style, level in SECTIONS:
        section = shots[first - 1:last]
        begin = round(section[0]["start_frame"] * RATE / fps)
        end = round((section[-1]["start_frame"] + section[-1]["frames"]) * RATE / fps)
        voices = dialogue[begin:end]
        music = np.zeros_like(voices)
        effects = np.zeros_like(voices)
        if tempo:
            arrange(music, tempo, chords, style, level)
        for shot in section:
            start = round(shot["start_frame"] * RATE / fps) - begin
            stop = round((shot["start_frame"] + shot["frames"]) * RATE / fps) - begin
            foley(effects[start:stop], shot)
            # Lower the bed before the first mora, and hold it through pauses in
            # a sentence. The faster speech-driven envelope still rides accents.
            n = stop - start
            if shot["lines"]:
                time = np.arange(n, dtype=np.float32) / RATE
                line_envelope = np.zeros(n, np.float32)
                for line in shot["lines"]:
                    attack = np.clip((time - line["start"] + .21) / .19, 0, 1)
                    release = np.clip((line["end"] + .42 - time) / .39, 0, 1)
                    line_envelope = np.maximum(line_envelope, np.minimum(attack, release))
                music[start:stop] *= (1 - .58 * line_envelope[:, None])
                effects[start:stop] *= (1 - .33 * line_envelope[:, None])
        duck_background(music, effects, voices)
        voices += music + effects
