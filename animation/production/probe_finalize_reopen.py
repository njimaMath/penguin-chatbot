"""Render boundary frames from the disposable finalized blend."""
import json
from pathlib import Path
import bpy

base = Path(__file__).resolve().parents[1]
out = base / 'production' / 'runtime_probe'
out.mkdir(parents=True, exist_ok=True)
result = {'filepath': bpy.data.filepath, 'scenes': {}}
for scene_name in ['Episode_01_playback', 'Episode_01_editable']:
    scene = bpy.data.scenes[scene_name]
    bpy.context.window.scene = scene
    files = []
    for label, frame in [('first', scene.frame_start), ('last', scene.frame_end)]:
        scene.frame_set(frame)
        target = out / f'{scene_name}_{label}.png'
        scene.render.image_settings.file_format = 'PNG'
        scene.render.filepath = str(target)
        bpy.ops.render.render(write_still=True, scene=scene.name)
        files.append({'frame': frame, 'path': str(target), 'bytes': target.stat().st_size})
    result['scenes'][scene_name] = files
(out / 'finalize_reopen.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
print('FINALIZE_REOPEN_PROBE', json.dumps(result, ensure_ascii=False), flush=True)
