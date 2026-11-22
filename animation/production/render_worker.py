"""Render selected episode scenes in background Blender with per-frame resume.

Usage: blender -b story1.blend --python render_worker.py -- --cuts 1..51
"""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import re
import sys
import time

import bpy


def parse_cuts(value: str) -> set[int]:
    result = set()
    for part in value.split(','):
        part = part.strip()
        if not part:
            continue
        match = re.fullmatch(r'(\d+)\s*(?:\.\.|-)\s*(\d+)', part)
        if match:
            lo, hi = map(int, match.groups())
            if lo > hi:
                raise ValueError('Cut range must be ascending')
            result.update(range(lo, hi + 1))
        else:
            result.add(int(part))
    return result


def replace_with_retry(source: Path, target: Path) -> None:
    # Windows readers can briefly hold a destination without delete sharing.
    for attempt in range(41):
        try:
            os.replace(source, target)
            return
        except PermissionError:
            if attempt == 40:
                raise
            time.sleep(0.05)


def atomic_json(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_name(path.name + f'.{os.getpid()}.tmp')
    temp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding='utf-8')
    replace_with_retry(temp, path)


def valid_png(path: Path) -> bool:
    try:
        with path.open('rb') as stream:
            return path.stat().st_size > 100 and stream.read(8) == b'\x89PNG\r\n\x1a\n'
    except OSError:
        return False


def scene_info(scene) -> dict:
    return {
        'name': scene.name,
        'cut': int(scene.name.rsplit('_', 1)[1]),
        'frame_start': scene.frame_start,
        'frame_end': scene.frame_end,
        'fps': scene.render.fps / scene.render.fps_base,
        'resolution_x': scene.render.resolution_x,
        'resolution_y': scene.render.resolution_y,
        'resolution_percentage': scene.render.resolution_percentage,
        'engine': scene.render.engine,
    }


def main() -> None:
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument('--cuts', default='1..51')
    parser.add_argument('--output', type=Path, default=Path(__file__).resolve().parents[1] / 'output' / 'render')
    parser.add_argument('--inspect-json', type=Path)
    parser.add_argument('--force', action='store_true')
    args = parser.parse_args(argv)
    scenes = sorted((s for s in bpy.data.scenes if re.fullmatch(r'cut_\d{3}', s.name)), key=lambda s: s.name)
    if args.inspect_json:
        atomic_json(args.inspect_json, {'blend': bpy.data.filepath, 'scenes': [scene_info(s) for s in scenes]})
        print(f'INSPECT_OK {len(scenes)} scenes', flush=True)
        return
    requested = parse_cuts(args.cuts)
    available = {int(s.name.rsplit('_', 1)[1]): s for s in scenes}
    missing = requested - available.keys()
    if missing:
        raise RuntimeError(f'Missing scenes for cuts: {sorted(missing)}')
    for cut in sorted(requested):
        scene = available[cut]
        # Frame evaluation and animated child objects require this scene to be
        # the active window scene, not only render.render(scene=...).
        if bpy.context.window:
            bpy.context.window.scene = scene
        info = scene_info(scene)
        cut_dir = args.output / scene.name
        cut_dir.mkdir(parents=True, exist_ok=True)
        state_path = cut_dir / 'render_status.json'
        state = {**info, 'status': 'rendering', 'pid': os.getpid(), 'completed_frames': 0, 'rendered_frames': 0, 'skipped_frames': 0, 'updated_at': time.time()}
        atomic_json(state_path, state)
        scene.render.image_settings.file_format = 'PNG'
        scene.render.image_settings.color_mode = 'RGBA' if scene.render.film_transparent else 'RGB'
        scene.render.use_file_extension = True
        try:
            for frame in range(scene.frame_start, scene.frame_end + 1):
                target = cut_dir / f'{frame:06d}.png'
                if not args.force and valid_png(target):
                    state['skipped_frames'] += 1
                else:
                    scene.frame_set(frame)
                    # Stage the file so an interrupted write is never accepted on resume.
                    staged = cut_dir / f'.frame_{frame:06d}_{os.getpid()}.png'
                    scene.render.filepath = str(staged)
                    bpy.ops.render.render(write_still=True, scene=scene.name)
                    if not valid_png(staged):
                        raise RuntimeError(f'No valid rendered PNG for {scene.name}, frame {frame}')
                    replace_with_retry(staged, target)
                    state['rendered_frames'] += 1
                state['completed_frames'] += 1
                state['current_frame'] = frame
                state['updated_at'] = time.time()
                atomic_json(state_path, state)
            state['status'] = 'complete'
            state['updated_at'] = time.time()
            atomic_json(state_path, state)
            print(f'CUT_COMPLETE {scene.name} frames={state["completed_frames"]} rendered={state["rendered_frames"]} skipped={state["skipped_frames"]}', flush=True)
        except Exception as exc:
            state.update(status='failed', error=str(exc), updated_at=time.time())
            atomic_json(state_path, state)
            raise


if __name__ == '__main__':
    main()
