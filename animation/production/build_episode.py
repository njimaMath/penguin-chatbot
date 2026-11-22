"""Build the complete episode as 51 editable, flat-illustrated Blender scenes.

Run with Blender 5.3 --background --python this_file -- [--cuts 1,8,18]
The dialogue manifest is the timing authority. No external visual assets required.
"""
import argparse
import json
import math
import random
import re
import sys
from pathlib import Path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = ROOT / 'animation' / 'output'
sys.path.insert(0, str(HERE))
from characters import make_character, set_expression, set_facing
from captions import cues

FPS = 12
FONT = None
MATHFONT = None
TITLE_FONT = None
LIP_LEVELS = {}
MATS = {}
INK = '#273945'
CREAM = '#fff7e4'
TEAL = '#267779'
COLORS = {'chick':'#edb83d','penguin':'#576474','rabbit':'#db90b1',
          'frog':'#80b740','blue_bird':'#58add5','bear':'#b47a45'}
NAMES = {'chick':'ピヨ','penguin':'ピー','rabbit':'ミミ','frog':'ケロ','blue_bird':'ルリ','bear':'ゴロー'}
CAST = []


def rgb(h):
    h = h.lstrip('#')
    # Workbench material colors are scene-linear.
    return tuple(((int(h[i:i+2],16)/255 + .055)/1.055)**2.4 if int(h[i:i+2],16)/255 > .04045 else int(h[i:i+2],16)/255/12.92 for i in (0,2,4))


def mat(color):
    if color not in MATS:
        m = bpy.data.materials.new('palette_' + color.lstrip('#'))
        m.diffuse_color = (*rgb(color), 1)
        m.use_nodes = True
        nodes = m.node_tree.nodes
        nodes.clear()
        em = nodes.new('ShaderNodeEmission'); em.inputs[0].default_value = (*rgb(color),1)
        output = nodes.new('ShaderNodeOutputMaterial')
        m.node_tree.links.new(em.outputs[0], output.inputs[0])
        MATS[color] = m
    return MATS[color]


def poly(name, pts, color, y=0, parent=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([(x,y,z) for x,z in pts], [], [list(range(len(pts)))])
    mesh.materials.append(mat(color))
    o = bpy.data.objects.new(name,mesh); bpy.context.scene.collection.objects.link(o)
    if parent: o.parent=parent
    return o


def ellipse(name,x,z,rx,rz,color,y=0,outline=0,parent=None):
    if outline:
        ellipse(name+'_outline',x,z,rx+outline,rz+outline,INK,y+.025,parent=parent)
    return poly(name,[(x+rx*math.cos(i*math.tau/48),z+rz*math.sin(i*math.tau/48)) for i in range(48)],color,y,parent)


def rect(name,x,z,w,h,color,y=0,r=0,parent=None):
    if not r:
        return poly(name,[(x-w/2,z-h/2),(x+w/2,z-h/2),(x+w/2,z+h/2),(x-w/2,z+h/2)],color,y,parent)
    pts=[]
    for cx,cz,start in [(x+w/2-r,z+h/2-r,0),(x-w/2+r,z+h/2-r,90),(x-w/2+r,z-h/2+r,180),(x+w/2-r,z-h/2+r,270)]:
        for i in range(9):
            a=math.radians(start+i*90/8);pts.append((cx+r*math.cos(a),cz+r*math.sin(a)))
    return poly(name,pts,color,y,parent)


def line(name, pts, color=INK, width=.035, y=-1, cyclic=False,parent=None):
    cv=bpy.data.curves.new(name,'CURVE');cv.dimensions='3D';cv.resolution_u=1
    cv.bevel_depth=width;cv.bevel_resolution=2
    sp=cv.splines.new('POLY');sp.points.add(len(pts)-1)
    for p,(x,z) in zip(sp.points,pts):p.co=(x,y,z,1)
    sp.use_cyclic_u=cyclic
    cv.materials.append(mat(color));o=bpy.data.objects.new(name,cv);bpy.context.scene.collection.objects.link(o)
    if parent:o.parent=parent
    return o


def text(body,x,z,size=.42,color=INK,align='CENTER',y=-7,name='lettering',parent=None):
    math_mode=any(c in body for c in 'ₙ₁₂Σℱ') and not re.search('[ぁ-龯]',body)
    cv=bpy.data.curves.new(name,'FONT');cv.body=body;cv.size=size*(2.2 if math_mode else 1.5);cv.align_x=align;cv.align_y='CENTER';cv.space_line=1.05
    cv.font=MATHFONT if math_mode else FONT
    cv.materials.append(mat(color))
    o=bpy.data.objects.new(name,cv);bpy.context.scene.collection.objects.link(o)
    o.location=(x,y,z);o.rotation_euler=(math.pi/2,0,0)
    if parent:o.parent=parent
    return o


def empty(name):
    o=bpy.data.objects.new(name,None);bpy.context.scene.collection.objects.link(o);return o


def visible_between(obj,start,end):
    for f,hidden in [(1,True),(max(1,start),False),(end+1,True)]:
        obj.hide_render=hidden;obj.keyframe_insert(data_path='hide_render',frame=f)
        obj.hide_viewport=hidden;obj.keyframe_insert(data_path='hide_viewport',frame=f)
    if obj.get('paper') is not None:
        visible_between(obj['paper'],start,end)


def placard(body,x,z,size=.43):
    lettering=text(body,x,z,size,CREAM)
    bpy.context.view_layer.update()
    corners=[lettering.matrix_world @ Vector(corner) for corner in lettering.bound_box]
    left,right=min(p.x for p in corners),max(p.x for p in corners)
    bottom,top=min(p.z for p in corners),max(p.z for p in corners)
    lettering['paper']=rect('painted_label',(left+right)/2,(bottom+top)/2,
                            right-left+.64,top-bottom+.31,'#214c4e',-6.8,r=.12)
    return lettering


def keyloc(o,poses):
    for f,p in poses:o.location=p;o.keyframe_insert(data_path='location',frame=f)


def cloud(x,z,s=1,y=7,color='#fffdf3'):
    ellipse('cloud',x,z,1.25*s,.28*s,color,y)
    for dx,dz,r in [(-.65,.12,.40),(0,.28,.56),(.65,.13,.4)]:ellipse('cloud_lobe',x+dx*s,z+dz*s,r*s,r*.65*s,color,y-.01)


def hill(x,z,rx,rz,color,y=5):ellipse('island_hill',x,z,rx,rz,color,y)


def tree(x,z,s=1,y=3):
    rect('tree_trunk',x,z+.9*s,.24*s,2*s,'#a17858',y)
    for dx,dz,rx,rz in [(-.6,2.2,.8,.8),(.6,2.4,.9,.85),(0,3,.95,.9)]:ellipse('soft_tree',x+dx*s,z+dz*s,rx*s,rz*s,'#8dbb89',y-.1)
    line('trunk_mark',[(x-.04*s,z+.3*s),(x-.04*s,z+1.8*s)],'#caa27b',.025*s,y-.15)


def flower(x,z,s=.12):
    for i in range(5):a=i*math.tau/5;ellipse('flower_petal',x+math.cos(a)*s,z+math.sin(a)*s,s*.7,s*.7,'#fff2c8',2.1)
    ellipse('flower_center',x,z,s*.45,s*.45,'#e9b05b',2)


def dice(x,z,s=.6):
    root=empty('floating_die');root.location=(x,5,z)
    rect('die_edge',0,0,s+.06,s+.06,INK,0,r=.12,parent=root)
    rect('die_face',0,0,s,s,'#fff7df',-.05,r=.10,parent=root)
    for px,pz in [(-.17,.17),(0,0),(.17,-.17)]:ellipse('die_pip',px*s/.6,pz*s/.6,.045,.045,TEAL,-.08,parent=root)
    for f in range(1,bpy.context.scene.frame_end+1,12):
        root.location.z=z+.10*math.sin(f/17+x);root.rotation_euler.y=.1*math.sin(f/23+x)
        root.keyframe_insert(data_path='location',frame=f);root.keyframe_insert(data_path='rotation_euler',frame=f)
    return root


def painted_plate(name):
    scene = bpy.context.scene
    opening = scene['shot_number'] == 1
    width = 26.8 if opening else 22.8
    height = width * 9 / 16
    surface = rect('painted_' + name, 0, 0, width, height, CREAM, 9)
    material = bpy.data.materials.get('Gouache / ' + name)
    if material is None:
        material = bpy.data.materials.new('Gouache / ' + name)
        material.use_nodes = True
        nodes = material.node_tree.nodes
        nodes.clear()
        pigment = nodes.new('ShaderNodeTexImage')
        pigment.image = bpy.data.images.load(str(HERE / 'art' / (name + '.png')), check_existing=True)
        emission = nodes.new('ShaderNodeEmission')
        output = nodes.new('ShaderNodeOutputMaterial')
        material.node_tree.links.new(pigment.outputs['Color'], emission.inputs['Color'])
        material.node_tree.links.new(emission.outputs[0], output.inputs[0])
        nodes.active = pigment
    surface.data.materials[0] = material
    uv = surface.data.uv_layers.new(name='Painting')
    for loop, coords in zip(surface.data.loops, [(0,0),(1,0),(1,1),(0,1)]):
        uv.data[loop.index].uv = coords
    if scene['shot_number'] not in {8, 36}:
        direction = 1 if scene['shot_number'] % 2 else -1
        base_z = -1.47 if opening else 0
        keyloc(surface, [(1, (-.22 * direction, 0, base_z)),
                         (scene.frame_end, (.22 * direction, 0, base_z+.07))])


def background(kind='meadow', sunset=False):
    scene = bpy.context.scene
    n, end = scene['shot_number'], scene.frame_end
    if kind == 'board' or n == 36:
        chalk = n != 36
        rect('slate', 0, 0, 24, 15, '#163f48' if chalk else '#d6d6d6', 9)
        for i in range(-20, 21):
            line('graph_vertical', [(i*.55, -6), (i*.55, 6)], '#20464e' if chalk else '#cccccc', .009, 8)
        for i in range(-11, 12):
            line('graph_horizontal', [(-11, i*.55), (11, i*.55)], '#20464e' if chalk else '#cccccc', .009, 8)
        if chalk:
            line('chalk_margin', [(-9.3, -3.5), (-9.3, 4.9), (9.3, 4.9)], '#508080', .018, 7.9)
        return
    coast = kind in {'beach', 'sea'}
    painted_plate('coast' if coast else 'dusk' if sunset else 'meadow')
    if coast:
        for i in range(9):
            x, z = -7.5 + i * 1.7, -.35 + .24 * math.sin(i * 1.91)
            glint = line('tidal_glimmer', [(0,0), (.17,.015), (.40,0)], '#e1f5da', .016, 5.2)
            keyloc(glint, [(1,(x,0,z)),(max(2,end//2),(x+.35,0,z+.06)),(end,(x+.66,0,z))])
        if n in {1, 2, 4, 8}:
            dice(-6.7, 3.5, .63)
            dice(5.8, 3.1, .42)
    if kind == 'picnic' and n in {9, 11, 14, 21, 22, 24, 25, 26, 42, 44}:
        # Woven picnic cloth in perspective, behind the cast.
        poly('picnic_linen', [(-6.8,-3.3),(7.3,-3.3),(5.5,-1.97),(-5.25,-1.97)], '#ebc0a3', 3)
        for i in range(-5, 6):
            line('linen_warp', [(i*1.18,-3.29), (i*.92,-1.99)], '#d78c73', .045, 2.9)
        for z in (-3.10,-2.92,-2.27,-2.11):
            t=(z+3.3)/1.33
            line('linen_selvedge', [(-6.8+1.55*t,z),(7.3-1.8*t,z)], '#fff1cc', .035, 2.88)


def heading(body,sub=None):
    # Most dialogue scenes carry their own story through the acting.
    if bpy.context.scene['shot_number'] not in {9, 15, 18, 19, 20, 38, 40, 41, 51}:
        return
    width=min(18, max(4, len(body)*.57+.85))
    rect('paper_heading',0,4.48,width,.84,CREAM,-6,r=.09)
    rect('paper_heading_stitch',-width/2+.10,4.48,.11,.62,'#df7949',-6.1)
    text(body,0,4.49,.43,INK)
    if sub:text(sub,0,3.77,.31,INK)


def tag(body,x,z,color=TEAL,size=.34,w=None):
    if bpy.context.scene['shot_number'] in {3,4,5,6,10,17,29,32,48}:
        return
    rect('tag_background',x,z,w or max(2,len(body)*size*.98+.5),size*1.9,CREAM,-6,r=.18)
    text(body,x,z,size,color)


def actor(kind,x,z=-2.7,scale=1,expression='neutral',motion='idle'):
    c=make_character(kind)
    CAST.append(c)
    root=c['root'];root.location=(x,-2,z);root.scale=(scale,)*3
    set_expression(c,expression)
    scene=bpy.context.scene
    end=scene.frame_end
    if motion!='fly' and scene.get('shot_number')!=1 and scale>=.5:
        shadow=ellipse('contact_shadow',0,0,scale*.72,scale*.10,'#889a83',1)
        shadow.location=(x,0,z-.015)
        c['shadow']=shadow
    tempos={'chick':3.9,'blue_bird':5.4,'rabbit':2.4,'bear':2.15,'frog':1.75,'penguin':1.55}
    phase=.57*x+.6*scene.get('shot_number',0)
    lean={'sad':-.07,'thinking':.055,'surprise':-.055}.get(expression,0)
    if x>0:lean=-lean
    # Each actor has a different breath, weight and resting posture.
    for f in range(1,end+1,max(2,FPS//3)):
        t=(f-1)/FPS
        breath=math.sin(t*tempos[kind]+phase)
        root.location=(x,-2,z)
        root.scale=(scale*(1-.010*breath),scale,scale*(1+.014*breath))
        root.rotation_euler.y=lean+.021*math.sin(t*tempos[kind]*.64+phase)
        if motion=='fly':
            root.location.x+=.38*math.sin(t*1.65+phase)
            root.location.z+=.19*math.sin(t*4.4+phase)
            root.rotation_euler.y+=.10*math.cos(t*1.65+phase)
        for prop in ('location','rotation_euler','scale'):
            root.keyframe_insert(data_path=prop,frame=f)
    if motion=='fly':
        if kind=='blue_bird':
            for side in ('left_foot','right_foot'):
                foot=c['parts'][side]
                # Raise the toes into the belly. Keep the top of the shin in place.
                foot.scale.z=.43
                foot.location.z=.49*(1-foot.scale.z)
        for f in range(1,end+1,max(1,FPS//6)):
            flap=.52+.52*math.sin((f-1)/FPS*10.4+phase)
            for side,sign in [('left_arm',1),('right_arm',-1)]:
                arm=c['parts'][side]
                arm.rotation_euler.y=sign*flap
                arm.keyframe_insert(data_path='rotation_euler',frame=f)
    if (expression!='happy' or kind=='blue_bird') and scale>=.5:
        # Blink the selected expression around the eye line, preserving its outline.
        eye_z={'penguin':2.2,'frog':2.02,'blue_bird':1.69}.get(kind,1.65)
        lids=empty('blink_'+kind);lids.parent=root;lids.location.z=eye_z
        for part in c['expressions'][expression]:
            if '_pupil' in part.name or '_eye' in part.name:
                part.parent=lids;part.location.z-=eye_z
        lids.scale.z=1;lids.keyframe_insert(data_path='scale',frame=1)
        first=round(FPS*(.8+abs(math.sin(phase))*1.4))
        for f in range(first,end-3,round(FPS*(2.6+.5*abs(math.cos(phase))))):
            for df,opening in [(0,1),(1,.14),(2,.14),(3,1)]:
                lids.scale.z=opening;lids.keyframe_insert(data_path='scale',frame=f+df)
    return c


def move_actor(c,x0,z0,x1,z1,end_fraction=.5):
    end=bpy.context.scene.frame_end
    root=c['root']
    scale=root.scale.x
    root.animation_data_clear()
    arrive=max(5,round(end*end_fraction))
    delta=x1-x0
    if c['kind']=='blue_bird':
        for side in ('left_foot','right_foot'):
            foot=c['parts'][side]
            for f,extension in [(max(1,arrive-5),.43),(arrive,1)]:
                foot.scale.z=extension
                foot.location.z=.49*(1-extension)
                foot.keyframe_insert(data_path='scale',index=2,frame=f)
                foot.keyframe_insert(data_path='location',index=2,frame=f)
        shadow=ellipse('landing_shadow',0,0,scale*.67,scale*.09,'#c49b62',1)
        shadow.location=(x1,0,z1-.015)
        for f,s in [(1,.001),(max(2,arrive-5),.2),(arrive,1)]:
            shadow.scale=(s,1,s)
            shadow.keyframe_insert(data_path='scale',frame=f)
        # End the last wingbeat on touchdown and fold the flight feathers.
        for side,sign in [('left_arm',1),('right_arm',-1)]:
            wing=c['parts'][side]
            wing.animation_data_clear()
            for f in range(1,arrive,2):
                wing.rotation_euler.y=sign*(.52+.52*math.sin((f-1)/FPS*10.4))
                wing.keyframe_insert(data_path='rotation_euler',index=1,frame=f)
            for f,angle in [(arrive,.72),(arrive+2,.23),(arrive+4,0)]:
                wing.rotation_euler.y=sign*angle
                wing.keyframe_insert(data_path='rotation_euler',index=1,frame=f)
    if c['kind']=='penguin':
        poses=[(1,x0,z0,-1.16),(round(arrive*.64),x1-delta*.11,z1,-1.15),
               (arrive,x1+delta*.055,z1,-.23),(arrive+2,x1-.10,z1,.11),
               (arrive+5,x1,z1,0)]
    else:
        poses=[(1,x0,z0,-.58),(round(arrive*.45),x0+delta*.62,z0-.8,-.42),
               (arrive-2,x1+.25,z1+.32,.23),(arrive,x1,z1,.08),
               (arrive+2,x1-.11,z1+.15,-.04),(arrive+5,x1,z1,0)]
    for f,px,pz,tilt in poses:
        root.location=(px,-2,pz)
        root.rotation_euler.y=tilt
        squash=.93 if f==arrive else 1
        root.scale=(scale/squash,scale,scale*squash)
        for prop in ('location','rotation_euler','scale'):
            root.keyframe_insert(data_path=prop,frame=f)
        if 'shadow' in c:
            c['shadow'].location.x=px
            c['shadow'].keyframe_insert(data_path='location',frame=f)


def group(layout=None,expression='happy',sunset=False):
    poses=layout or [('frog',-6.4,.78),('rabbit',-3.9,.82),('chick',-1.5,.85),('penguin',1.1,.84),('bear',4,.88),('blue_bird',6.8,.74)]
    return {kind:actor(kind,x,-2.6,s,expression) for kind,x,s in poses}


def pancake(x=0,z=-1.8,s=1,triangle=False,slices=False):
    root=empty('pancake')
    ellipse('plate_rim',x,z-.16,2.15*s,.55*s,'#fdfbf0',-.6,outline=.04)
    ellipse('pancake_side',x,z,1.95*s,.58*s,'#bd864a',-.8,outline=.04)
    ellipse('pancake_top',x,z+.18,1.95*s,.55*s,'#f0c574',-.9)
    ellipse('pancake_toast',x,z+.20,1.73*s,.40*s,'#e7af60',-1)
    rect('butter',x+.1*s,z+.32*s,.44*s,.18*s,'#fff0a3',-1.1,r=.04)
    for dx,dz,radius in [(-1.2,.19,.11),(-.84,.06,.07),(.92,.18,.10),(.61,.38,.07)]:
        ellipse('toasted_spot',x+dx*s,z+dz*s,radius*s,radius*.30*s,'#be813f',-1.05)
    scene=bpy.context.scene
    for lane in range(3):
        pts=[(x+s*(lane-.8)*.40+.07*s*math.sin(i*.5+lane),z+s*(.52+i*.06)) for i in range(10)]
        steam=line('pancake_steam',pts,'#fff7df',.025*s,-1.17)
        last=scene.frame_end if scene.get('shot_number')!=24 else max(3,scene.frame_end//3)
        for f in range(1,last+1,max(2,FPS//4)):
            t=(f-1)/FPS
            steam.location=(.10*s*math.sin(t*3+lane),0,.09*s*math.sin(t*2.3+lane))
            steam.keyframe_insert(data_path='location',frame=f)
        visible_between(steam,1,last)
    if triangle:
        pts=[(x+1.65*s*math.cos(a),z+.19+ .47*s*math.sin(a)) for a in [math.pi/2,math.pi/2+math.tau/3,math.pi/2+2*math.tau/3]]
        line('chocolate_triangle',pts,'#825439',.055,-1.2,True)
    if slices:
        for a in [0,math.pi/3,math.pi*2/3]:line('six_equal_slices',[(x-1.85*s*math.cos(a),z+.19-.5*s*math.sin(a)),(x+1.85*s*math.cos(a),z+.19+.5*s*math.sin(a))],CREAM,.04,-1.3)
    return root


def circle_diagram(x=2.5,z=.4,r=2.4,method=0,triangle=True):
    end=bpy.context.scene.frame_end
    # Reveal the construction in reading order and leave the comparison in view.
    def trace(stroke,start,finish):
        for part,amount in [(start,0),(finish,1)]:
            stroke.data.bevel_factor_end=amount
            stroke.data.keyframe_insert(data_path='bevel_factor_end',frame=max(1,round(end*part)))
    ellipse('probability_disk',x,z,r,r,'#fff4d4',-.5,outline=.045)
    if method==3:
        region=ellipse('central_half_radius',x,z,r/2,r/2,'#91c8a2',-.6)
        visible_between(region,round(.39*end),end)
        ring=line('central_half_boundary',[(x+r*.5*math.cos(i*math.tau/64),z+r*.5*math.sin(i*math.tau/64)) for i in range(65)],TEAL,.035,-.74)
        trace(ring,.30,.40)
    if triangle:
        orientation=0 if method==1 else math.pi/2
        pts=[(x+r*math.cos(orientation+i*math.tau/3),z+r*math.sin(orientation+i*math.tau/3)) for i in range(3)]
        tri=line('equilateral_triangle',pts+[pts[0]],'#936944',.033,-.8)
        if bpy.context.scene.get('shot_number')==15:trace(tri,.12,.69)
    if method==1:
        pts=[(x+r*math.cos(a),z+r*math.sin(a)) for a in [math.pi*2/3+i*math.pi*2/3/50 for i in range(51)]]
        trace(line('favorable_120_degree_arc',pts,TEAL,.13,-1),.30,.49)
        chord=line('sample_chord',[(x+r,z),(x-r,z)],'#bc543f',.065,-1.2)
        ellipse('fixed_endpoint',x+r,z,.11,.11,INK,-1.4)
        p=ellipse('moving_endpoint',x-r,z,.13,.13,'#e38c73',-1.5)
        for f in range(1,bpy.context.scene.frame_end+1,3):
            t=f/end
            a=.16*math.pi+min(t/.80,1)*2.88*math.pi
            p.location=(r+r*math.cos(a),0,r*math.sin(a));p.keyframe_insert(data_path='location',frame=f)
            point=chord.data.splines[0].points[1]
            point.co=(x+r*math.cos(a),-1.2,z+r*math.sin(a),1)
            point.keyframe_insert(data_path='co',frame=f)
        visible_between(text('120°',x-r*.63,z+.54,.31,TEAL),round(end*.46),end)
    if method==2:
        line('radius',[(x,z),(x+r,z)],INK,.025,-1)
        trace(line('near_half_radius',[(x,z),(x+r/2,z)],TEAL,.10,-1.1),.25,.41)
        xx=x+r*.28;h=math.sqrt(r*r-(xx-x)**2)
        chord=line('perpendicular_chord',[(xx,z-h),(xx,z+h)],'#bc543f',.065,-1.2)
        point=ellipse('radius_point',xx,z,.12,.12,INK,-1.4)
        for f in range(1,bpy.context.scene.frame_end+1,4):
            t=min(f/end/.83,1)
            d=r*(.56+.34*math.cos(math.pi*t*3));h=math.sqrt(r*r-d*d)
            point.location.x=x+d-xx;point.keyframe_insert(data_path='location',frame=f)
            for p,zz in zip(chord.data.splines[0].points,[z-h,z+h]):
                p.co=(x+d,-1.2,zz,1);p.keyframe_insert(data_path='co',frame=f)
        tick=line('half_radius_tick',[(x+r/2,z-.11),(x+r/2,z+.11)],TEAL,.035,-1.37)
        visible_between(tick,round(end*.39),end)
        visible_between(text('r / 2',x+r*.28,z-.5,.29,TEAL),round(end*.39),end)
    if method==3:
        xx=x+r*.23;h=math.sqrt(r*r-(xx-x)**2)
        chord=line('midpoint_chord',[(xx,z-h),(xx,z+h)],'#bc543f',.065,-1.2)
        point=ellipse('chosen_midpoint',xx,z,.12,.12,INK,-1.4)
        for f in range(1,bpy.context.scene.frame_end+1,4):
            t=min(f/end/.83,1)
            a=.2+t*math.pi*2.4;d=r*(.49+.28*math.cos(3*t*math.pi));dx=d*math.cos(a);dz=d*math.sin(a);h=math.sqrt(r*r-d*d)
            point.location=(x+dx-xx,0,dz);point.keyframe_insert(data_path='location',frame=f)
            for p,sign in zip(chord.data.splines[0].points,[-1,1]):
                p.co=(x+dx-sign*h*math.sin(a),-1.2,z+dz+sign*h*math.cos(a),1);p.keyframe_insert(data_path='co',frame=f)
        line('half_radius',[(x,z),(x+r/2,z)],TEAL,.025,-1.3)
    ellipse('circle_center',x,z,.055,.055,INK,-1.6)


def target(x=4,z=.5,r=2):
    for i,color in enumerate(['#faf2d7','#e4af87','#f8eac8','#aacdc3','#f9e6bd']):ellipse('dart_target_ring',x,z,r*(1-i*.18),r*(1-i*.18),color,-.5-i*.03,outline=.025 if i==0 else 0)
    line('target_horizontal',[(x-r,z),(x+r,z)],'#b29678',.018,-.8)
    line('target_vertical',[(x,z-r),(x,z+r)],'#b29678',.018,-.8)
    ellipse('ideal_center',x,z,.055,.055,INK,-1)


def dart(x,z,s=1):
    root=empty('dart')
    line('dart_shaft',[(0,0),(-.7*s,.36*s)],INK,.035,-3,parent=root)
    poly('dart_feather',[(-.48*s,.26*s),(-.82*s,.26*s),(-.78*s,.55*s)],'#e08670',-3.1,root)
    root.location=(x,0,z);return root


def honey(x,z,s=1):
    rect('honey_jar',x,z,.72*s,.9*s,'#e7ad55',-2,r=.15*s)
    rect('jar_lid',x,z+.47*s,.8*s,.16*s,'#8e684c',-2.1,r=.03)
    rect('honey_label',x,z,.56*s,.34*s,CREAM,-2.1,r=.03)
    text('HONEY',x,z,.13*s,'#9b7044',y=-2.2)


def animate_speech(c,e):
    if c.get('facing')=='back' or c['root'].scale.x<.5:return
    start=max(1,round(e['offset_seconds']*FPS)+1)
    stop=min(bpy.context.scene.frame_end,round((e['offset_seconds']+(e.get('duration_seconds') or e['estimated_duration_seconds']))*FPS))
    levels=LIP_LEVELS.get(e['id'])
    if not levels:
        raise ValueError('Missing measured voice envelope for '+e['id'])
    kind=c['kind']
    if kind=='blue_bird':
        jaw=c['parts']['beak_jaw']
        gape=c['parts']['beak_gape']
        for f in range(max(1,start-1),stop+2):
            level=levels[min(f-start,len(levels)-1)] if start<=f<=stop else 0
            jaw.rotation_euler.y=-.40*level
            gape.scale.z=level
            jaw.keyframe_insert(data_path='rotation_euler',index=1,frame=f)
            gape.keyframe_insert(data_path='scale',index=2,frame=f)
        return
    bird=kind in ['chick','penguin']
    z=1.94 if kind=='penguin' else 1.39 if bird else 1.44 if kind=='frog' else 1.29
    lip=ellipse('speech_mouth',0,0,.095 if bird else .15,.074 if bird else .12,INK,-.39,parent=c['root'])
    lip.location.z=z
    lip.hide_render=True;lip.keyframe_insert(data_path='hide_render',frame=1)
    originals=[o for o in c['expressions'][c['expression']] if '_mouth' in o.name or '_tongue' in o.name]
    for o in originals:o.hide_render=False;o.keyframe_insert(data_path='hide_render',frame=1)
    last_open=None
    for f in range(start,stop+1):
        level=levels[min(f-start,len(levels)-1)]
        opened=level>.10
        if opened!=last_open:
            lip.hide_render=not opened;lip.keyframe_insert(data_path='hide_render',frame=f)
            for o in originals:
                o.hide_render=opened;o.keyframe_insert(data_path='hide_render',frame=f)
            last_open=opened
        if opened:
            lip.scale=(.65+.52*level,1,.18+1.28*level)
            lip.keyframe_insert(data_path='scale',frame=f)
    lip.hide_render=True;lip.keyframe_insert(data_path='hide_render',frame=stop+1)
    for o in originals:o.hide_render=False;o.keyframe_insert(data_path='hide_render',frame=stop+1)
    arm=c['parts'].get('right_arm')
    if arm:
        emphasis={'bear':.83,'chick':.70,'rabbit':.51,'frog':.38,'penguin':.35}[kind]
        for f in range(start,stop+1,max(2,FPS//3)):
            window=levels[f-start:f-start+max(2,FPS//3)]
            energy=sum(window)/len(window) if window else 0
            arm.rotation_euler.y=-emphasis*energy
            arm.keyframe_insert(data_path='rotation_euler',frame=f)
        for f in [max(1,start-2),min(bpy.context.scene.frame_end,stop+2)]:
            arm.rotation_euler.y=0;arm.keyframe_insert(data_path='rotation_euler',frame=f)


def cue_subtitles(shot, overlay):
    if not shot['entries']:
        return
    paper=rect('subtitle_paper',0,-4.83,20.1,1.68,'#fff6df',-8,parent=overlay)
    rule=rect('subtitle_top_edge',0,-3.995,20.1,.035,'#d4a873',-8.1,parent=overlay)
    for entry in shot['entries']:
        cast=[c for c in CAST if c['kind']==entry['character']]
        if cast:
            animate_speech(max(cast,key=lambda c:c['root'].scale.x),entry)
    shot_cues=list(cues(shot,FPS))
    # Keep the paper steady through exchanges, clearing it for long reaction holds.
    for obj in (paper,rule):
        visible_between(obj,max(1,shot_cues[0][0]-2),shot_cues[-1][1]+2)
    for start,stop,label,character,body in shot_cues:
        accent=COLORS[character]
        name_size=.27 if len(label)>5 else .42
        objects=[
            rect('speaker_mark',-9.23,-4.79,.105,.68,accent,-8.15,parent=overlay),
            text(label,-9.0,-4.78,name_size,INK,'LEFT',-8.2,'speaker',overlay),
            text(body,1.05,-4.81,.465,INK,'CENTER',-8.2,'dialogue',overlay),
        ]
        for obj in objects:
            visible_between(obj,start,stop-1)


def compose(n):
    end=bpy.context.scene.frame_end
    if n==50:
        background('board');text('きょうの定理',0,3.8,.56,'#f7df9c')
        text('コルモゴロフの公理',0,2.7,.47,CREAM)
        for first,z,label,body in [(4,1.45,'01','P(A) ≥ 0'),(15,.25,'02','P(Ω) = 1'),(30,-1.15,'03','P(A₁ ∪ A₂ ∪ …) = Σ P(Aₙ)')]:
            number=text(label,-7,z,.35,'#e9b877')
            axiom=text(body,-5.7,z,.63,CREAM,'LEFT')
            for obj in [number,axiom]:visible_between(obj,first,end)
        note=text('03 は互いに素な可算個の事象について',-4.05,-2.40,.36,'#bed6ce')
        visible_between(note,30,end)
        actor('penguin',7,-3.3,.7,'happy')
        return
    if n==28:
        background('board');text('確率を話すための、三つ組',0,3.7,.48,CREAM)
        text('( Ω, ℱ, P )',0,2.6,.62,'#f7df9c')
        for i,(symbol,a,b) in enumerate([('Ω','標本空間','起こりうること全部'),('ℱ','σ-加法族','確率を聞いていい出来事'),('P','確率測度','その大きさ')]):
            x=(i-1)*6
            first=max(1,round(end*(.02,.23,.50)[i]))
            card=rect('probability_card',x,-.2,5.5,4.2,'#fff2d6',-1,r=.26)
            labels=[text(symbol,x,1.05,.88,TEAL),text(a,x,-.1,.42,INK),text(b,x,-1.15,.31,INK)]
            for obj in [card]+labels:visible_between(obj,first,end)
            pulse=rect('card_underline',x,-2,4.1,.12,'#cc9049',-2)
            visible_between(pulse,first,round(end*(.23,.50,1)[i]))
        text('F は Ω の部分集合のうち、確率を割り当てるものの集まり',0,-3.05,.27,'#c6ddd5')
        return
    if n in [18,19,20]:
        background('meadow');method=n-17;kind=['frog','rabbit','bear'][method-1]
        heading(['ふちの２点を選ぶ','半径の上の点を選ぶ','円の中から中点を選ぶ'][method-1])
        actor(kind,-5.8,-2.8,1.34,'thinking','talk');circle_diagram(2.6,.1,2.7,method)
        placard(['円周上で一様','距離を一様に','面積に関して一様'][method-1],-5.5,2.53,.46)
        badge=rect('answer_backing',-5.5,1.30,3.35,1.03,TEAL,-2,r=.48)
        answer=text(['1 / 3','1 / 2','1 / 4'][method-1],-5.5,1.3,.65,CREAM)
        formula=placard(['120° / 360° = 1 / 3','(r / 2) / r = 1 / 2','(r / 2)² / r² = 1 / 4'][method-1],2.6,-3.15,.46)
        for o in (badge,answer,formula):visible_between(o,round(end*.70),end)
        return
    if n==39:
        background('board');text('どの一点も確率０。的全体の確率は１。',0,3.9,.46,CREAM)
        actor('penguin',-6.5,-3.1,.92,'thinking','talk')
        circle_diagram(2.4,.4,2.35,0,False)
        rng=random.Random(39)
        for i in range(160):
            a=rng.random()*math.tau;r=2.3*math.sqrt(rng.random())
            p=ellipse('uncountably_many_illustration',2.4+r*math.cos(a),.4+r*math.sin(a),.035,.035,TEAL,-1)
            visible_between(p,int(i/160*end*.65)+1,end)
        formula=text('P(A₁ ∪ A₂ ∪ …) = Σ P(Aₙ)',1.2,-2.6,.43,CREAM)
        note=text('互いに素な事象。足し合わせられるのは「可算個」まで。',1.2,-3.25,.30,'#f7df9c')
        for obj in (formula,note):visible_between(obj,round(end*.49),end)
        return
    if n in [1,2,3,4,5,6,7]:
        background('sea' if n==1 else 'beach')
        if n==1:
            heading('ランダム島へ')
            boat=empty('eggshell_boat')
            shell=[(-1,-.05),(-.86,-.52),(-.4,-.78),(.4,-.78),(.86,-.52),(1,-.05),(.7,-.16),(.45,.1),(.1,-.1),(-.2,.1),(-.55,-.1)]
            poly('eggshell',shell,'#fff9df',-2,boat)
            line('shell_edge',shell,INK,.04,-2.1,True,boat)
            for f in range(1,end+1,2):
                t=(f-1)/(end-1);wave=math.sin(t*math.tau*2.5)
                boat.location=(-7+8.1*t,0,-.78+.17*wave)
                boat.rotation_euler.y=.10*math.cos(t*math.tau*2.5)
                boat.keyframe_insert(data_path='location',frame=f);boat.keyframe_insert(data_path='rotation_euler',frame=f)
            boat.scale=(1.25,1,1.25)
            for j in range(3):
                line('bow_wake',[(-1-j*.38,-.48-j*.06),(-1.8-j*.47,-.50-j*.06),(-2.1-j*.40,-.43-j*.06)],'#e4f8ed',.025,0,parent=boat)
            c=actor('chick',0,-1,.68,'neutral');c['root'].parent=boat;c['root'].animation_data_clear();c['root'].location=(0,-1.2,-.15)
            placard('天気も、木の実も、サイコロしだい。',0,-3.8,.44)
        elif n==2:
            actor('chick',-3.3,-2.5,1,'thinking','talk')
            rect('signpost',3,-1,.18,3.7,'#ae8d65',-.2)
            rect('welcome_sign',3,.5,7,2.7,'#f8edcb',-.3,r=.1)
            text('ようこそ\nランダム島へ',3,.75,.65,TEAL)
            text('天気も木の実も サイコロしだい',3,-.32,.25,INK)
        elif n==3:
            actor('chick',-3.6,-2.6,1,'surprise')
            c=actor('blue_bird',3,-2.6,1,'happy','fly');move_actor(c,7,4.7,2.6,-2.6,.25)
            tag('ルリ',3,1.5,size=.38)
        elif n==4:
            actor('chick',-1,-2.6,1.1,'surprise')
            cloud(-1,2.1,1.1,-1,'#9fb9c3')
            for i in range(26):
                x=-2.15+(i%9)*.29
                drop=line('localized_rain',[(x,1.68),(x-.12,1.33)],'#358ca8',.033,-3)
                first=1+(i*3)%8
                for f in range(first,int(end*.58),9):
                    keyloc(drop,[(f,(0,0,0)),(f+7,(-.20,0,-3.25))])
                    visible_between(drop,f,min(f+7,int(end*.58)))
            for j,col in enumerate(['#eaa09a','#f1cf8a','#afc99d','#91c8d2']):
                pts=[(2.5+(2-j*.12)*math.cos(a),-.1+(2-j*.12)*math.sin(a)) for a in [i*math.pi/48 for i in range(49)]]
                arc=line('rainbow',pts,col,.095,0)
                for f,extent in [(int(end*.54),0),(int(end*.78),1)]:
                    arc.data.bevel_factor_end=extent;arc.data.keyframe_insert(data_path='bevel_factor_end',frame=f)
            tag('ころころ → 雨 → 晴れ！',4,-2.1,size=.34)
        elif n==5:
            actor('chick',-.8,-2.9,1.6,'thinking','talk');tag('ランダムって、なに？',4,1.1,size=.44,w=7.5)
        elif n==6:
            actor('chick',-3.3,-2.6,1,'surprise');c=actor('penguin',3,-2.7,1,'thinking','talk');move_actor(c,11,-2.7,2.4,-2.7,.38)
            for i,z in enumerate([-1.9,-2.2,-2.5]):
                streak=line('sliding_speed',[(5.3+i*.5,z),(8.5+i*.2,z)],'#80aabe',.052,-1)
                visible_between(streak,2,int(end*.38))
            tag('ピー',3,1.6,size=.36)
        else:actor('chick',0,-2.8,1.55,'surprise','talk');placard('６話？',4,1.48,.73)
        return
    if n==51:
        background('meadow',True);heading('次回 「クマのはちみつ必勝法」')
        actor('bear',-.5,-2.6,1.5,'happy','talk')
        guest=actor('chick',5.45,-2.7,.89,'happy','talk')
        entrance=empty('piyo_peeks_in');guest['root'].parent=entrance
        keyloc(entrance,[(1,(6.5,0,0)),(round(end*.42),(6.5,0,0)),(round(end*.57),(0,0,.12)),(round(end*.61),(0,0,0))])
        if 'shadow' in guest:guest['shadow'].parent=entrance
        for x,z,s in [(-4,-2,.9),(-3.2,-1.2,.9),(-4.3,-.9,.9),(3.2,-2,1),(4.1,-1.2,1),(3.1,-.3,.9)]:honey(x,z,s)
        placard('次回も、ほとんど確実に！',0,2.7,.52)
        return
    sunset=n>=45
    background('picnic',sunset)
    if n==9:
        heading('ようこそ ピヨ');group();pancake(0,-2.9,.65)
    elif n==10:
        actor('frog',0,-2.8,1.45,'happy','talk');heading('ケロ');tag('池のふちが好き',4,1,size=.4)
    elif n==11:
        actor('rabbit',-3.5,-2.8,1.08,'happy','talk');pancake(2,-2.3,1.1)
        line('ruler',[(0,-.75),(4,-.75)],'#9a7957',.1,-1.8)
        for i in range(21):line('ruler_mark',[(i*.2,-.69),(i*.2,-.49 if i%5==0 else -.59)],CREAM,.015,-2)
        heading('ミミ：きちょうめん');tag('半径 20 cm',3,1.2,size=.42)
    elif n==12:
        actor('bear',-.8,-2.8,1.52,'happy','talk');actor('chick',-4.6,-2.7,.83,'thinking')
        heading('ゴロー：なんでも大きく考える');placard('期待値は ∞ ！',4,1.1,.65)
    elif n==13:
        actor('blue_bird',0,.1,1.15,'happy','fly');actor('rabbit',-5,-2.8,.9,'thinking');heading('ルリは、お空から参加！')
    elif n==14:
        actor('rabbit',-5,-2.8,1,'thinking','talk');actor('chick',-1.5,-2.8,1,'thinking','talk');actor('penguin',5,-2.8,1,'neutral')
        tag('島でいちばん頭がいい',4.5,1.5,size=.35,w=7)
    elif n in [15,16]:
        actor('chick',-6,-2.8,1.05,'happy','talk');heading('歓迎のお礼に、パンケーキのゲーム！' if n==15 else '弦は、三角形の辺より長い？')
        circle_diagram(2,.2,2.6,0)
        if n==16:
            line('long_chord',[(-.4,-.8),(4.4,1.2)],TEAL,.07,-1.5)
            tag('切り口＝弦',6.3,1.6,size=.34)
        placard('円に内接する正三角形',2,-3,.43)
    elif n==17:
        actor('penguin',-.6,-2.8,1.43,'thinking','talk');actor('chick',-4.3,-2.7,.92,'surprise');tag('……それ、可測？',4.4,1.5,size=.5,w=7)
    elif n in [21,22]:
        for k,x,ans in [('frog',-5,'1 / 3'),('rabbit',0,'1 / 2'),('bear',5,'1 / 4')]:
            actor(k,x,-2.9,1.08,'thinking','talk');tag(ans,x,2.1,size=.66,w=3.3)
        if n==21:heading('どれが正しいの！？')
    elif n==23:
        actor('chick',0,-2.9,1.4,'surprise','talk')
        for x,z,ans in [(-5,1,'1 / 3'),(0,3,'1 / 2'),(5,1,'1 / 4')]:tag(ans,x,z,size=.6,w=3.3)
    elif n==24:
        group(expression='sad');pancake(0,-2.9,.7);heading('計算は、みんな合っているのに……')
    elif n in [25,26,27]:
        if n==27:
            actor('penguin',-4,-2.9,1.34,'thinking','talk')
            placard('「ランダムに」は\n選び方を決めて、はじめて。',3,.8,.61)
            tag('どの測度で選ぶか',3,-1.3,size=.49,w=8)
        else:
            actor('chick',-4,-2.8,1.04,'sad','talk');c=actor('penguin',2,-2.8,1.06,'thinking','talk');pancake(5,-2.7,.65)
            if n==25:move_actor(c,11,-2.8,1,-2.8,.35);heading('三人とも、正しい。')
            else:heading('ベルトランのパラドックス')
    elif n==29:
        actor('chick',0,-2.9,1.5,'thinking','talk');tag('聞いちゃダメな出来事？',4.8,1.8,size=.43,w=8)
    elif n==30:
        actor('penguin',-3,-2.9,1.25,'thinking','talk')
        for i in range(12):ellipse('vitali_mist',3.5+math.sin(i*2)*1.4,.6+math.cos(i*3)*.8,1.05,.75,'#b3b0b9',0)
        text('ヴィタリ集合',3.6,.7,.57,INK);tag('数学科２年で会おう',3.6,-1.2,size=.38,w=7)
    elif n==31:
        actor('rabbit',-4.5,-2.8,1,'thinking','talk');actor('penguin',.2,-2.8,1,'thinking','talk');target(6,.1,1.6);heading('選び方を、決めよう。')
    elif n==32:
        actor('bear',-3,-2.9,1.24,'happy','talk');actor('frog',3,-2.9,1.24,'thinking','talk')
        tag('まだ投げてないケロ',3.5,1.7,size=.4,w=8)
    elif n in [33,34,35,36]:
        target(4.3,.3,2.5 if n!=34 else 3)
        if n==34:
            actor('penguin',-6,-2.8,.95,'thinking','talk');actor('chick',-3,-2.8,.85,'thinking')
            tag('一点の面積は０ → 確率０',3.8,3.6,size=.39,w=10)
            placard('一様に点を選ぶ、理想化したモデル',4,-3.26,.39)
        elif n==36:
            d=dart(4.3,.3,1.4);tag('ど真ん中。',-3.9,.8,size=.7,w=6)
        else:
            pitcher=actor('chick',-4.2,-2.8,1.22,'thinking' if n==33 else 'surprise')
            d=dart(-3,-.95,.95)
            arm=pitcher['parts']['right_arm']
            if n==35:
                for t,px,pz,tilt in [(0,-3,-.95,0),(.13,-3.52,-.43,-.28),(.24,-3.44,-.39,-.28),
                                     (.42,-1.88,.51,.02),(.64,.45,1.08,.21),(.82,2.78,.88,.38),(1,4.3,.3,.50)]:
                    f=1+round((end-1)*t)
                    d.location=(px,0,pz);d.rotation_euler.y=tilt
                    d.keyframe_insert(data_path='location',frame=f);d.keyframe_insert(data_path='rotation_euler',frame=f)
                for t,angle in [(0,-1.1),(.20,-2.1),(.38,-.98),(.5,-.48),(1,-.20)]:
                    arm.rotation_euler.y=angle;arm.keyframe_insert(data_path='rotation_euler',frame=1+round(t*(end-1)))
                path=[(-2.8+7*t,.05+3.5*t*(1-t)+.28*t) for t in [i/40 for i in range(41)]]
                trail=line('dart_air_trail',path,'#fff7de',.034,-1.2)
                for t,extent in [(.30,0),(.67,.53),(.98,1)]:
                    trail.data.bevel_factor_end=extent;trail.data.keyframe_insert(data_path='bevel_factor_end',frame=max(1,round(end*t)))
                for t,extent in [(.31,0),(.70,.39),(1,.98)]:
                    trail.data.bevel_factor_start=extent;trail.data.keyframe_insert(data_path='bevel_factor_start',frame=max(1,round(end*t)))
            if n==33:
                for f in range(1,end+1,2):
                    d.location.z=-.95+.055*math.sin(f*.8)
                    d.rotation_euler.y=.07*math.sin(f*.8)
                    d.keyframe_insert(data_path='location',frame=f);d.keyframe_insert(data_path='rotation_euler',frame=f)
                arm.rotation_euler.y=-1.1
                for kind,x,s in [('frog',-8.4,.55),('rabbit',-6.6,.55),('penguin',-1.9,.6),('bear',-.2,.6)]:actor(kind,x,-2.8,s,'thinking')
                actor('blue_bird',-6.5,1.3,.5,'thinking','fly')
            heading('いざ、ダーツ！' if n==33 else '……えいっ！')
    elif n==37:
        actor('chick',0,-2.9,1.6,'surprise','talk');heading('確率０なのに、起きちゃった！')
        for i in range(18):
            a=i*math.tau/18;line('surprise_ray',[(3.3*math.cos(a),.3+3.3*math.sin(a)),(4.1*math.cos(a),.3+4.1*math.sin(a))],'#d2ae72',.035,0)
    elif n==38:
        actor('bear',-6,-2.8,1.1,'surprise','talk');circle_diagram(2.5,.3,2.55,0,False)
        rot=empty('any_diameter')
        line('diameter',[(-2.55,0),(2.55,0)],TEAL,.065,-1.2,parent=rot);rot.location=(2.5,0,.3)
        for f in [1,end]:rot.rotation_euler.y=(f-1)/end*math.tau;rot.keyframe_insert(data_path='rotation_euler',frame=f)
        heading('中点が中心 → 切り口は直径');placard('向きは、まだ決まらない。',2.5,-3,.43)
    elif n in [40,41]:
        actor('rabbit',-6,-2.9,1.15,'happy','talk')
        if n==40:
            circle_diagram(1.5,.3,2.7,0,False)
        else:
            ellipse('serving_plate',1.5,.3,3.12,3.12,'#fff7df',-.44,outline=.05)
            cake=ellipse('uncut_pancake',1.5,.3,2.7,2.7,'#edbe76',-.6)
            divide=min(end-2,round(3*FPS))
            visible_between(cake,1,divide-1)
        for i in range(3 if n==41 else 1):
            a=i*math.pi/3
            o=line('fair_cut',[(1.5-2.7*math.cos(a),.3-2.7*math.sin(a)),(1.5+2.7*math.cos(a),.3+2.7*math.sin(a))],'#bd8657',.045,-1.5)
            first=round((.5+i)*FPS) if n==41 else max(2,round(end*.15))
            for f,extent in [(first,0),(first+3,1)]:
                o.data.bevel_factor_end=extent;o.data.keyframe_insert(data_path='bevel_factor_end',frame=f)
            if n==41:visible_between(o,first,divide-1)
        heading('３本の直径で、６等分。' if n==41 else 'どの向きにも、切れる。')
        if n==41:
            for i,k in enumerate(['chick','penguin','rabbit','frog','bear','blue_bird']):
                a=(i+.5)*math.tau/6
                pts=[(1.5,.3)]+[(1.5+2.7*math.cos(theta),.3+2.7*math.sin(theta)) for theta in [(i+j/18)*math.pi/3 for j in range(19)]]
                wedge=poly('equal_pancake_wedge',pts,'#edbe76',-.65)
                rim=line('browned_edge',pts,'#a36c3e',.035,-.75,True)
                keyloc(wedge,[(divide,(0,0,0)),(divide+5,(.23*math.cos(a),0,.23*math.sin(a)))])
                visible_between(wedge,divide,end);visible_between(rim,divide,end);rim.parent=wedge
                icon=actor(k,1.5+1.63*math.cos(a),.3+1.63*math.sin(a)-.38,.30,'happy')
                # Scale the whole icon so expression-specific visibility is preserved.
                reveal=empty('slice_recipient');reveal.parent=wedge
                center=icon['root'].location.copy()
                reveal.location=center;icon['root'].parent=reveal
                icon['root'].animation_data_clear();icon['root'].location=(0,0,0)
                for f,s in [(divide-1,.0001),(divide+4,1.08),(divide+7,1)]:
                    reveal.scale=(s,)*3;reveal.keyframe_insert(data_path='scale',frame=f)
            placard('みんな、同じ大きさ。',1.5,-3.41,.43)
    elif n==42:
        for k,x in [('frog',-5),('rabbit',0),('bear',5)]:actor(k,x,-2.9,1.1,'happy','talk')
        heading('なかなおり。')
    elif n==43:
        actor('chick',0,-2.9,1.55,'happy','talk');heading('確率０の奇跡から、公平なひと口。')
    elif n==44:
        actor('rabbit',-3,-2.9,1.14,'happy','talk')
        ellipse('leaf_wrapper',3,-1.8,2,.7,'#8db679',-1,outline=.035)
        line('leaf_vein',[(1.1,-1.8),(4.8,-1.8)],'#5e9269',.025,-1.1)
        portion=poly('saved_pancake',[(2,-1.6),(4,-1.6),(2.7,-.3)],'#e8ba72',-1.2)
        keyloc(portion,[(1,(-2.75,0,1.25)),(round(end*.25),(-1.9,0,1.45)),(round(end*.50),(0,0,0))])
        flap=poly('folded_leaf_tip',[(3.23,-1.68),(4.79,-1.82),(3.40,-1.09)],'#6d9d64',-1.35)
        visible_between(flap,round(end*.55),end)
        tag('ルリちゃんの分',3,1.5,size=.44,w=7)
    elif n in [45,46]:
        cast=group(expression='happy' if n==45 else 'neutral')
        if n==46:
            for c in cast.values():set_facing(c,'back')
        if n==45:heading('確率０は「起こらない」ではない。')
        else:
            rect('almost_surely_panel',0,2.3,16,2.4,CREAM,-5,r=.3)
            text('almost surely',0,2.7,.72,TEAL);text('ほとんど確実に',0,1.7,.5,INK)
    elif n==47:
        c=actor('blue_bird',0,.5,1.1,'happy','fly')
        flight=empty('ruri_circling_away');c['root'].parent=flight
        for f in range(1,end+1,2):
            t=(f-1)/(end-1)
            flight.location=(-3.3+6.2*t+1.15*math.sin(t*math.tau),0,.26+.7*t+.32*math.sin(t*math.tau*1.5))
            s=1.2-.91*t;flight.scale=(-s,s,s)
            flight.keyframe_insert(data_path='location',frame=f);flight.keyframe_insert(data_path='scale',frame=f)
        heading('空からだと、パンケーキは点みたい！')
    elif n==48:
        c=actor('penguin',-.9,-2.9,1.58,'sad')
        arm=c['parts'].get('right_arm')
        if arm:
            for t,a in [(0,0),(.22,-.10),(.40,-.92),(.61,-.95),(.74,-.75),(.87,-.10),(1,0)]:
                arm.rotation_euler.y=a;arm.keyframe_insert(data_path='rotation_euler',frame=1+round(t*(end-1)))
    elif n==49:
        actor('chick',-3,-2.9,1.1,'thinking','talk');actor('penguin',3,-2.9,1.1,'neutral','talk')


def title_card():
    scene=bpy.context.scene
    end=scene.frame_end
    background('sea')
    panel=empty('letterpress_title')
    poly('title_drop_shadow',[(-8.6,-3.91),(5.55,-3.91),(6.0,3.8),(-8.23,3.8)],'#7c654b',-3.9,panel)
    poly('title_paper',[(-8.75,-3.73),(5.40,-3.78),(5.8,3.94),(-8.4,3.98)],'#fff1d0',-4,panel)
    line('top_print_rule',[(-7.65,2.77),(4.58,2.77)],'#b89c71',.015,-4.2,parent=panel)
    text('ほとんど確実に ともだち',-7.55,3.20,.36,TEAL,'LEFT',-5,'series_title',panel)
    text('第１話',4.36,3.20,.32,TEAL,'RIGHT',-5,'episode',panel)
    title=text('ランダムって\nなんですか？',-7.55,.26,1.12,'#193f44','LEFT',-5,'episode_title',panel)
    title.data.font=TITLE_FONT
    title.data.space_line=.93
    rect('imprint_rule',-6.82,-2.63,1.40,.08,'#d37346',-4.5,parent=panel)
    text('Almost Surely Friends',-5.82,-2.60,.35,'#7a6249','LEFT',-5,'english_title',panel)
    keyloc(panel,[(1,(-1.15,0,-.10)),(min(10,end),(.09,0,.02)),(min(16,end),(0,0,0))])
    # A die rolls onto the edge of the cover and settles on one.
    seal=empty('episode_die')
    seal.location=(6.1,-5,-.82)
    rect('die_rim',0,0,3.05,3.05,'#163f45',0,r=.4,parent=seal)
    rect('die_paper',0,.07,2.88,2.86,'#e27548',-.05,r=.34,parent=seal)
    ellipse('single_pip',0,.07,.39,.39,'#fff2d4',-.12,parent=seal)
    for f,px,a in [(1,9.8,-1.65),(min(13,end),5.92,.27),(min(20,end),6.1,.17)]:
        seal.location.x=px
        seal.rotation_euler.y=a
        seal.keyframe_insert(data_path='location',frame=f)
        seal.keyframe_insert(data_path='rotation_euler',frame=f)


def frame_shot(scene, overlay):
    """Camera blocking. Printed captions track the camera's frame exactly."""
    n=scene['shot_number']
    # Each tuple is (horizontal centre, vertical centre, horizontal field of view).
    closeups={
        5: (-.8,-.85,10.0), 7: (.7,-.7,12.3), 10: (0,-.9,9.3),
        17: (-1.95,-.64,13.0), 29: (0,-.8,9.6), 37: (0,-.35,12.7),
        43: (0,-.78,9.8), 48: (0,-.6,9.7)
    }
    twoshots={2:(.3,-.4,16.7),3:(0,-.1,16.0),4:(.3,.05,15.6),
              6:(.5,-.6,16.5),11:(-.5,-.55,16.9),12:(1.65,-.25,16.8),
              13:(-.55,.15,16.1),26:(.5,-.25,17.1),32:(0,-.52,15.2),
              44:(.1,-.23,16.0),49:(0,-.50,13.5)}
    if n in closeups or n in twoshots:
        x,z,width=(closeups|twoshots)[n]
        move=.28 if n%2 else -.28
        views=[(1,x-move,z+.04,width*1.065),(scene.frame_end,x,z,width)]
    elif n==1:
        views=[(1,-.95,.57,19.0),(scene.frame_end,.20,.20,17.7)]
    else:
        views=[(1,0,0,20)]
    for f,x,z,w in views:
        cam=scene.camera
        cam.location=(x,-50,z)
        cam.data.ortho_scale=w
        cam.keyframe_insert(data_path='location',frame=f)
        cam.data.keyframe_insert(data_path='ortho_scale',frame=f)
        overlay.location=(x,0,z)
        overlay.scale=(w/20,1,w/20)
        overlay.keyframe_insert(data_path='location',frame=f)
        overlay.keyframe_insert(data_path='scale',frame=f)


def make_scene(shot):
    CAST.clear()
    n=shot['shot'];scene=bpy.data.scenes.new(f'cut_{n:03d}')
    bpy.context.window.scene=scene
    scene.render.engine='BLENDER_WORKBENCH'
    scene.render.resolution_x=1280;scene.render.resolution_y=720;scene.render.resolution_percentage=100
    scene.render.fps=FPS;scene.frame_start=1;scene.frame_end=math.ceil(shot['duration_seconds']*FPS)
    scene.render.image_settings.file_format='PNG';scene.render.film_transparent=False
    scene.render.image_settings.color_mode='RGB';scene.render.image_settings.color_depth='8'
    scene.render.filepath=str(OUT/'render'/f'cut_{n:03d}'/'')+'/'
    scene.world=bpy.data.worlds.new(f'world_{n:03d}');scene.world.color=rgb('#d6edf0')
    shading=scene.display.shading;shading.light='FLAT';shading.color_type='TEXTURE'
    shading.show_shadows=False;shading.show_cavity=False;shading.show_specular_highlight=False
    shading.show_object_outline=False;shading.background_type='WORLD'
    scene.display.render_aa='8'
    scene.view_settings.view_transform='Standard'
    scene.view_settings.look='None';scene.view_settings.exposure=0;scene.view_settings.gamma=1
    camdata=bpy.data.cameras.new(f'camera_{n:03d}');cam=bpy.data.objects.new('delivery_camera',camdata);scene.collection.objects.link(cam)
    cam.location=(0,-50,0);cam.rotation_euler=(math.pi/2,0,0);camdata.type='ORTHO';camdata.ortho_scale=20
    scene.camera=cam
    scene['shot_number']=n;scene['source_duration_seconds']=shot['source_duration_seconds']
    scene['duration_seconds']=scene.frame_end/FPS;scene['dialogue']=json.dumps(shot['entries'],ensure_ascii=False)
    if n==8:title_card()
    else:compose(n)
    if n==36:
        grey={}
        for o in scene.objects:
            if o.animation_data:o.animation_data_clear()
            if o.type not in ['MESH','CURVE','FONT']:continue
            for slot in o.material_slots:
                m=slot.material
                if not m:continue
                if m.name not in grey:
                    copy=m.copy();c=m.diffuse_color;lum=.2126*c[0]+.7152*c[1]+.0722*c[2]
                    copy.diffuse_color=(lum,lum,lum,1)
                    if copy.use_nodes:
                        for node in copy.node_tree.nodes:
                            if node.type=='EMISSION':node.inputs[0].default_value=(lum,lum,lum,1)
                    grey[m.name]=copy
                slot.material=grey[m.name]
    overlay=empty('camera_caption_plane')
    cue_subtitles(shot,overlay)
    frame_shot(scene,overlay)
    scene.frame_set(1)
    return scene


def main():
    global FONT,MATHFONT,TITLE_FONT,LIP_LEVELS
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    p=argparse.ArgumentParser();p.add_argument('--cuts',default='');p.add_argument('--preview',action='store_true');p.add_argument('--output',default=str(OUT/'story1.blend'))
    opt=p.parse_args(args)
    OUT.mkdir(parents=True,exist_ok=True)
    shots=json.loads((HERE/'voice_manifest.json').read_text(encoding='utf-8'))['shots']
    lips=json.loads((OUT/'lip_sync.json').read_text(encoding='utf-8'))
    if lips['fps'] != FPS:
        raise ValueError('Soundtrack and scene frame rates differ')
    LIP_LEVELS=lips['entries']
    selected={int(s) for s in opt.cuts.split(',') if s} or set(range(1,52))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    # Font data is cleared by factory reset; load afterwards.
    FONT=bpy.data.fonts.load('C:/Windows/Fonts/YuGothM.ttc')
    MATHFONT=bpy.data.fonts.load('C:/Windows/Fonts/seguisym.ttf')
    TITLE_FONT=bpy.data.fonts.load('C:/Windows/Fonts/yumindb.ttf')
    initial=list(bpy.data.scenes)
    for shot in shots:
        if shot['shot'] in selected:
            scene=make_scene(shot)
            print('BUILT',scene.name,scene.frame_end,flush=True)
            if opt.preview:
                frame_path=scene.render.filepath
                scene.frame_set(max(1,min(scene.frame_end,round(scene.frame_end*.7))))
                scene.render.filepath=str(OUT/'previews'/f'cut_{shot["shot"]:03d}.png')
                bpy.ops.render.render(write_still=True)
                scene.render.filepath=frame_path
                scene.frame_set(1)
    for scene in initial:
        if scene.name in bpy.data.scenes:bpy.data.scenes.remove(scene)
    bpy.context.window.scene=bpy.data.scenes.get('cut_001') or list(bpy.data.scenes)[0]
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=opt.output,compress=True)
    manifest=[];start=0
    for shot in shots:
        frames=math.ceil(shot['duration_seconds']*FPS);duration=frames/FPS
        manifest.append({'shot':shot['shot'],'scene':f'cut_{shot["shot"]:03d}','frames':frames,'fps':FPS,'duration':duration,'start':start})
        start+=duration
    (HERE/'timeline.json').write_text(json.dumps({'fps':FPS,'duration':start,'shots':manifest},ensure_ascii=False,indent=2),encoding='utf-8')
    print('SAVED',opt.output,'DURATION',start,flush=True)


if __name__=='__main__':main()
