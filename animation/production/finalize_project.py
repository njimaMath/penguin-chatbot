"""Add the finished edit and an editable scene sequence to the Blender source."""
import json
from pathlib import Path
import bpy

BASE=Path(__file__).resolve().parents[1]
OUT=BASE/'output'
timeline=json.loads((BASE/'production'/'timeline.json').read_text(encoding='utf-8'))
selected_piyo=json.loads((BASE/'voice'/'selected_piyo_voice.json').read_text(encoding='utf-8'))


def sequence(name, cached=False):
    if name in bpy.data.scenes:bpy.data.scenes.remove(bpy.data.scenes[name])
    master=bpy.data.scenes.new(name)
    master.render.engine='BLENDER_WORKBENCH'
    master.render.resolution_x=1280;master.render.resolution_y=720;master.render.resolution_percentage=100
    master.render.fps=12;master.frame_start=1;master.frame_end=sum(s['frames'] for s in timeline['shots'])
    master.render.image_settings.media_type='VIDEO'
    master.render.image_settings.file_format='FFMPEG'
    master.render.ffmpeg.format='MPEG4'
    master.render.ffmpeg.codec='H264'
    master.render.ffmpeg.audio_codec='AAC'
    master.render.ffmpeg.audio_bitrate=192
    master.render.filepath='//'+name
    master.view_settings.view_transform='Standard';master.view_settings.look='None'
    editor=master.sequence_editor_create();strips=editor.strips
    frame=1
    for shot in timeline['shots']:
        cut=shot['shot'];label=f'{cut:03d}'
        if cached:
            strip=strips.new_movie(f'{label} rendered',str(OUT/'cuts'/f'cut_{cut:03d}.mp4'),1,frame)
        else:
            strip=strips.new_scene(f'{label} source',bpy.data.scenes[f'cut_{cut:03d}'],1,frame)
        strip.frame_final_duration=shot['frames']
        strip.blend_type='REPLACE'
        master.timeline_markers.new(f'Cut {cut:02d}',frame=frame)
        frame+=shot['frames']
    sound=strips.new_sound('Poe voices + original music + effects',str(OUT/'soundtrack.wav'),2,1)
    sound.volume=1
    master['duration_seconds']=timeline['duration']
    master['voice_provider']='Poe / ElevenLabs-v2.5-Turbo'
    master['piyo_voice']=selected_piyo['voice']
    master['piyo_reference_audio']=selected_piyo['reference_audio_file']
    master['piyo_reference_sha256']=selected_piyo['reference_audio_sha256']
    master['source_script']='animation/story/story1/story1.txt'
    return master


source=sequence('Episode_01_editable',False)
preview=sequence('Episode_01_playback',True)
for shot in timeline['shots']:
    scene=bpy.data.scenes[shot['scene']]
    scene.render.filepath=f'//render/{scene.name}/'
    scene.frame_set(1)
# Match stored node colors to Workbench colors, including the frozen grey cut.
for obj in bpy.data.scenes['cut_036'].objects:
    for slot in obj.material_slots:
        material=slot.material
        if material and material.use_nodes:
            for node in material.node_tree.nodes:
                if node.type=='EMISSION':node.inputs[0].default_value=material.diffuse_color
bpy.context.window.scene=preview
preview.frame_set(1)
# Relative references make the whole animation folder portable.
bpy.ops.file.make_paths_relative()
bpy.ops.file.pack_all()
for screen in [bpy.context.screen]:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.type='SEQUENCE_EDITOR'
            area.spaces.active.view_type='PREVIEW'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'story1.blend'),compress=True)
print('FINAL_PROJECT',len(bpy.data.scenes),'scenes',preview.frame_end,'frames',flush=True)
