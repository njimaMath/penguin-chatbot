"""Editable, outlined mascot meshes for the Random Island episode.

Coordinates use X horizontally, Z upwards, with the camera on negative Y.
Every mascot root is at its feet. Nothing is loaded from external assets.
"""
from __future__ import annotations

import math
import bpy
from mathutils import Vector
from mathutils.geometry import tessellate_polygon


COLORS = {
    "ink": (0.027, 0.031, 0.036, 1),
    "white": (0.985, 0.960, 0.882, 1),
    "chick": (1.0, 0.725, 0.065, 1),
    "blue_bird": (0.025, 0.225, 0.63, 1),
    "rabbit": (0.98, 0.61, 0.70, 1),
    "frog": (0.42, 0.69, 0.105, 1),
    "bear": (0.68, 0.38, 0.16, 1),
    "penguin": (0.048, 0.058, 0.067, 1),
    "chick_shade": (0.95, 0.46, 0.057, 1),
    "blue_bird_shade": (0.022, 0.082, 0.29, 1),
    "rabbit_shade": (0.83, 0.40, 0.49, 1),
    "frog_shade": (0.29, 0.46, 0.085, 1),
    "bear_shade": (0.45, 0.21, 0.103, 1),
    "penguin_shade": (0.025, 0.030, 0.036, 1),
    "chick_light": (1.0, 0.85, 0.34, 1),
    "blue_bird_light": (0.09, 0.48, 0.80, 1),
    "blue_bird_throat": (0.53, 0.81, 0.86, 1),
    "blue_bird_bill": (0.98, 0.65, 0.18, 1),
    "blue_bird_feet": (0.61, 0.34, 0.14, 1),
    "rabbit_light": (1.0, 0.78, 0.82, 1),
    "frog_light": (0.63, 0.80, 0.27, 1),
    "bear_light": (0.81, 0.52, 0.27, 1),
    "penguin_light": (0.088, 0.109, 0.123, 1),
    "peach": (1.0, 0.52, 0.24, 1),
    "shell": (1.0, 0.99, 0.93, 1),
    "cream": (1.0, 0.89, 0.64, 1),
    "beak": (1.0, 0.52, 0.025, 1),
    "yellow": (1.0, 0.79, 0.04, 1),
    "pink": (1.0, 0.37, 0.53, 1),
    "tongue": (1.0, 0.43, 0.57, 1),
}


def _mat(key):
    name = "Mascot_" + key
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = COLORS[key]
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    shader = nodes.new("ShaderNodeEmission")
    shader.inputs["Color"].default_value = COLORS[key]
    shader.inputs["Strength"].default_value = 1
    mat.node_tree.links.new(shader.outputs[0], out.inputs["Surface"])
    return mat


def _empty(name, parent=None, location=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.location = location
    return obj


def _smooth(points, n=6):
    result = []
    for i in range(len(points)):
        p0, p1, p2, p3 = (points[(i + j) % len(points)] for j in (-1, 0, 1, 2))
        for k in range(n):
            t = k / n
            result.append(tuple(.5 * ((2 * p1[d]) + (-p0[d] + p2[d]) * t +
                (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t*t +
                (-p0[d] + 3*p1[d] - 3*p2[d] + p3[d]) * t*t*t) for d in (0, 1)))
    return result


def _line(name, points, parent, y=-.1, width=.026, color="ink", closed=False):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.resolution_u = 1
    curve.bevel_depth = width
    curve.bevel_resolution = 2
    curve.use_fill_caps = True
    spline = curve.splines.new("POLY")
    spline.points.add(len(points)-1)
    for p, (x, z) in zip(spline.points, points):
        p.co = (x, y, z, 1)
    spline.use_cyclic_u = closed
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.data.materials.append(_mat(color))
    return [obj]


def _shape(name, points, parent, color, y=0, outline=.026, smooth=False):
    if smooth:
        points = _smooth(points)
    verts = [Vector((x, y, z)) for x, z in points]
    tris = tessellate_polygon([verts])
    index = {tuple(v): i for i, v in enumerate(verts)}
    mesh = bpy.data.meshes.new(name)
    faces = tris if tris and isinstance(tris[0][0], int) else [[index[tuple(v)] for v in tri] for tri in tris]
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    mesh.materials.append(_mat(color))
    result = [obj]
    if outline:
        result += _line(name + "_outline", points, parent, y-.003, outline, closed=True)
    return result


def _oval(name, x, z, rx, rz, parent, color, y=0, outline=.026, angle=0):
    c, s = math.cos(angle), math.sin(angle)
    points = []
    for i in range(48):
        a = 2*math.pi*i/48
        u, v = rx*math.cos(a), rz*math.sin(a)
        points.append((x+c*u-s*v, z+s*u+c*v))
    return _shape(name, points, parent, color, y, outline)


def _arc(name, x, z, rx, rz, a1, a2, parent, y=-.25, width=.024, color="ink"):
    pts = [(x+rx*math.cos(a1+(a2-a1)*i/16), z+rz*math.sin(a1+(a2-a1)*i/16)) for i in range(17)]
    return _line(name, pts, parent, y, width, color)


ALIASES = {"piyo": "chick", "sigma": "penguin", "mimi": "rabbit", "kero": "frog", "ruri": "blue_bird", "goro": "bear"}


def _bluebird(root):
    """A perching songbird seen from its left, with wings pivoting at the shoulders."""
    p = root.name + "_"
    parts, front = {}, []
    expressions = {exp: [] for exp in ("neutral", "happy", "sad", "surprise", "thinking")}

    # Long overlapping tail feathers extend past the short folded wing.
    tail = [(.22,.70),(.77,.79),(1.63,1.01),(1.69,1.00),(1.43,.78),
            (1.17,.62),(1.53,.70),(1.56,.68),(1.30,.49),(.79,.37),(.37,.43)]
    _shape(p+"tail_fan", tail, root, "blue_bird_shade", .12, .027, True)
    _shape(p+"tail_blue", [(.54,.65),(1.54,.955),(1.19,.73),(.81,.57)],
           root, "blue_bird_light", .108, 0, True)

    for x, side in ((-.32,"left"),(.17,"right")):
        foot = _empty(p+side+"_foot", root, (x,.08,0))
        parts[side+"_foot"] = foot
        # The three toes radiate from the same ankle and land on the floor.
        for suffix, path in (("shin",[(.04,.49),(.06,.30),(0,.115)]),
                             ("long_toe",[(0,.115),(-.105,.085),(-.21,.055)]),
                             ("near_toe",[(0,.115),(-.023,.058),(-.085,.028)]),
                             ("hind_toe",[(0,.115),(.083,.081),(.13,.065)])):
            _line(p+side+"_"+suffix, path, foot, .01, .035)
            _line(p+side+"_"+suffix+"_color", path, foot, -.015, .018, "blue_bird_feet")

    body = [(-.34,.38),(-.59,.55),(-.75,.83),(-.82,1.11),(-.76,1.37),
            (-.83,1.57),(-.81,1.80),(-.66,2.00),(-.42,2.12),(-.14,2.11),
            (.13,1.98),(.29,1.75),(.37,1.51),(.65,1.29),(.84,1.00),
            (.81,.76),(.61,.53),(.34,.40),(0,.34)]
    parts["body"] = _shape(p+"body", body, root, "blue_bird", 0, .033, True)[0]
    # Crest feathers sweep back from the crown and follow the beak's line of travel.
    crest = [(-.40,2.075),(-.28,2.21),(-.085,2.31),(-.045,2.31),(-.14,2.18),
             (.075,2.23),(.105,2.22),(-.01,2.10),(-.18,2.04)]
    _shape(p+"crown_feathers", crest, root, "blue_bird", .018, .024, True)
    _shape(p+"crown_flash", [(-.68,1.92),(-.56,2.03),(-.36,2.08),(-.17,2.055),
                             (-.36,2.04),(-.52,1.99)], root, "blue_bird_light", -.014, 0, True)
    front += _shape(p+"pale_breast", [(-.73,1.43),(-.57,1.38),(-.33,1.39),
                    (-.12,1.28),(.035,1.09),(.14,.82),(.18,.55),(.02,.41),
                    (-.30,.42),(-.55,.59),(-.71,.85),(-.78,1.10)],
                    root, "blue_bird_throat", -.047, 0, True)
    front += _shape(p+"breast_light", [(-.67,.99),(-.57,.81),(-.37,.73),(-.11,.74),
                    (.105,.82),(.145,.60),(.03,.44),(-.25,.44),(-.48,.55),(-.62,.74)],
                    root, "white", -.052, 0, True)
    front += _shape(p+"cheek", [(-.74,1.55),(-.55,1.53),(-.33,1.54),(-.16,1.58),
                    (-.26,1.46),(-.46,1.405),(-.63,1.43)],
                    root, "blue_bird_light", -.07, 0, True)

    # Both wings use the flight rig's original left/right rotation directions.
    # Tips, coverts and wing bars share each shoulder so they stay together in flight.
    wing = [(-.28,.08),(-.23,.23),(-.04,.30),(.20,.26),(.50,.09),
            (.82,-.13),(1.04,-.26),(1.07,-.29),(.76,-.30),
            (.89,-.43),(.90,-.46),(.59,-.42),(.66,-.52),(.65,-.55),
            (.35,-.50),(.04,-.36),(-.18,-.16)]
    coverts = [(-.23,.12),(-.11,.24),(.13,.22),(.37,.10),(.62,-.095),
               (.42,-.10),(.47,-.18),(.27,-.16),(.30,-.23),(.09,-.18),(-.12,-.04)]
    bar = [(.20,.023),(.295,.027),(.54,-.105),(.60,-.16),(.49,-.122),(.29,-.058)]
    for side, sign, pivot, size in (("left",-1,(-.03,.18,1.28),.88),
                                    ("right",1,(.13,-.14,1.07),1.0)):
        shoulder = _empty(p+side+"_wing", root, pivot)
        parts[side+"_arm"] = shoulder
        feathers = shoulder
        if side == "left":
            feathers = _empty(p+"folded_far_wing", shoulder)
            feathers.rotation_euler.y = -.72
        for suffix, points, color, y, ink in (("primaries",wing,"blue_bird_shade",0,.024),
                                              ("coverts",coverts,"blue_bird_light",-.019,0),
                                              ("wing_bar",bar,"blue_bird_throat",-.032,0)):
            _shape(p+side+"_"+suffix, [(sign*size*x,size*z) for x,z in points],
                   feathers, color, y, ink, True)

    # The gape and lower mandible share a hinge. Speech rotates the mandible and
    # opens the dark wedge between the two halves of the bill.
    hinge = (-.72,-.26,1.49)
    gape = _empty(p+"beak_gape", root, hinge)
    front += _shape(p+"gape_interior", [(0,0),(-.36,.008),(-.321,-.142),(-.035,-.045)],
                    gape, "ink", .016, 0)
    gape.scale.z = 0
    jaw = _empty(p+"beak_jaw", root, hinge)
    front += _shape(p+"lower_bill", [(.012,.009),(-.345,.006),(-.30,-.034),(-.15,-.080),
                    (-.055,-.080),(.015,-.040)], jaw, "blue_bird_feet", -.004, .018)
    front += _shape(p+"upper_bill", [(-.70,1.585),(-.77,1.608),(-.87,1.586),
                    (-1.145,1.505),(-1.16,1.490),(-.89,1.482),(-.73,1.49)],
                    root, "blue_bird_bill", -.30, .020)
    parts["beak_jaw"], parts["beak_gape"] = jaw, gape
    parts["mouth"] = jaw

    for exp, objects in expressions.items():
        eye_x, eye_z = -.47, 1.69
        if exp == "happy":
            objects += _oval(p+exp+"_eye_ring", eye_x,eye_z,.129,.134,root,"blue_bird_light",-.19,0)
            objects += _oval(p+exp+"_pupil", eye_x-.012,eye_z+.003,.098,.105,root,"ink",-.22,0)
            objects += _oval(p+exp+"_eye_glint", eye_x-.040,eye_z+.040,.032,.032,root,"shell",-.23,0)
        else:
            if exp == "surprise":
                objects += _oval(p+exp+"_eye_white", eye_x,eye_z,.15,.17,root,"shell",-.19,.018)
            objects += _oval(p+exp+"_pupil", eye_x-.015,eye_z,.084,.104,root,"ink",-.22,0)
            objects += _oval(p+exp+"_eye_glint", eye_x-.037,eye_z+.035,.026,.028,root,"shell",-.23,0)
            if exp in ("sad","thinking"):
                tilt = -.06 if exp == "sad" else .06
                objects += _line(p+exp+"_brow", [(eye_x-.10,eye_z+.17-tilt),(eye_x+.09,eye_z+.17+tilt)],
                                 root, -.22, .022)
    parts["eyes"] = expressions["neutral"]
    char = {"root":root, "parts":parts, "expressions":expressions, "front_details":front,
            "kind":"blue_bird", "expression":"neutral", "facing":"front", "height":2.34}
    set_expression(char, "neutral")
    return char


def make_character(kind, name=None):
    """Return root, articulated parts, expression objects and front details."""
    kind = ALIASES.get(kind.lower(), kind.lower())
    if kind not in ("chick", "penguin", "rabbit", "frog", "blue_bird", "bear"):
        raise ValueError("Unknown mascot: " + kind)
    root = _empty(name or kind)
    root["mascot_kind"] = kind
    root["reference"] = "animation/characters/" + kind + "/01.png"
    if kind == "blue_bird":
        return _bluebird(root)
    p = root.name + "_"
    parts, details = {}, []
    expressions = {x: [] for x in ("neutral", "happy", "sad", "surprise", "thinking")}
    tall = kind == "penguin"
    color = kind
    face_z = 2.10 if tall else 1.55
    eye_x = .28 if kind != "frog" else .45
    eye_z = face_z+.1 if kind != "frog" else 2.02

    # Feet sit behind the body and in front of the ground.
    feet_color = "yellow" if kind in ("chick", "penguin") else color
    for side in (-1, 1):
        foot = _oval(p+"foot", side*.33, .12, .235, .11, root, feet_color, .04, .027)
        parts["left_foot" if side < 0 else "right_foot"] = foot[0]

    # Bunny and bear ears lie behind the continuous head/body silhouette.
    if kind == "rabbit":
        for side in (-1, 1):
            ear = _oval(p+"ear", side*.38, 2.47, .23, .77, root, color, .05, .03, side*-.2)
            details += _oval(p+"inner_ear", side*.38, 2.49, .115, .54, root, "pink", .025, 0, side*-.2)
            parts["left_ear" if side < 0 else "right_ear"] = ear[0]
    elif kind == "bear":
        for side in (-1, 1):
            _oval(p+"ear", side*.62, 2.00, .29, .29, root, color, .05, .03)
            details += _oval(p+"inner_ear", side*.62, 2.00, .15, .15, root, "cream", .025, .02)
    elif kind == "frog":
        for side in (-1, 1):
            _oval(p+"eye_bump", side*.46, 2.00, .34, .38, root, color, .025, .028)

    # Rotating these shoulder empties around Y waves wings or hands.
    for side in (-1, 1):
        shoulder = _empty(p+("left_arm" if side < 0 else "right_arm"), root,
                          (side*(.62 if not tall else .54), .015, 1.12 if not tall else 1.67))
        if tall:
            armpts = [(-.09,.10),(.12,.12),(.20,-.22),(.18,-.76),(.08,-.90),(-.04,-.76),(-.08,-.25)]
            if side < 0:
                armpts = [(-x,z) for x,z in armpts]
            _shape(p+"flipper", armpts, shoulder, color, .02, .028, True)
        else:
            _oval(p+"hand", side*.10, -.19, .20, .25 if kind == "chick" else .37,
                  shoulder, color, .02, .028, side*.30)
        parts["left_arm" if side < 0 else "right_arm"] = shoulder

    if tall:
        body = [(-.51,.19),(-.68,.51),(-.70,1.22),(-.62,2.10),(-.39,2.66),(0,2.81),
                (.39,2.66),(.62,2.10),(.70,1.22),(.68,.51),(.51,.19),(0,.16)]
    elif kind == "rabbit":
        body = [(-.43,.17),(-.59,.38),(-.55,.80),(-.45,.98),(-.73,1.25),(-.74,1.66),
                (-.49,1.98),(0,2.10),(.49,1.98),(.74,1.66),(.73,1.25),(.45,.98),(.55,.80),(.59,.38),(.43,.17),(0,.18)]
    elif kind == "bear":
        body = [(-.49,.17),(-.66,.35),(-.62,.79),(-.48,.99),(-.77,1.20),(-.82,1.59),
                (-.58,1.96),(0,2.13),(.58,1.96),(.82,1.59),(.77,1.20),(.48,.99),(.62,.79),(.66,.35),(.49,.17),(0,.18)]
    elif kind == "frog":
        body = [(-.50,.18),(-.65,.35),(-.60,.81),(-.44,.97),(-.76,1.17),(-.84,1.53),
                (-.65,1.90),(0,1.98),(.65,1.90),(.84,1.53),(.76,1.17),(.44,.97),(.60,.81),(.65,.35),(.50,.18),(0,.17)]
    else:
        body = [(-.44,.17),(-.65,.32),(-.67,.65),(-.74,.97),(-.79,1.38),(-.62,1.86),
                (-.27,2.08),(0,2.12),(.27,2.08),(.62,1.86),(.79,1.38),(.74,.97),(.67,.65),(.65,.32),(.44,.17),(0,.16)]
    parts["body"] = _shape(p+"body", body, root, color, 0, .032, True)[0]

    # Both painted edges follow the very same outline as the body. At each
    # height the inside edge moves toward the center of the silhouette.
    contour = _smooth(body)
    crown = max(range(len(contour)), key=lambda i: contour[i][1])
    bottom = min(range(crown, len(contour)), key=lambda i: contour[i][1])
    flank = contour[crown:bottom+1]
    inside = [(x*(1-.40*math.sin(math.pi*i/(len(flank)-1))**.75), z)
              for i,(x,z) in enumerate(flank)]
    _shape(p+"painted_flank", flank+inside[-2:0:-1], root, kind+"_shade", -.0015, 0)
    shoulder = contour[crown-len(contour)//8:crown+1]
    lit = [(x*(1-.21*math.sin(math.pi*i/(len(shoulder)-1))), z)
           for i,(x,z) in enumerate(shoulder)]
    _shape(p+"crown_light", shoulder+lit[-2:0:-1], root, kind+"_light", -.0016, 0)

    if kind == "penguin":
        top = 2.84
        _line(p+"antenna_stalk", [(0,top-.02),(0,top+.22)], root, -.015, .035)
        _oval(p+"antenna_tip", 0, top+.24, .15, .045, root, "ink", -.02, 0)

    # White bellies and the penguin's soft heart-shaped mask.
    if tall:
        details += _shape(p+"belly", [(-.43,.31),(-.48,.76),(-.44,1.56),(0,1.62),(.44,1.56),(.48,.76),(.43,.31),(0,.27)],
                          root, "white", -.065, 0, True)
        mask = [(-.49,2.06),(-.49,2.39),(-.30,2.54),(0,2.45),(.30,2.54),(.49,2.39),(.49,2.06),(.26,1.86),(0,1.81),(-.26,1.86)]
        details += _shape(p+"mask", mask, root, "white", -.10, 0, True)
    else:
        details += _oval(p+"belly", 0, .54 if kind == "chick" else .49,
                         .40 if kind != "frog" else .45, .39 if kind == "chick" else .32,
                         root, "cream" if kind == "bear" else "white", -.065, 0)
    if kind == "chick":
        for side in (-1, 1):
            details += _oval(p+"cheek_wash", side*.43, 1.35, .118, .056, root, "peach", -.115, 0, side*.10)
            details += _oval(p+"cheek_fleck", side*.47, 1.365, .032, .016, root, kind+"_light", -.12, 0)
    elif kind == "frog":
        for side in (-1, 1):
            for i,(dx,dz) in enumerate(((0,0),(.08,.045))):
                details += _oval(p+"freckle", side*(.47+dx), 1.49+dz,
                                 .038-.009*i, .023-.004*i, root, kind+"_shade", -.12, 0)
    if kind in ("rabbit", "bear"):
        if kind == "bear":
            details += _oval(p+"muzzle", 0, face_z-.12, .32, .26, root, "cream", -.13, 0)
        else:
            for side in (-1, 1):
                details += _oval(p+"cheek", side*.43, face_z-.20, .12, .075, root, "pink", -.12, 0)
            details += _oval(p+"muzzle", 0, face_z-.15, .23, .15, root, "white", -.13, 0)
        details += _oval(p+"nose", 0, face_z-.06, .095, .06, root, "ink" if kind == "bear" else "pink", -.22, 0)

    for exp, objects in expressions.items():
        for side in (-1, 1):
            x = side*eye_x
            z = eye_z
            if kind == "frog":
                objects += _oval(p+exp+"_eye_white", x, z, .225, .25, root, "white", -.19, .022)
            if exp == "happy":
                objects += _arc(p+exp+"_eye", x, z-.02, .09, .07, 0, math.pi, root, -.27, .027)
            elif exp == "surprise":
                if kind != "frog":
                    objects += _oval(p+exp+"_eye_white", x, z, .15, .18, root, "white", -.21, .018)
                objects += _oval(p+exp+"_pupil", x, z, .062, .08, root, "ink", -.275, 0)
            elif exp == "thinking" and side > 0:
                objects += _line(p+exp+"_eye", [(x-.09,z+.02),(x+.08,z-.01)], root, -.27, .026)
                objects += _line(p+exp+"_brow", [(x-.11,z+.21),(x+.10,z+.15)], root, -.27, .023)
            else:
                pupil_rx = .086 if kind != "frog" else .12
                objects += _oval(p+exp+"_pupil", x, z, pupil_rx, .105 if kind != "frog" else .14, root, "ink", -.27, 0)
                if exp == "sad":
                    objects += _line(p+exp+"_brow", [(x-.12,z+.18+side*.045),(x+.12,z+.18-side*.045)], root, -.27, .021)
            if exp != "happy" and not (exp == "thinking" and side > 0):
                objects += _oval(p+exp+"_eye_glint", x-.018, z+.032, .023, .025,
                                 root, "shell", -.281, 0)

        if kind in ("chick", "penguin"):
            objects += _oval(p+exp+"_beak", 0, face_z-.13, .20 if not tall else .18,
                             .12 if exp != "surprise" else .18, root,
                             "beak" if kind == "chick" else "yellow", -.29, .024)
            if exp in ("happy", "surprise"):
                objects += _oval(p+exp+"_mouth", 0, face_z-.16, .085, .055 if exp == "happy" else .10,
                                 root, "ink", -.32, 0)
        else:
            mz = 1.47 if kind == "frog" else face_z-.23
            if exp in ("happy", "surprise"):
                objects += _oval(p+exp+"_mouth", 0, mz-.03, .23 if exp == "happy" else .12,
                                 .19 if exp == "happy" else .15, root, "ink", -.29, .02)
                objects += _oval(p+exp+"_tongue", 0, mz-.11, .15 if exp == "happy" else .07,
                                 .075, root, "tongue", -.32, 0)
            elif kind in ("bear", "rabbit") and exp != "sad":
                objects += _arc(p+exp+"_mouth_l", -.09, mz+.04, .095, .075, math.pi, 2*math.pi, root, -.28, .019)
                objects += _arc(p+exp+"_mouth_r", .09, mz+.04, .095, .075, math.pi, 2*math.pi, root, -.28, .019)
            else:
                objects += _arc(p+exp+"_mouth", 0, mz+.02 if exp != "sad" else mz-.05,
                                .26 if kind == "frog" else .13, .08,
                                math.pi if exp != "sad" else 0,
                                2*math.pi if exp != "sad" else math.pi, root, -.28, .022)

    # The bear's small forelock is a recognizable reference detail.
    if kind == "bear":
        details += _line(p+"forelock", [(-.08,2.10),(-.13,1.99),(-.05,1.88)], root, -.14, .024)

    char = {"root": root, "parts": parts, "expressions": expressions, "front_details": details,
            "kind": kind, "expression": "neutral", "facing": "front", "height": 3.25 if kind == "rabbit" else 3.12 if tall else 2.42 if kind == "frog" else 2.15 if kind == "chick" else 2.30}
    parts["eyes"] = expressions["neutral"]
    parts["mouth"] = expressions["neutral"][-1]
    set_expression(char, "neutral")
    return char


def _visible(objects, visible, frame):
    for obj in objects:
        obj.hide_render = not visible
        obj.hide_viewport = not visible
        if frame is not None:
            obj.keyframe_insert(data_path="hide_render", frame=frame)
            obj.keyframe_insert(data_path="hide_viewport", frame=frame)


def set_expression(char, expression="neutral", frame=None):
    """Set neutral, happy, sad, surprise or thinking, optionally keyed."""
    if expression not in char["expressions"]:
        raise ValueError("Unknown expression: " + expression)
    char["expression"] = expression
    for exp, objects in char["expressions"].items():
        _visible(objects, exp == expression and char.get("facing", "front") != "back", frame)


def set_facing(char, facing="front", frame=None):
    """A back view hides the facial details and belly for the sunset scene."""
    if facing not in ("front", "back"):
        raise ValueError("facing must be front or back")
    char["facing"] = facing
    _visible(char["front_details"], facing == "front", frame)
    set_expression(char, char["expression"], frame)


def key_visibility(char, visible, frame):
    """Show or hide a complete mascot while respecting its expression."""
    for obj in char["root"].children_recursive:
        obj.hide_render = not visible
        obj.hide_viewport = not visible
        obj.keyframe_insert(data_path="hide_render", frame=frame)
        obj.keyframe_insert(data_path="hide_viewport", frame=frame)
    if visible:
        _visible(char["front_details"], char.get("facing", "front") != "back", frame)
        set_expression(char, char["expression"], frame)
