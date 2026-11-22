"""Correct paired dialogue quotation marks without changing any shot timing."""
import json
import re
import sys
from pathlib import Path
import bpy

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from build_episode import caption_chunks

manifest=json.loads((HERE/'voice_manifest.json').read_text(encoding='utf-8'))
changed=[]
for shot in manifest['shots']:
    scene=bpy.data.scenes[f'cut_{shot["shot"]:03d}']
    for entry in shot['entries']:
        original=entry['text'].replace('**','')
        if '"' not in original:continue
        old=original.replace('"','「')
        new=re.sub(r'"([^"]*)"',r'「\1」',original)
        for a,b in zip(caption_chunks(old),caption_chunks(new)):
            old_body='\n'.join(caption_chunks(a,26));new_body='\n'.join(caption_chunks(b,26))
            if old_body==new_body:continue
            found=False
            for obj in scene.objects:
                if obj.type=='FONT' and obj.name.startswith('dialogue') and obj.data.body==old_body:
                    obj.data.body=new_body
                    found=True
            if not found:raise RuntimeError(f'Caption not found in {scene.name}: {old_body!r}')
        changed.append(shot['shot'])
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
print('CAPTION_QUOTE_CUTS',sorted(set(changed)),flush=True)
