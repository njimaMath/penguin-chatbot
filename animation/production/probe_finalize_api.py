"""Exercise final assembly API against a disposable project only."""
import json
from pathlib import Path
import bpy

base = Path(__file__).resolve().parents[1]
script = (base / 'production' / 'finalize_project.py').read_text(encoding='utf-8')
# A repeated completed clip is sufficient for movie-strip API checks while the
# episode is rendering. The delivered project is never written by this probe.
script = script.replace("str(OUT/'cuts'/f'cut_{cut:03d}.mp4')", "str(OUT/'cuts'/'cut_001.mp4')")
script = script.replace("str(OUT/'story1.blend')", "str(OUT/'finalize_api_probe.blend')")
script = script.replace('for screen in bpy.data.screens:', 'for screen in [bpy.context.screen]:')
scope = {'__file__': str(base / 'production' / 'finalize_project.py'), '__name__': '__probe__'}
exec(compile(script, 'finalize_project_probe', 'exec'), scope)
result = {'filepath': bpy.data.filepath, 'active_scene': bpy.context.scene.name, 'masters': {}}
for name in ['Episode_01_editable', 'Episode_01_playback']:
    scene = bpy.data.scenes[name]
    strips = list(scene.sequence_editor.strips)
    result['masters'][name] = {
        'strip_count': len(strips),
        'frame_end': scene.frame_end,
        'video_frame_sum': sum(s.frame_final_duration for s in strips if s.type != 'SOUND'),
        'first_video': {'type': strips[0].type, 'start': strips[0].frame_final_start, 'duration': strips[0].frame_final_duration, 'filepath': getattr(strips[0], 'filepath', '')},
        'last_video_end': max(s.frame_final_end for s in strips if s.type != 'SOUND'),
        'audio': [{'filepath': s.sound.filepath, 'packed': bool(s.sound.packed_file), 'duration': s.frame_final_duration} for s in strips if s.type == 'SOUND'],
    }
result['sequence_editor_view_types'] = [area.spaces.active.view_type for screen in bpy.data.screens for area in screen.areas if area.type == 'SEQUENCE_EDITOR' and hasattr(area.spaces.active, 'view_type')]
result['packed_fonts'] = [f.name for f in bpy.data.fonts if f.packed_file]
(base / 'production' / 'finalize_api_probe.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
print('FINALIZE_API_PROBE', json.dumps(result, ensure_ascii=False), flush=True)
