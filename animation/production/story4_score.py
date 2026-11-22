"""Score and practical effects for the lantern festival in episode four."""
from functools import lru_cache

import numpy as np

from make_soundtrack import RATE, add, bell, duck_background, midi, pluck, wood


# Voicings retain the D and A motif as the village moves from dusk to night.
MAJOR = ((50, 57, 62, 66), (47, 54, 62, 66), (43, 55, 59, 64), (45, 57, 62, 64))
MINOR = ((47, 54, 59, 62), (43, 55, 59, 62), (50, 57, 62, 66), (45, 55, 59, 64))
SECTIONS = (
    # first and last shot, tempo, harmony, arrangement, level
    (1, 4, 88, MAJOR, "festival", .94),
    (5, 5, 0, (), "title", 0),
    (6, 8, 68, MAJOR, "lesson", .64),
    (9, 13, 98, MAJOR, "game", .75),
    (14, 15, 62, MINOR, "night", .78),
    (16, 19, 65, MINOR, "lesson", .55),
    (20, 20, 0, (), "silence", 0),
    (21, 27, 64, MINOR, "night", .66),
    (28, 28, 108, MAJOR, "festival", 1.05),
    (29, 33, 74, MAJOR, "lesson", .65),
    (34, 36, 82, MAJOR, "festival", .83),
    (37, 38, 0, (), "wind", 0),
    (39, 39, 68, MAJOR, "lesson", .68),
    (40, 40, 79, MINOR, "coda", .85),
)


@lru_cache(maxsize=48)
def flute(note, duration):
    t = np.arange(round(duration * RATE), dtype=np.float32) / RATE
    envelope = np.minimum(1, t / .095) * np.minimum(1, (duration - t) / .18)
    phase = 2 * np.pi * midi(note) * t + .09 * np.sin(2 * np.pi * 4.7 * t)
    return envelope**2 * (.77 * np.sin(phase) + .12 * np.sin(2 * phase) + .035 * np.sin(3 * phase))


def arrange(music, tempo, chords, style, level):
    beat = 60 / tempo
    duration = len(music) / RATE
    for bar, downbeat in enumerate(np.arange(.16, duration - .32, 4 * beat)):
        bass, low, mid, high = chords[bar % len(chords)]
        add(music, pluck(bass, 1.6), downbeat, level * .091, -.08)
        add(music, pluck(mid, 1.55), downbeat + 2 * beat, level * .065, -.32)
        if bar % 4 != 3:
            add(music, pluck(low, 1.35), downbeat + .75 * beat, level * .042, .30)
        if style in ("festival", "game"):
            for offset, note in ((.5, mid + 12), (1.5, high + 12), (2.75, mid + 12)):
                add(music, wood(note), downbeat + offset * beat, level * .054, .24)
            add(music, wood(40, .45), downbeat, level * .075, -.25)
            add(music, wood(45, .30), downbeat + 2.5 * beat, level * .046, -.21)
        if style == "festival" and bar % 4 in (0, 2):
            add(music, flute(high + 12, 1.05), downbeat + 1.0 * beat, level * .032, .11)
            add(music, flute(mid + 12, .75), downbeat + 2.6 * beat, level * .027, .13)
        if style in ("lesson", "night", "coda") and bar % 2 == 0:
            add(music, bell(high + 12, 1.40), downbeat + 1.5 * beat, level * .046, .28)
            if style != "lesson":
                add(music, flute(mid + 12, 1.40), downbeat + 2.3 * beat, level * .030, .16)
    if style == "coda":
        for delay, note in ((1.85, 74), (1.34, 69), (.80, 71)):
            add(music, bell(note, .74), duration - delay, .062, .17)
    for edge, seconds in (("in", .28), ("out", .55)):
        samples = min(len(music), round(seconds * RATE))
        fade = np.linspace(0, 1, samples, dtype=np.float32)[:, None]
        if edge == "in":
            music[:samples] *= fade
        else:
            music[-samples:] *= fade[::-1]


def air(rng, duration, width):
    """A band of air made from two differently smoothed noise signals."""
    n = round(duration * RATE)
    c = np.cumsum(rng.normal(0, 1, n + width * 6), dtype=np.float64)
    warm = (c[width:width + n] - c[:n]) / np.sqrt(width)
    low = (c[6 * width:6 * width + n] - c[:n]) / np.sqrt(6 * width)
    envelope = np.sin(np.linspace(0, np.pi, n)) ** 1.4
    return ((warm - .40 * low) * envelope).astype(np.float32)


def foley(bus, shot):
    n, duration = shot["shot"], shot["duration"]
    rng = np.random.default_rng(4000 + n)
    if n == 2:
        add(bus, air(rng, .46, 9), .10, .022, -.18)
    if n == 4:
        add(bus, air(rng, 2.25, 110), .04, .029, .42)
        for onset in (.22, .37, .58, 1.32, 1.48, 1.66):
            add(bus, wood(74, .12), onset, .062, .45)
            add(bus, wood(58, .17), onset + .022, .052, .40)
    if n == 5:
        for i, onset in enumerate((.12, .37, .60, .80, .97, 1.12, duration * .42)):
            add(bus, wood(65 - min(i, 5), .25), onset, .095, -.42 + .08 * i)
        for delay, note in ((0, 74), (.17, 78), (.38, 81)):
            add(bus, bell(note), duration * .42 + delay, .078, .14)
    if n == 11:
        add(bus, wood(49, .30), duration * .33, .12, -.32)
    if n == 14:
        for index in (1, 2, 3):
            add(bus, air(rng, .38, 24), index * duration / 4 - .10, .050, .4 - index * .22)
    if n == 22:
        for offset, note, level in ((0, 63, .15), (.13, 74, .095), (.29, 67, .055)):
            add(bus, wood(note, .28), duration / 3 + offset, level, -.21)
    if n == 28:
        for i in range(7):
            onset = .42 + .63 * i
            add(bus, air(rng, .27, 7), onset, .054, -.28)
            add(bus, wood(44, .19), onset + .09, .085, -.24)
    if n == 35:
        for i, note in enumerate((74, 78, 81, 83, 81, 78, 86)):
            onset = duration * (i + 1) / 9
            add(bus, bell(note, .68), onset, .057, -.4 + i * .13)
            add(bus, air(rng, .14, 22), onset, .032, -.4 + i * .13)
    if n == 37:
        for pan, width, level in ((-.55, 135, .043), (.57, 62, .026)):
            add(bus, air(rng, duration, width), 0, level, pan)
        add(bus, air(rng, 2.4, 40), 1.1, .017, .18)
    if n == 38:
        add(bus, air(rng, .47, 16), 0, .028, -.15)
        add(bus, bell(88, .9), duration * .105, .032, .12)
        add(bus, air(rng, duration, 92), 0, .019, .28)


def mix_lantern_score(dialogue, shots, fps):
    for first, last, tempo, chords, style, level in SECTIONS:
        group = shots[first - 1:last]
        first_sample = round(group[0]["start_frame"] * RATE / fps)
        final_sample = round((group[-1]["start_frame"] + group[-1]["frames"]) * RATE / fps)
        bus = dialogue[first_sample:final_sample]
        music, effects = np.zeros_like(bus), np.zeros_like(bus)
        if tempo:
            arrange(music, tempo, chords, style, level)
        for shot in group:
            pos = round(shot["start_frame"] * RATE / fps) - first_sample
            end = round((shot["start_frame"] + shot["frames"]) * RATE / fps) - first_sample
            foley(effects[pos:end], shot)
        duck_background(music, effects, bus)
        bus += music + effects
