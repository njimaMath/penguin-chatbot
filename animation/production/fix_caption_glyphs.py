"""Normalize a math alphabet glyph unsupported by the Japanese subtitle font."""
import bpy

count=0
for obj in bpy.data.objects:
    if obj.type=='FONT' and '𝓕' in obj.data.body:
        obj.data.body=obj.data.body.replace('𝓕','F')
        count+=1
if count!=1:raise RuntimeError(f'Expected one caption to normalize, got {count}')
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
print('FIXED_CAPTION_GLYPHS',count,flush=True)
