"""Small background render probe; no user scene is loaded or modified."""
import bpy
import json
import time
from pathlib import Path

out = Path(__file__).resolve().parent / 'runtime_probe'
out.mkdir(parents=True, exist_ok=True)
scene = bpy.context.scene
scene.render.resolution_x = 640
scene.render.resolution_y = 360
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
result = {'version': bpy.app.version_string, 'engines': {}}
for engine in ['BLENDER_WORKBENCH', 'BLENDER_EEVEE']:
    try:
        scene.render.engine = engine
        if engine == 'BLENDER_EEVEE':
            scene.eevee.taa_render_samples = 16
        scene.render.filepath = str(out / (engine + '.png'))
        start = time.perf_counter()
        bpy.ops.render.render(write_still=True)
        result['engines'][engine] = {'ok': True, 'seconds': round(time.perf_counter() - start, 3)}
    except Exception as exc:
        result['engines'][engine] = {'ok': False, 'error': str(exc)}
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.get_devices()
result['cycles_devices'] = [{'name': d.name, 'type': d.type} for d in prefs.devices]
(out / 'runtime.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
print('RUNTIME_PROBE_RESULT', json.dumps(result, ensure_ascii=False))
