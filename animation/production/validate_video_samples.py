"""Compare every displayed subtitle in the delivered MP4 to its Blender frame."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory

import imageio_ffmpeg
import numpy as np
from PIL import Image, ImageChops, ImageDraw

from captions import cues

BASE = Path(__file__).resolve().parents[1]
MOTION_CUTS = (3, 5, 18, 28, 39, 50, 51)
INK_THRESHOLD = 152
MIN_INK_PIXELS = 50
MIN_INK_IOU = .82


def sample_plan(timeline, voices):
    fps = timeline['fps']
    voice_shots = {shot['shot']: shot for shot in voices['shots']}
    display, spoken, motion, gallery = [], [], [], []
    cursor = 0
    for shot in timeline['shots']:
        number, total = shot['shot'], shot['frames']
        voice_shot = voice_shots[number]
        shot_cues = []
        for start, stop, speaker, character, body in cues(voice_shot, fps):
            if not 1 <= start < stop <= total + 1:
                raise ValueError(f'Invalid cue bounds in cut {number}: {start}..{stop}')
            local = (start + stop - 1) // 2
            cue = {
                'cue': len(display) + 1, 'shot': number, 'start_frame': start, 'stop_frame_exclusive': stop,
                'local_frame': local, 'absolute_frame': cursor + local - 1,
                'speaker': speaker, 'character': character, 'text': body,
            }
            display.append(cue)
            shot_cues.append(cue)
        for entry in voice_shot['entries']:
            # A chorus has one shared display cue and three overlapping voice entries.
            onset = round(entry['offset_seconds'] * fps) + 1
            cue = next(c for c in shot_cues if c['start_frame'] == onset)
            spoken.append({
                'entry': entry['id'], 'shot': number, 'cue': cue['cue'], 'local_frame': cue['local_frame'],
                'absolute_frame': cue['absolute_frame'], 'text': entry['text'],
            })
        if number in MOTION_CUTS:
            locals_ = sorted({min(total, 10), min(total, 20), max(1, round(total * .75))})
            motion.append({'shot': number, 'local_frames': locals_,
                           'absolute_frames': [cursor + frame - 1 for frame in locals_]})
        # Later frames show the completed constructions. Prefer an already sampled
        # cue when that also gives a representative image for the contact sheet.
        preferred = max(1, round(total * .78))
        if shot_cues:
            preferred = min(shot_cues, key=lambda c: abs(c['local_frame'] - preferred))['local_frame']
        gallery.append({'shot': number, 'local_frame': preferred, 'absolute_frame': cursor + preferred - 1})
        cursor += total
    return display, spoken, motion, gallery


def extract_frames(movie, ordered, directory):
    directory.mkdir(parents=True, exist_ok=True)
    selection = '+'.join(f'eq(n\\,{frame})' for frame in ordered)
    paths = {}
    # Decode into an empty directory so a previous run cannot mask a short movie.
    with TemporaryDirectory(prefix='decode_', dir=directory) as temporary:
        staging = Path(temporary)
        subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-hide_banner', '-loglevel', 'error',
                        '-i', str(movie), '-vf', f'select={selection}', '-fps_mode', 'vfr',
                        '-an', str(staging / 'sample_%04d.png')], check=True)
        decoded = sorted(staging.glob('sample_*.png'))
        if len(decoded) != len(ordered):
            raise RuntimeError(f'Decoded {len(decoded)} of {len(ordered)} requested MP4 frames')
        for frame, src in zip(ordered, decoded):
            # A moved file can retain the private temp directory's ACL on Windows.
            published = directory / f'.{staging.name}_{src.name}'
            shutil.copyfile(src, published)
            paths[frame] = published.replace(directory / src.name)
    return paths


def dialogue_ink(path):
    with Image.open(path) as frame:
        w, h = frame.size
        # Exclude the speaker column, top rule and bottom border. Compare actual
        # dark strokes, since most of even the wrong caption is identical cream.
        box = (round(.17*w), round(.865*h), round(.98*w), round(.988*h))
        return np.asarray(frame.crop(box).convert('L')) < INK_THRESHOLD


def check_cue(cue, movie_sample, render):
    cue.update(sample=str(movie_sample), reference=str(render), passed=False)
    if not render.is_file():
        cue['error'] = 'Missing Blender frame'
        return
    encoded, reference = dialogue_ink(movie_sample), dialogue_ink(render)
    if encoded.shape != reference.shape:
        cue['error'] = 'Caption region dimensions differ'
        return
    movie_ink, reference_ink = int(encoded.sum()), int(reference.sum())
    union = np.count_nonzero(encoded | reference)
    overlap = float(np.count_nonzero(encoded & reference) / union) if union else 0.
    cue.update(dark_dialogue_pixels=movie_ink, reference_dark_dialogue_pixels=reference_ink,
               ink_intersection_over_union=round(overlap, 5),
               passed=min(movie_ink, reference_ink) >= MIN_INK_PIXELS and overlap >= MIN_INK_IOU)


def check_motion(item, paths):
    images = []
    for f in item['absolute_frames']:
        with Image.open(paths[f]) as image:
            images.append(image.convert('RGB').crop((40, 160, 1240, 600)))
    differences = []
    for image in images[1:]:
        diff = ImageChops.difference(images[0], image).convert('L')
        differences.append(sum(diff.histogram()[12:]))
    item['changed_pixels_over_12'] = differences
    item['passed'] = max(differences, default=0) > 150


def contact_sheets(gallery, paths, destination):
    width, height, label = 400, 225, 22
    items_per_sheet = (len(gallery) + 2) // 3
    sheets = []
    for first in range(0, len(gallery), items_per_sheet):
        items = gallery[first:first + items_per_sheet]
        sheet = Image.new('RGB', (width * 3, ((len(items) + 2) // 3) * (height + label)), '#1d3235')
        draw = ImageDraw.Draw(sheet)
        for index, item in enumerate(items):
            x, y = index % 3 * width, index // 3 * (height + label)
            with Image.open(paths[item['absolute_frame']]) as sample:
                sheet.paste(sample.resize((width, height), Image.Resampling.LANCZOS), (x, y))
            draw.text((x + 8, y + height + 4), f"Cut {item['shot']:02d}   /   Frame {item['local_frame']}", fill='#fff4d4')
        target = destination / f'final_contact_{len(sheets) + 1}.jpg'
        sheet.save(target, quality=91)
        sheets.append(str(target))
    return sheets


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--movie', type=Path, default=BASE / 'output' / 'story1.mp4')
    parser.add_argument('--render-dir', type=Path, default=BASE / 'output' / 'render')
    parser.add_argument('--report', type=Path, default=BASE / 'output' / 'qa' / 'sample_validation.json')
    args = parser.parse_args()
    timeline = json.loads((BASE / 'production' / 'timeline.json').read_text(encoding='utf-8'))
    voices = json.loads((BASE / 'production' / 'voice_manifest.json').read_text(encoding='utf-8'))
    display, spoken, motion, gallery = sample_plan(timeline, voices)
    frames = {cue['absolute_frame'] for cue in display + gallery}
    frames.update(f for item in motion for f in item['absolute_frames'])
    paths = extract_frames(args.movie, sorted(frames), args.report.parent / 'video_samples')
    errors = []
    for cue in display:
        render = args.render_dir / f"cut_{cue['shot']:03d}" / f"{cue['local_frame']:06d}.png"
        check_cue(cue, paths[cue['absolute_frame']], render)
        if not cue['passed']:
            errors.append(f"Subtitle mismatch in cut {cue['shot']}, cue {cue['cue']}")
    for line in spoken:
        cue = display[line['cue'] - 1]
        line.update(dark_dialogue_pixels=cue.get('dark_dialogue_pixels', 0), sample=cue['sample'], passed=cue['passed'])
    for item in motion:
        check_motion(item, paths)
        if not item['passed']:
            errors.append(f"No motion detected for cut {item['shot']}")
    sheets = contact_sheets(gallery, paths, args.report.parent)
    report = {
        'movie': str(args.movie.resolve()), 'sample_count': len(frames),
        'subtitle_checks': spoken, 'cue_checks': display, 'motion_checks': motion,
        'contact_sheets': sheets, 'contact_samples': gallery,
        'ink_threshold': INK_THRESHOLD, 'minimum_ink_pixels': MIN_INK_PIXELS, 'minimum_ink_iou': MIN_INK_IOU,
        'errors': errors, 'passed': not errors,
    }
    args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps({'passed': report['passed'], 'entries': len(spoken), 'cues': len(display),
                      'motion_cuts': len(motion), 'contact_cuts': len(gallery), 'samples': len(frames),
                      'errors': errors, 'report': str(args.report)}, ensure_ascii=False, indent=2))
    return 0 if report['passed'] else 1


if __name__ == '__main__':
    raise SystemExit(main())

