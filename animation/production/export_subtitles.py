"""Export the same frame-accurate cues used by the Blender caption track."""
import json
from pathlib import Path

from captions import cues


def stamp(frame, fps):
    seconds, millis = divmod(round(1000 * frame / fps), 1000)
    minutes, seconds = divmod(seconds, 60)
    hours, minutes = divmod(minutes, 60)
    return f'{hours:02d}:{minutes:02d}:{seconds:02d},{millis:03d}'


def main():
    base = Path(__file__).resolve().parents[1]
    plan = json.loads((base / 'production/voice_manifest.json').read_text(encoding='utf-8'))
    edit = json.loads((base / 'production/timeline.json').read_text(encoding='utf-8'))
    start = 0
    subtitles = []
    for shot, cut in zip(plan['shots'], edit['shots'], strict=True):
        assert shot['shot'] == cut['shot']
        for a, b, speaker, _, body in cues(shot, edit['fps']):
            timing = f"{stamp(start+a-1, edit['fps'])} --> {stamp(start+b-1, edit['fps'])}"
            subtitles.append(f"{len(subtitles)+1}\n{timing}\n{speaker}：{body}")
        start += cut['frames']
    target = base / 'output/story1.srt'
    target.write_text('\n\n'.join(subtitles) + '\n', encoding='utf-8-sig')
    print(target, len(subtitles), 'cues')


if __name__ == '__main__':
    main()
