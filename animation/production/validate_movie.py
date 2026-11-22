"""Decode the complete delivered movie and compare its timing to the edit."""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import subprocess
import time

import imageio_ffmpeg


BASE = Path(__file__).resolve().parents[1]


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--movie', type=Path, default=BASE / 'output' / 'story1.mp4')
    parser.add_argument('--timeline', type=Path, default=BASE / 'output' / 'episode.json')
    parser.add_argument('--report', type=Path, default=BASE / 'output' / 'qa' / 'video_validation.json')
    args = parser.parse_args()
    timeline = json.loads(args.timeline.read_text(encoding='utf-8'))
    expected_frames = sum(shot['frames'] for shot in timeline['shots'])
    source = imageio_ffmpeg.read_frames(str(args.movie))
    try:
        metadata = next(source)
    finally:
        source.close()
    started = time.perf_counter()
    # Mandatory audio mapping makes missing audio a decoding failure.
    command = [imageio_ffmpeg.get_ffmpeg_exe(), '-hide_banner', '-loglevel', 'warning', '-xerror', '-err_detect', 'explode', '-i', str(args.movie), '-map', '0:v:0', '-map', '0:a:0', '-progress', 'pipe:1', '-nostats', '-f', 'null', '-']
    result = subprocess.run(command, capture_output=True, text=True, encoding='utf-8', errors='replace')
    progress = {}
    for line in result.stdout.splitlines():
        if '=' in line:
            key, value = line.split('=', 1)
            progress[key] = value
    actual_frames = int(progress.get('frame', '0').strip())
    expected_fps = timeline.get('fps', 12)
    expected_size = tuple(timeline.get('render_size', (1280, 720)))
    report = {
        'movie': str(args.movie.resolve()),
        'file_bytes': args.movie.stat().st_size,
        'metadata': metadata,
        'expected_frames': expected_frames,
        'decoded_frames': actual_frames,
        'expected_duration_seconds': expected_frames / expected_fps,
        'expected_fps': expected_fps,
        'expected_size': expected_size,
        'ffmpeg_returncode': result.returncode,
        'audio_stream_required': True,
        'ffmpeg_progress': progress,
        'decode_seconds': round(time.perf_counter() - started, 3),
        'decode_messages': result.stderr.strip(),
    }
    report['passed'] = bool(
        result.returncode == 0
        and actual_frames == expected_frames
        and metadata['source_size'] == expected_size
        and abs(metadata['fps'] - expected_fps) < 0.001
        and abs(metadata['duration'] - expected_frames / expected_fps) < 0.1
        and progress.get('progress') == 'end'
    )
    args.report.parent.mkdir(parents=True, exist_ok=True)
    args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0 if report['passed'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
