import os
import sys
import math
import bpy
sys.path.insert(0, os.path.dirname(__file__))
from characters import make_character, set_expression

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
scene=bpy.context.scene
scene.render.engine='BLENDER_WORKBENCH'
scene.render.resolution_x=1600
scene.render.resolution_y=700
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.filepath=os.path.join(os.path.dirname(__file__),'characters_preview.png')
scene.world.color=(.85,.93,.94)
scene.display.shading.light='FLAT'
scene.display.shading.color_type='MATERIAL'
scene.display.shading.show_shadows=False
scene.display.shading.show_cavity=False
scene.display.shading.show_specular_highlight=False
scene.display.shading.background_type='WORLD'
scene.view_settings.view_transform='Standard'
scene.view_settings.look='None'
scene.view_settings.exposure=0
scene.view_settings.gamma=1
camdata=bpy.data.cameras.new('MascotCamera')
camera=bpy.data.objects.new('MascotCamera',camdata)
bpy.context.collection.objects.link(camera)
camera.location=(0,-30,1.5)
camera.rotation_euler=(math.pi/2,0,0)
camdata.type='ORTHO'
camdata.ortho_scale=15.4
scene.camera=camera
for i,kind in enumerate(('chick','penguin','rabbit','frog','blue_bird','bear')):
    char=make_character(kind)
    char['root'].location.x=(i-2.5)*2.35
    if kind=='blue_bird':
        # Keep the full tail inside Ruri's slot in the cast lineup.
        char['root'].scale=(.86,)*3
        char['root'].location.x-=.13
    set_expression(char, 'happy' if i in (0,2,4) else 'neutral')
    if i in (0,2,4):
        char['parts']['right_arm'].rotation_euler.y=-1.7
        char['parts']['left_arm'].rotation_euler.y=1.7
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.dirname(__file__),'characters_preview.blend'))
bpy.ops.render.render(write_still=True)
print('CHARACTERS_PREVIEW_DONE')
