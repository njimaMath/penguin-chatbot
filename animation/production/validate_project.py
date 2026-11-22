"""Read-only delivery checks for the finalized Blender project."""
import json
import hashlib
from pathlib import Path
import bpy

BASE = Path(__file__).resolve().parents[1]
timeline = json.loads((BASE / 'production' / 'timeline.json').read_text(encoding='utf-8'))
expected_frames = sum(shot['frames'] for shot in timeline['shots'])
selected_piyo = json.loads((BASE/'voice'/'selected_piyo_voice.json').read_text(encoding='utf-8'))
errors = []
report = {'blend': bpy.data.filepath, 'scene_count': len(bpy.data.scenes), 'expected_frames': expected_frames, 'cut_scenes': [], 'masters': {}, 'fonts': [], 'character_name': 'ピー', 'obsolete_name_occurrences': []}
report['piyo_selection']=selected_piyo
report['piyo_dialogue']=[]
reference_audio=BASE.parent/selected_piyo['reference_audio_file']
if not reference_audio.is_file() or hashlib.sha256(reference_audio.read_bytes()).hexdigest()!=selected_piyo['reference_audio_sha256']:
    errors.append('Selected Piyo reference audio does not match')
if len(bpy.data.scenes) != 53:
    errors.append(f'Expected 53 scenes; got {len(bpy.data.scenes)}')
for shot in timeline['shots']:
    name = f'cut_{shot["shot"]:03d}'
    scene = bpy.data.scenes.get(name)
    item = {'scene': name, 'exists': scene is not None}
    if scene:
        item.update(frames=scene.frame_end - scene.frame_start + 1, fps=scene.render.fps / scene.render.fps_base, camera=scene.camera.name if scene.camera else None)
        cut = shot['shot']
        if cut not in {28, 36, 39, 50}:
            plate = 'coast' if cut <= 8 else 'dusk' if cut >= 45 else 'meadow'
            surface = next((o for o in scene.objects if o.name.startswith('painted_' + plate)), None)
            material = surface.active_material if surface else None
            texture = material.node_tree.nodes.active if material and material.node_tree else None
            packed = bool(texture and texture.type == 'TEX_IMAGE' and texture.image and texture.image.packed_file)
            item['packed_background'] = plate if packed else None
            if not packed or not surface.data.uv_layers or scene.display.shading.color_type != 'TEXTURE':
                errors.append(f'Missing painted background: {name}/{plate}')
        for obj in scene.objects:
            if obj.type == 'FONT' and 'シグマ' in obj.data.body:
                report['obsolete_name_occurrences'].append({'scene': name, 'object': obj.name})
            if obj.type == 'FONT' and '𝓕' in obj.data.body:
                errors.append(f'Unsupported math glyph in subtitle: {name}/{obj.name}')
        for entry in json.loads(scene.get('dialogue', '[]')):
            if entry.get('character')=='chick':
                report['piyo_dialogue'].append({'scene':name,'id':entry['id'],'voice':entry['voice'],'file':entry['file']})
                if entry.get('voice')!=selected_piyo['voice']:
                    errors.append(f'Piyo voice does not match selected sample: {name}')
            if entry.get('character') == 'penguin' and entry.get('speaker') != 'ピー':
                errors.append(f'Penguin speaker name is not updated: {name}')
            if 'シグマ' in entry.get('text', ''):
                errors.append(f'Obsolete name in dialogue: {name}')
    if not scene or item.get('frames') != shot['frames'] or item.get('fps') != timeline['fps'] or not item.get('camera'):
        errors.append(f'Cut scene missing or invalid: {name}')
    report['cut_scenes'].append(item)
if report['obsolete_name_occurrences']:
    errors.append('Obsolete character name is still visible')
if len(report['piyo_dialogue'])!=20:
    errors.append('Expected twenty Piyo dialogue clips in the scene source')
for name, expected_type in [('Episode_01_editable', 'SCENE'), ('Episode_01_playback', 'MOVIE')]:
    scene = bpy.data.scenes.get(name)
    if scene is None or scene.sequence_editor is None:
        errors.append(f'Master missing: {name}')
        continue
    if scene.get('piyo_voice')!=selected_piyo['voice'] or scene.get('piyo_reference_sha256')!=selected_piyo['reference_audio_sha256']:
        errors.append(f'Master does not record the selected Piyo voice: {name}')
    strips = list(scene.sequence_editor.strips)
    videos = sorted([s for s in strips if s.type != 'SOUND'], key=lambda s: s.frame_final_start)
    sounds = [s for s in strips if s.type == 'SOUND']
    master = {'frame_end': scene.frame_end, 'fps': scene.render.fps / scene.render.fps_base, 'strip_count': len(strips), 'video_frame_sum': sum(s.frame_final_duration for s in videos), 'videos': [], 'sounds': []}
    if len(videos) != 51 or len(sounds) != 1 or scene.frame_end != expected_frames or master['video_frame_sum'] != expected_frames:
        errors.append(f'Master timeline invalid: {name}')
    frame = 1
    for shot, strip in zip(timeline['shots'], videos):
        item = {'name': strip.name, 'type': strip.type, 'start': strip.frame_final_start, 'duration': strip.frame_final_duration}
        if strip.type != expected_type or strip.frame_final_start != frame or strip.frame_final_duration != shot['frames']:
            errors.append(f'Invalid strip timing/type: {name}/{strip.name}')
        if strip.type == 'SCENE':
            item['source_scene'] = strip.scene.name if strip.scene else None
            if item['source_scene'] != f'cut_{shot["shot"]:03d}':
                errors.append(f'Invalid scene source: {name}/{strip.name}')
        elif strip.type == 'MOVIE':
            path = Path(bpy.path.abspath(strip.filepath))
            item.update(filepath=strip.filepath, relative=strip.filepath.startswith('//'), exists=path.is_file(), file_bytes=path.stat().st_size if path.is_file() else 0)
            if not item['relative'] or not item['exists'] or item['file_bytes'] == 0 or path.name != f'cut_{shot["shot"]:03d}.mp4':
                errors.append(f'Invalid movie source: {name}/{strip.name}')
        master['videos'].append(item)
        frame += shot['frames']
    for strip in sounds:
        sound = strip.sound
        item = {'name': strip.name, 'filepath': sound.filepath if sound else None, 'packed': bool(sound and sound.packed_file), 'duration': strip.frame_final_duration, 'start': strip.frame_final_start}
        if not sound or not item['packed'] or not item['filepath'].startswith('//') or item['duration'] != expected_frames or item['start'] != 1:
            errors.append(f'Invalid packed soundtrack: {name}')
        master['sounds'].append(item)
    report['masters'][name] = master
for font in bpy.data.fonts:
    if font.name == 'Bfont' or font.filepath == '<builtin>':
        continue
    item = {'name': font.name, 'filepath': font.filepath, 'packed': bool(font.packed_file)}
    report['fonts'].append(item)
    if not item['packed']:
        errors.append(f'Unpacked font: {font.name}')
report['active_scene'] = bpy.context.scene.name
report['preview_views'] = [area.spaces.active.view_type for area in bpy.context.screen.areas if area.type == 'SEQUENCE_EDITOR' and hasattr(area.spaces.active, 'view_type')]
report['errors'] = errors
report['passed'] = not errors
target = BASE / 'output' / 'qa' / 'project_validation.json'
target.parent.mkdir(parents=True, exist_ok=True)
target.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
print('PROJECT_VALIDATION', json.dumps({'passed': report['passed'], 'scenes': report['scene_count'], 'frames': expected_frames, 'errors': errors, 'report': str(target)}, ensure_ascii=False), flush=True)
if errors:
    raise RuntimeError('Project delivery validation failed')
