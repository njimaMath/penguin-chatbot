"""Music and synchronized practical effects for the ice-field finale."""
from functools import lru_cache

import numpy as np

from make_soundtrack import RATE, add, bell, duck_background, midi, pluck, wood
from story4_score import air, flute


# Bass, inner voice, fifth and upper voice. The opening quotes the first
# episode's G, B, E question. The same notes return in the montage and coda.
HOME = ((48, 64, 67, 71), (45, 60, 64, 67), (41, 57, 60, 64), (43, 59, 62, 65))
ICE = ((45, 60, 64, 67), (41, 57, 60, 64), (38, 57, 62, 65), (40, 59, 62, 68))
SECTIONS = (
    (1, 2, 88, HOME, "spring"), (4, 4, 66, ICE, "quiet"),
    (6, 12, 66, HOME, "lesson"), (13, 17, 62, ICE, "lesson"),
    (18, 23, 108, ICE, "run"), (25, 25, 60, ICE, "quiet"),
    (26, 29, 110, HOME, "run"), (30, 31, 74, HOME, "quiet"),
    (32, 34, 84, HOME, "sunset"), (36, 38, 64, HOME, "quiet"),
    (41, 42, 74, HOME, "sunset"), (43, 44, 68, HOME, "credits"),
)


@lru_cache(maxsize=96)
def strings(note, seconds):
    t = np.arange(round(seconds * RATE), dtype=np.float32) / RATE
    hz = midi(note)
    result = np.zeros_like(t)
    for detune, rate, offset in ((-.0026, 4.6, .3), (.0011, 5.4, 2.1), (.0031, 5, 4.8)):
        phase = 2 * np.pi * hz * (1 + detune) * t + .20 * np.sin(2 * np.pi * rate * t + offset)
        for k, gain in ((1, .52), (2, .22), (3, .18), (4, .065), (5, .04)):
            result += gain / 3 * np.sin(k * phase + offset)
    attack = np.minimum(1, t / .14)
    release = np.minimum(1, (seconds - t) / .23)
    return result * attack * release * (.82 + .18 * np.sin(np.pi * t / seconds))


def arrangement(bus, tempo, chords, style):
    beat = 60 / tempo
    length = len(bus) / RATE
    for bar, start in enumerate(np.arange(.08, length - .30, 4 * beat)):
        if style == "credits" and start > length - 3.6:
            break
        bass, inner, fifth, top = chords[bar % len(chords)]
        add(bus, pluck(bass, 1.8), start, .086 if style != "lesson" else .057, -.12)
        add(bus, pluck(inner), start + .5 * beat, .046, -.37)
        add(bus, pluck(fifth), start + 2 * beat, .049, .32)
        if style == "run":
            for count in (.5, 1, 1.5, 2.5, 3, 3.5):
                pitch = bass + 12 if count % 1 else fifth
                add(bus, pluck(pitch, .40), start + count * beat, .043, -.25 + .14 * count)
            add(bus, wood(40, .5), start, .077, -.21)
            add(bus, wood(47, .3), start + 2.5 * beat, .047, .18)
        if style in ("spring", "sunset", "credits", "run"):
            phrase = (fifth + 12, top + 12, inner + 12) if bar % 2 == 0 else (inner + 12, bass + 24, fifth + 12)
            for when, pitch in zip((0, 1.5, 2.5), phrase):
                if bar % 4 == 3 and when > 1:
                    break
                instrument = flute(pitch, .94 * beat) if style == "sunset" else wood(pitch, .78)
                add(bus, instrument, start + when * beat, .081 if style == "spring" else .054, .15)
        if style in ("quiet", "sunset", "credits") or (style == "lesson" and bar % 4 == 0):
            add(bus, strings(fifth, 3.25 * beat), start, .062, -.32)
            add(bus, strings(inner, 2.85 * beat), start + .30 * beat, .046, .35)
        if style in ("lesson", "quiet") and bar % 2 == 0:
            add(bus, bell(top + 12, 1.6), start + 2.66 * beat, .036, .30)
    if style == "credits":
        for offset, note in ((0, 79), (.50, 83), (1, 76), (1.72, 72)):
            add(bus, bell(note, 1.6), length - 3.5 + offset, .095, .12)
        for note, pan in ((48, -.1), (64, -.38), (67, .38)):
            add(bus, strings(note, 2.15), length - 2.38, .087, pan)
    fade(bus, .22, 1.35 if style in ("credits", "sunset") else .35)


def fade(bus, attack, release):
    for samples, start in ((round(attack * RATE), True), (round(release * RATE), False)):
        n = min(samples, len(bus))
        ramp = np.linspace(0, 1, n, dtype=np.float32)[:, None]
        if start:
            bus[:n] *= ramp
        else:
            bus[-n:] *= ramp[::-1]


def reprise(bus):
    # Four bars in eight seconds. Violins take the opening wood-key theme,
    # woodwind answers an octave below, and lower strings carry the cadence.
    beat = len(bus) / RATE / 16
    for bar, (bass, inner, fifth, top) in enumerate((HOME[0], HOME[1], HOME[2], HOME[0])):
        start = bar * 4 * beat
        for pitch, pan, gain in ((bass, -.1, .28), (inner, -.47, .16), (fifth, .46, .18)):
            add(bus, strings(pitch, 4 * beat), start, gain, pan)
        for j in range(8):
            pitch = (bass + 12, inner, fifth, top)[j % 4]
            add(bus, pluck(pitch, .65), start + j * beat / 2, .13, -.3)
        melody = (fifth + 12, top + 12, inner + 12) if bar != 3 else (79, 76, 72)
        for offset, pitch, duration in zip((0, 1.5, 2.5), melody, (1.45, .95, 1.45)):
            add(bus, strings(pitch, duration * beat), start + offset * beat, .24, -.20)
            add(bus, flute(pitch, duration * beat), start + offset * beat + .014, .092, .19)
            add(bus, bell(pitch + (12 if bar < 3 else 0)), start + offset * beat, .070, .39)
        add(bus, wood(38, .7), start, .18, -.04)
    fade(bus, .18, .64)


def gliss(start, end, length, decay):
    t = np.arange(round(length * RATE), dtype=np.float32) / RATE
    phase = 2 * np.pi * (start * t + (end - start) * t**2 / (2 * length))
    return (np.sin(phase) + .16 * np.sin(2 * phase)) * np.exp(-t * decay) * np.minimum(1, t / .004)


def water(bus, onset, size, rng, level=1):
    add(bus, air(rng, .68 * size, 16), onset, .11 * size * level, .22)
    add(bus, gliss(260, 90, .29 * size, 11), onset, .12 * size * level, .24)
    for j in range(6):
        add(bus, gliss(680 + 50 * j, 1550, .09, 36),
            onset + size * (.11 + .067 * j), .037 * size * level, -.28 + j * .10)


def crack(bus, onset, rng):
    for delay, base in ((0, 990), (.036, 1260), (.095, 760), (.16, 510)):
        sound = air(rng, .07, 3) + .6 * gliss(base, base * .60, .07, 30)
        add(bus, sound, onset + delay, .145 if not delay else .078, -.15 + delay * 1.2)


def scene_effects(bus, shot):
    n, duration = shot["shot"], shot["duration"]
    rng = np.random.default_rng(6000 + n)
    if n == 1:
        for offset, pan, gain in ((.76, -.46, .115), (2.43, -.43, .105), (4.10, -.41, .036)):
            add(bus, gliss(880, 1740, .12, 32), offset, gain, pan)
    if n in (3, 21, 24, 29):
        starts = {3: .19 * duration, 21: .64 * duration, 24: .89, 29: .12}
        impacts = {3: .36 * duration, 21: .71 * duration, 24: 1.53, 29: .72}
        crack(bus, starts[n], rng)
        water(bus, impacts[n],
              1.5 if n == 29 else .56, rng, .61 if n == 29 else 1)
    if n in (2, 21, 28):
        for j in range(6):
            offset = .14 + j * .82 + 2.55 * .53 if n == 28 else .38 + .57 * j
            add(bus, gliss(255 if n == 28 else 330, 112, .21, 17), offset, .105 if n == 28 else .046, -.5 + j * .12)
    if n == 5:
        for j, offset in enumerate((.10, .35, .55, .70, .82, .92)):
            add(bus, wood(69 - j, .22), offset, .115, -.28 + j * .09)
        for j, note in enumerate((72, 76, 79, 84)):
            add(bus, bell(note), 1.10 + j * .13, .105, .08)
    if n == 26:
        for i, phase in enumerate((.11, .19, .26, .33, .39, .45)):
            add(bus, wood(40 + i % 2, .16), phase * duration, .062, .33 - .06 * i)
        add(bus, air(rng, 1.14, 30), .51 * duration, .048, -.1)
    if n == 27:
        add(bus, gliss(159, 47, .62, 8), .012, .28, .015)
        add(bus, air(rng, .48, 15), .025, .11, .03)
        for offset in (.50, 1.55, 2.35):
            add(bus, gliss(710, 470, .15, 17), offset, .065, .3)
    if n == 40:
        add(bus, gliss(220, 53, .35, 9), .44 * duration, .15, .04)
    if n == 42:
        for j, offset in enumerate((.3, .68, 1.00, 1.25, 1.46, 1.63)):
            add(bus, wood(67 - j, .2), offset, .072, -.35 + j * .07)


def mix_ice_score(dialogue, shots, fps):
    # Cut at exact frame boundaries and leave all voices/mouth curves in place.
    boundaries = [round(shot["start_frame"] * RATE / fps) for shot in shots] + [len(dialogue)]
    for first, last, tempo, chords, style in SECTIONS:
        start, stop = boundaries[first - 1], boundaries[last]
        scene = dialogue[start:stop]
        music = np.zeros_like(scene)
        arrangement(music, tempo, chords, style)
        effects = np.zeros_like(scene)
        for shot in shots[first - 1:last]:
            n = shot["shot"]
            scene_effects(effects[boundaries[n-1] - start:boundaries[n] - start], shot)
        duck_background(music, effects, scene)
        scene += music + effects
    # The cut to the poker-faced question (39) is deliberately silent except
    # for the character. Other isolated effects retain clean leading silence.
    for n in (3, 5, 24, 35, 40):
        scene = dialogue[boundaries[n-1]:boundaries[n]]
        effects = np.zeros_like(scene)
        if n == 35:
            reprise(effects)
        else:
            scene_effects(effects, shots[n-1])
        duck_background(np.zeros_like(scene), effects, scene)
        scene += effects
