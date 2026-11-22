"""Resume Blender scene rendering, encode cuts, concatenate, and attach audio.

Examples:
  python animation/production/render_movie.py --parallel 2
  python animation/production/render_movie.py --cuts 1..8 --parallel 1
  python animation/production/render_movie.py --assemble-only

Each subprocess writes a log under output/logs. progress.json is replaced
atomically and may be read while this process runs. No existing source is edited.
"""
from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import threading
import time


BASE = Path(__file__).resolve().parents[1]


def replace_with_retry(source: Path, target: Path) -> None:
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
    temp = path.with_name(path.name + f'.{os.getpid()}.{threading.get_ident()}.tmp')
    temp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding='utf-8')
    replace_with_retry(temp, path)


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


def locate_blender(explicit: str | None) -> str:
    candidates = [explicit, os.environ.get('BLENDER_EXE'), shutil.which('blender')]
    candidates += [str(p) for p in sorted(Path('C:/Program Files/Blender Foundation').glob('Blender */blender.exe'), reverse=True)]
    for candidate in candidates:
        if candidate and Path(candidate).is_file():
            return str(Path(candidate).resolve())
    raise RuntimeError('Blender executable not found. Use --blender PATH.')


def locate_ffmpeg(explicit: str | None) -> str:
    candidates = [explicit, os.environ.get('FFMPEG_EXE'), shutil.which('ffmpeg')]
    try:
        import imageio_ffmpeg
        candidates.append(imageio_ffmpeg.get_ffmpeg_exe())
    except ImportError:
        pass
    for candidate in candidates:
        if candidate and Path(candidate).is_file():
            return str(Path(candidate).resolve())
    raise RuntimeError('FFmpeg executable not found. Use --ffmpeg PATH.')


def run_logged(command: list[str], log: Path) -> None:
    log.parent.mkdir(parents=True, exist_ok=True)
    with log.open('wb') as stream:
        process = subprocess.run(command, stdout=stream, stderr=subprocess.STDOUT)
    if process.returncode:
        tail = log.read_text(encoding='utf-8', errors='replace').splitlines()[-15:]
        raise RuntimeError(f'Process exited {process.returncode}. Log: {log}\n' + '\n'.join(tail))


def ffmpeg_quote(path: Path) -> str:
    return "file '" + str(path.resolve()).replace('\\', '/').replace("'", "'\\''") + "'"


def encoding_matches(stamp: Path, target: Path, profile: dict) -> bool:
    try:
        saved = json.loads(stamp.read_text(encoding='utf-8'))
        if saved['profile'] != profile:
            return False
        with target.open('rb') as video:
            return hashlib.file_digest(video, 'sha256').hexdigest() == saved['sha256']
    except (OSError, ValueError, KeyError, TypeError):
        return False


class Runner:
    def __init__(self, args):
        self.args = args
        self.output = args.output.resolve()
        self.render = self.output / 'render'
        self.logs = self.output / 'logs'
        self.cuts_dir = self.output / 'cuts'
        for directory in [self.output, self.render, self.logs, self.cuts_dir]:
            directory.mkdir(parents=True, exist_ok=True)
        self.blender = locate_blender(args.blender)
        self.ffmpeg = locate_ffmpeg(args.ffmpeg)
        self.worker = Path(__file__).with_name('render_worker.py')
        self.lock = threading.Lock()
        self.cancel = threading.Event()
        self.progress = {'status': 'initializing', 'started_at': time.time(), 'blend': str(args.blend.resolve()), 'parallel': args.parallel, 'cuts': {}}

    def update(self, cut=None, **values):
        with self.lock:
            target = self.progress if cut is None else self.progress['cuts'].setdefault(f'cut_{cut:03d}', {})
            target.update(values)
            self.progress['updated_at'] = time.time()
            atomic_json(self.output / 'progress.json', self.progress)

    def inspect(self) -> list[dict]:
        info_path = self.output / 'scene_info.json'
        run_logged([self.blender, '-b', str(self.args.blend.resolve()), '--python-exit-code', '1', '--python', str(self.worker), '--', '--inspect-json', str(info_path)], self.logs / 'inspect.log')
        info = json.loads(info_path.read_text(encoding='utf-8'))
        if not info['scenes']:
            raise RuntimeError('No cut_001 style scenes found in the blend file')
        return info['scenes']

    def render_and_encode(self, scene: dict) -> Path:
        if self.cancel.is_set():
            raise RuntimeError('Rendering cancelled')
        cut = scene['cut']
        name = scene['name']
        state_path = self.render / name / 'render_status.json'
        self.update(cut, status='rendering', total_frames=scene['frame_end'] - scene['frame_start'] + 1)
        command = [self.blender, '-b', str(self.args.blend.resolve()), '--python-exit-code', '1', '--python', str(self.worker), '--', '--cuts', str(cut), '--output', str(self.render)]
        if self.args.force_render:
            command.append('--force')
        log_path = self.logs / f'{name}_render.log'
        with log_path.open('wb') as stream:
            process = subprocess.Popen(command, stdout=stream, stderr=subprocess.STDOUT)
            try:
                while process.poll() is None:
                    if self.cancel.is_set():
                        process.terminate()
                        process.wait()
                        raise RuntimeError('Rendering cancelled')
                    try:
                        state = json.loads(state_path.read_text(encoding='utf-8'))
                        self.update(cut, completed_frames=state.get('completed_frames', 0), rendered_frames=state.get('rendered_frames', 0), skipped_frames=state.get('skipped_frames', 0))
                    except (OSError, ValueError):
                        pass
                    time.sleep(1)
            except BaseException:
                process.terminate()
                process.wait()
                raise
        if process.returncode:
            raise RuntimeError(f'{name}: Blender exited {process.returncode}; see {log_path}')
        if self.cancel.is_set():
            raise RuntimeError('Rendering cancelled')
        if not state_path.is_file():
            raise RuntimeError(f'{name}: Blender did not write render status')
        state = json.loads(state_path.read_text(encoding='utf-8'))
        if state.get('status') != 'complete':
            raise RuntimeError(f'{name}: render incomplete ({state.get("status")})')
        expected = scene['frame_end'] - scene['frame_start'] + 1
        self.update(cut, status='encoding', completed_frames=expected, rendered_frames=state.get('rendered_frames', 0), skipped_frames=state.get('skipped_frames', 0))
        target = self.cuts_dir / f'{name}.mp4'
        frame_paths = [self.render / name / f'{f:06d}.png' for f in range(scene['frame_start'], scene['frame_end'] + 1)]
        if any(not p.is_file() or p.stat().st_size < 100 for p in frame_paths):
            raise RuntimeError(f'{name}: expected frame missing or empty')
        fps = self.args.fps or scene['fps']
        profile = {'codec': 'libx264', 'pixel_format': 'yuv420p', 'crf': self.args.crf,
                   'preset': self.args.preset, 'tune': self.args.tune, 'fps': fps,
                   'first_frame': scene['frame_start'], 'last_frame': scene['frame_end']}
        stamp = self.render / name / 'video_encoding.json'
        newest_frame = max(p.stat().st_mtime_ns for p in frame_paths)
        if (self.args.force_encode or not target.is_file() or target.stat().st_mtime_ns < newest_frame
                or not encoding_matches(stamp, target, profile)):
            temp = self.cuts_dir / f'.{name}.{os.getpid()}.encoding.mp4'
            command = [self.ffmpeg, '-hide_banner', '-loglevel', 'warning', '-y', '-framerate', str(fps),
                       '-start_number', str(scene['frame_start']), '-i', str(self.render / name / '%06d.png'),
                       '-frames:v', str(expected), '-c:v', profile['codec'], '-preset', self.args.preset,
                       '-crf', str(self.args.crf), '-pix_fmt', profile['pixel_format']]
            if self.args.tune:
                command.extend(['-tune', self.args.tune])
            command.extend(['-movflags', '+faststart', '-an', str(temp)])
            try:
                run_logged(command, self.logs / f'{name}_encode.log')
                with temp.open('rb') as video:
                    digest = hashlib.file_digest(video, 'sha256').hexdigest()
                # An interrupted publish must never validate the new video against an old stamp.
                stamp.unlink(missing_ok=True)
                replace_with_retry(temp, target)
                atomic_json(stamp, {'profile': profile, 'sha256': digest})
            finally:
                temp.unlink(missing_ok=True)
        self.update(cut, status='complete', video=str(target), fps=self.args.fps or scene['fps'])
        print(f'COMPLETE {name}', flush=True)
        return target

    def assemble(self, scenes: list[dict]) -> None:
        videos = [self.cuts_dir / f'{s["name"]}.mp4' for s in scenes]
        missing = [str(p) for p in videos if not p.is_file() or p.stat().st_size == 0]
        if missing:
            raise RuntimeError('Cannot assemble; missing encoded cuts: ' + ', '.join(missing))
        concat_file = self.output / 'concat.txt'
        concat_file.write_text('\n'.join(ffmpeg_quote(p) for p in videos) + '\n', encoding='utf-8')
        silent = self.output / 'story1_silent.mp4'
        temp_silent = self.output / '.story1_silent.encoding.mp4'
        self.update(status='assembling')
        run_logged([self.ffmpeg, '-hide_banner', '-loglevel', 'warning', '-y', '-f', 'concat', '-safe', '0', '-i', str(concat_file), '-c', 'copy', '-movflags', '+faststart', str(temp_silent)], self.logs / 'concat.log')
        replace_with_retry(temp_silent, silent)
        audio = self.args.audio.resolve() if self.args.audio else self.output / 'soundtrack.wav'
        if not self.args.audio and not audio.is_file():
            audio = self.output / 'voiceover.wav'
        final = self.output / 'story1.mp4'
        if audio.is_file():
            temp_final = self.output / '.story1.encoding.mp4'
            # The edit defines the exact finite output duration. An infinite
            # apad source plus stream-copy video can prevent -shortest from
            # reaching EOF reliably on some FFmpeg builds.
            duration = sum((s['frame_end'] - s['frame_start'] + 1) / (self.args.fps or s['fps']) for s in scenes)
            # These settings preserve quieter stereo details at the reduced bitrate.
            run_logged([self.ffmpeg, '-hide_banner', '-loglevel', 'warning', '-y',
                        '-i', str(silent), '-i', str(audio), '-map', '0:v:0', '-map', '1:a:0',
                        '-c:v', 'copy', '-c:a', 'aac', '-b:a', self.args.audio_bitrate, '-aac_is', '0', '-aac_pns', '0',
                        '-t', f'{duration:.9f}', '-movflags', '+faststart', str(temp_final)], self.logs / 'mux.log')
            replace_with_retry(temp_final, final)
            self.update(status='complete', video=str(final), silent_video=str(silent), audio=str(audio))
            print(f'VIDEO {final}', flush=True)
        else:
            self.update(status='complete_silent', silent_video=str(silent), audio_pending=str(audio))
            print(f'VIDEO {silent}\nAUDIO_PENDING {audio}', flush=True)

    def run(self) -> None:
        scenes = self.inspect()
        available = {s['cut']: s for s in scenes}
        requested = parse_cuts(self.args.cuts) if self.args.cuts else set(available)
        if requested - available.keys():
            raise RuntimeError(f'Missing cut scenes: {sorted(requested - available.keys())}')
        selected = [available[c] for c in sorted(requested)]
        if not self.args.assemble_only:
            self.update(status='rendering', selected_cuts=sorted(requested))
            pool = ThreadPoolExecutor(max_workers=self.args.parallel)
            try:
                futures = {pool.submit(self.render_and_encode, s): s for s in selected}
                errors = []
                for future in as_completed(futures):
                    cut = futures[future]['cut']
                    try:
                        future.result()
                    except Exception as exc:
                        errors.append(str(exc))
                        self.update(cut, status='failed', error=str(exc))
                        print(f'FAILED cut_{cut:03d}: {exc}', file=sys.stderr, flush=True)
                if errors:
                    self.update(status='failed', errors=errors)
                    raise RuntimeError(f'{len(errors)} cut(s) failed. Resume with the same command after resolving the errors.')
            except BaseException:
                self.cancel.set()
                raise
            finally:
                pool.shutdown(wait=True, cancel_futures=True)
        if self.args.no_assemble:
            self.update(status='cuts_complete')
        else:
            # A partial render still assembles the full episode if prior cuts exist.
            self.assemble(scenes)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--blend', type=Path, default=BASE / 'output' / 'story1.blend')
    parser.add_argument('--output', type=Path, default=BASE / 'output')
    parser.add_argument('--blender')
    parser.add_argument('--ffmpeg')
    parser.add_argument('--cuts', help='Cuts such as 1..51, 1-8, or 1,3,7-9; default all scenes')
    parser.add_argument('--parallel', type=int, default=2)
    parser.add_argument('--fps', type=float, help='Override source fps; default each scene fps')
    parser.add_argument('--crf', type=int, default=27, help='H.264 quality, 0-51 (default: %(default)s)')
    parser.add_argument('--preset', default='slow', help='x264 speed/compression preset (default: %(default)s)')
    parser.add_argument('--tune', default='animation', help='x264 tuning, or none to disable (default: %(default)s)')
    parser.add_argument('--audio-bitrate', default='112k', help='AAC bitrate in FFmpeg format (default: %(default)s)')
    parser.add_argument('--audio', type=Path, help='Default to the completed soundtrack, with voiceover as fallback')
    parser.add_argument('--force-render', action='store_true')
    parser.add_argument('--force-encode', action='store_true')
    parser.add_argument('--no-assemble', action='store_true', help='Only render/encode requested cuts')
    parser.add_argument('--assemble-only', action='store_true')
    args = parser.parse_args()
    if args.tune.lower() == 'none':
        args.tune = None
    if args.parallel < 1 or args.parallel > 8:
        parser.error('--parallel must be between 1 and 8 (2 recommended)')
    if not args.blend.is_file():
        parser.error(f'Blend file does not exist: {args.blend}')
    runner = None
    try:
        runner = Runner(args)
        runner.run()
        return 0
    except KeyboardInterrupt:
        if runner:
            runner.update(status='interrupted')
        print('Interrupted. Existing completed frames and cuts can be resumed.', file=sys.stderr)
        return 130
    except Exception as exc:
        if runner:
            runner.update(status='failed', error=str(exc))
        print(str(exc), file=sys.stderr)
        return 1


if __name__ == '__main__':
    raise SystemExit(main())
