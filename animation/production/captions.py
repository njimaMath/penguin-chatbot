"""Shared Japanese line breaks and frame-accurate cues for Blender and SRT."""
import math
import re


def wrap(text, limit):
    count = max(1, math.ceil(len(text) / limit))
    parts = []
    while count > 1:
        target = round(len(text) / count)
        stops = [i + 1 for i, ch in enumerate(text[:limit])
                 if ch in '。！？、…」' and i + 1 >= target * .63]
        cut = min(stops, key=lambda index: abs(index - target)) if stops else target
        while 0 < cut < len(text) and text[cut-1].isascii() and text[cut].isascii() and text[cut-1:cut+1].isalnum():
            cut -= 1
        if cut < target * .5:
            cut = target
        while cut < len(text) and text[cut] in '、。！？）」':
            cut += 1
        parts.append(text[:cut].strip())
        text = text[cut:].strip()
        count -= 1
    return parts + [text]


def cues(shot, fps):
    """Yield inclusive first frame, exclusive end frame, speaker, character, lines."""
    seen = set()
    for entry in shot['entries']:
        group = entry.get('parallel_group')
        if group and group in seen:
            continue
        seen.add(group)
        duration = entry['duration_seconds']
        speaker = entry['speaker']
        if group:
            duration = max(e['duration_seconds'] for e in shot['entries'] if e.get('parallel_group') == group)
            speaker = 'ケロ・ミミ・ゴロー'
        display = re.sub(r'"([^"]*)"', r'「\1」', entry['text'].replace('**','')).replace('𝓕','F')
        parts = wrap(display, 39)
        total = sum(map(len, parts))
        offset = entry['offset_seconds']
        start = round(offset * fps) + 1
        consumed = 0
        for part in parts:
            consumed += len(part)
            stop = max(start + 1, round((offset + duration * consumed / total) * fps) + 1)
            yield start, stop, speaker, entry['character'], '\n'.join(wrap(part, 22))
            start = stop
