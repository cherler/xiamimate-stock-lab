"""
Deterministic Blender 5.2 sculpting pipeline for Investment Construct (v11).
Builds sculpted hero parts using bpy + bmesh + Blender modifiers (Bevel, Subsurf),
saves the canonical .blend + .glb assets, and emits quantized compact geometry
to apps/agent-construct/src/instrument/blender-parts.ts for synchronous stage
and GLB export use.

Run:
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
    --python scripts/blender-sculpt-construct.py
"""
import base64
import json
import math
import os
import struct
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
BLEND_OUT = os.path.join(ROOT, "apps/agent-construct/blender/construct-hero-parts.blend")
GLB_OUT = os.path.join(ROOT, "apps/agent-construct/src/assets/hero-parts.glb")
TS_OUT = os.path.join(ROOT, "apps/agent-construct/src/instrument/blender-parts.ts")

os.makedirs(os.path.dirname(BLEND_OUT), exist_ok=True)
os.makedirs(os.path.dirname(GLB_OUT), exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def finalize_bmesh(name, bm, bevel_width=0.0, bevel_segments=2, subsurf=0, smooth=False):
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    if bevel_width > 0:
        bev = obj.modifiers.new("Bevel", "BEVEL")
        bev.width = bevel_width
        bev.segments = bevel_segments
        bev.limit_method = "ANGLE"
        bev.angle_limit = math.radians(28)
        bev.harden_normals = False
    if subsurf > 0:
        sub = obj.modifiers.new("Subsurf", "SUBSURF")
        sub.levels = subsurf
        sub.render_levels = subsurf
    for poly in obj.data.polygons:
        poly.use_smooth = smooth
    return obj


# 1. lotus_petal_outer / inner: Blooming upward-and-outward 3D lotus petal (仰莲瓣)
# Local space: base at (0,0,0) near center cup, blooms radially OUTWARD (+Z) and UPWARD (+Y),
# with a spooned luminous upper bowl and keeled dorsal ridge underneath.
def build_lotus_petal(name, length=0.54, width=0.25, lift=0.24, thickness=0.028):
    bm = bmesh.new()
    stations = [
        (0.00, 0.38, 0.00, 0.004, 1.00),
        (0.16, 0.78, 0.015, 0.020, 1.04),
        (0.38, 1.00, 0.055, 0.032, 1.00),
        (0.62, 0.88, 0.115, 0.028, 0.86),
        (0.82, 0.52, 0.185, 0.016, 0.65),
        (0.95, 0.20, 0.228, 0.006, 0.42),
    ]
    cols = 7
    rings_top = []
    rings_bot = []
    for t, w_mul, y_rise, cup, th_mul in stations:
        z = t * length
        hw = width * 0.5 * w_mul
        th = thickness * th_mul
        top_row = []
        bot_row = []
        for c in range(cols):
            u = (c / (cols - 1)) * 2.0 - 1.0
            x = u * hw
            bowl = cup * (u * u)
            keel = th * (1.0 - 0.55 * abs(u))
            y_top = (y_rise * (lift / 0.24)) + bowl + th * 0.32
            y_bot = (y_rise * (lift / 0.24)) + bowl - keel
            top_row.append(bm.verts.new((x, y_top, z)))
            bot_row.append(bm.verts.new((x, y_bot, z)))
        rings_top.append(top_row)
        rings_bot.append(bot_row)

    tip = bm.verts.new((0.0, lift + 0.022, length * 1.03))
    base_cap = bm.verts.new((0.0, 0.002, -0.018))

    # Stitch top & bottom surfaces (outward normals!)
    for r in range(len(stations) - 1):
        for c in range(cols - 1):
            bm.faces.new([rings_top[r][c], rings_top[r + 1][c], rings_top[r + 1][c + 1], rings_top[r][c + 1]])
            bm.faces.new([rings_bot[r][c + 1], rings_bot[r + 1][c + 1], rings_bot[r + 1][c], rings_bot[r][c]])
        bm.faces.new([rings_top[r + 1][0], rings_top[r][0], rings_bot[r][0], rings_bot[r + 1][0]])
        bm.faces.new([rings_top[r][-1], rings_top[r + 1][-1], rings_bot[r + 1][-1], rings_bot[r][-1]])

    for c in range(cols - 1):
        bm.faces.new([base_cap, rings_top[0][c], rings_top[0][c + 1]])
        bm.faces.new([base_cap, rings_bot[0][c + 1], rings_bot[0][c]])
    bm.faces.new([base_cap, rings_bot[0][0], rings_top[0][0]])
    bm.faces.new([base_cap, rings_top[0][-1], rings_bot[0][-1]])

    last_t = rings_top[-1]
    last_b = rings_bot[-1]
    for c in range(cols - 1):
        bm.faces.new([tip, last_t[c + 1], last_t[c]])
        bm.faces.new([tip, last_b[c], last_b[c + 1]])
    bm.faces.new([tip, last_t[0], last_b[0]])
    bm.faces.new([tip, last_b[-1], last_t[-1]])

    return finalize_bmesh(name, bm, bevel_width=0.004, bevel_segments=2, smooth=False)


# 2. core_jewel: Plump, multi-faceted emerald-cut bipyramid polyhedron (watertight!)
# Concept has a fuller, wider diamond-heart silhouette with bold facets.
def build_core_jewel(name="core_jewel", radius=0.47, height=1.38, sides=10):
    bm = bmesh.new()
    bot = bm.verts.new((0.0, -height * 0.5, 0.0))
    # 5 latitude rings with alternating facet twist for rich jewel reflections
    lat = [
        (-0.34, 0.52, 0.00),
        (-0.14, 0.94, math.pi / sides),
        (0.04, 1.00, 0.00),
        (0.24, 0.84, math.pi / sides),
        (0.39, 0.46, 0.00),
    ]
    rings = []
    for y_rel, r_rel, twist in lat:
        row = []
        for i in range(sides):
            a = (i * 2.0 * math.pi / sides) + twist
            # Subtle octant facet emphasis so front/side facets catch broad highlights
            swell = 1.0 + 0.035 * math.cos(2.0 * a)
            row.append(bm.verts.new((math.sin(a) * radius * r_rel * swell, y_rel * height, math.cos(a) * radius * r_rel * swell)))
        rings.append(row)
    top = bm.verts.new((0.0, height * 0.5, 0.0))

    for i in range(sides):
        nxt = (i + 1) % sides
        bm.faces.new([bot, rings[0][nxt], rings[0][i]])
        for r in range(len(rings) - 1):
            a0, a1 = rings[r][i], rings[r][nxt]
            b0, b1 = rings[r + 1][i], rings[r + 1][nxt]
            # Triangulate staggered jewel facets cleanly
            if r % 2 == 0:
                bm.faces.new([a0, a1, b0])
                bm.faces.new([a1, b1, b0])
            else:
                bm.faces.new([a0, a1, b1])
                bm.faces.new([a0, b1, b0])
        bm.faces.new([top, rings[-1][i], rings[-1][nxt]])

    return finalize_bmesh(name, bm, bevel_width=0.0, smooth=False)


# 3. bow_knuckle: Sculpted golden clasp saddle wrapping the thick jade bow
# Local space: +Z points radially outward from shell, Y is along bow tangent, X is across bow width.
def build_bow_knuckle(name="bow_knuckle"):
    bm = bmesh.new()
    # Stepped chamfered saddle body + side scroll lugs
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        # Tapered trapezoidal saddle cross-section
        front = 1.0 if v.co.z > 0 else 1.18
        v.co.x *= 0.66 * front
        v.co.y *= 0.24 * (0.92 if v.co.z > 0 else 1.06)
        v.co.z = 0.095 if v.co.z > 0 else -0.055

    # Extrude central raised bezel platform on +Z face
    top_faces = [f for f in bm.faces if f.normal.z > 0.8]
    res = bmesh.ops.inset_region(bm, faces=top_faces, thickness=0.09, depth=0.028)
    inner_faces = [f for f in top_faces if f.is_valid]
    bmesh.ops.inset_region(bm, faces=inner_faces, thickness=0.055, depth=-0.016)

    # Add sculpted side lugs along +/-X
    for sx in (-1.0, 1.0):
        lug = bmesh.ops.create_cube(bm, size=1.0)
        lug_verts = lug["verts"]
        for v in lug_verts:
            v.co.x = sx * (0.36 + (v.co.x + 0.5) * 0.11 * sx if sx > 0 else -0.36 + (v.co.x - 0.5) * 0.11 * (-sx))
        # Simpler exact placement for lugs:
    bm.free()

    # Rebuild cleanly with multi-part union of beveled architectural forms
    bm = bmesh.new()

    def add_beveled_block(cx, cy, cz, wx, wy, wz, taper_x=0.86, taper_y=0.88):
        ret = bmesh.ops.create_cube(bm, size=1.0)
        for v in ret["verts"]:
            top = v.co.z > 0
            kx = taper_x if top else 1.0
            ky = taper_y if top else 1.0
            v.co.x = cx + v.co.x * wx * kx
            v.co.y = cy + v.co.y * wy * ky
            v.co.z = cz + v.co.z * wz

    # Main saddle body
    add_beveled_block(0.0, 0.0, 0.0, 0.72, 0.26, 0.13, 0.85, 0.86)
    # Upper and lower lip moldings
    add_beveled_block(0.0, 0.125, -0.01, 0.76, 0.036, 0.10, 0.90, 0.90)
    add_beveled_block(0.0, -0.125, -0.01, 0.76, 0.036, 0.10, 0.90, 0.90)
    # Side meander lug blocks
    for sx in (-1.0, 1.0):
        add_beveled_block(sx * 0.37, 0.0, 0.01, 0.13, 0.17, 0.10, 0.84, 0.84)
    # Central octagonal bezel turret for cabochon
    segs = 8
    r0, r1, z0, z1 = 0.125, 0.102, 0.055, 0.115
    ring0 = [bm.verts.new((math.cos(i * 2 * math.pi / segs) * r0, math.sin(i * 2 * math.pi / segs) * r0, z0)) for i in range(segs)]
    ring1 = [bm.verts.new((math.cos(i * 2 * math.pi / segs) * r1, math.sin(i * 2 * math.pi / segs) * r1, z1)) for i in range(segs)]
    c0 = bm.verts.new((0, 0, z0))
    c1 = bm.verts.new((0, 0, z1 - 0.012))
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new([ring0[i], ring0[j], ring1[j], ring1[i]])
        bm.faces.new([c0, ring0[j], ring0[i]])
        bm.faces.new([c1, ring1[i], ring1[j]])

    return finalize_bmesh(name, bm, bevel_width=0.008, bevel_segments=2, smooth=False)


# 4. bow_capital: Massive ornate golden shoulder capital at top of each of the 4 great bows
# Wraps over the upper shoulder (local +Z outward, +Y upward/inward toward crown)
def build_bow_capital(name="bow_capital"):
    bm = bmesh.new()
    # Curved profile stations from lower clasp (t=0) up over the shoulder to crown rim (t=1)
    stations = [
        (0.00, 0.00, 0.00, 0.40, 0.14),
        (0.28, 0.13, 0.02, 0.43, 0.17),
        (0.58, 0.25, -0.04, 0.39, 0.18),
        (0.84, 0.34, -0.15, 0.33, 0.15),
        (1.00, 0.38, -0.25, 0.27, 0.11),
    ]
    # 6-point beveled arch cross-section
    rings = []
    for _, y, z_off, hw, hd in stations:
        pts = [
            (-hw, y, z_off - hd * 0.6),
            (-hw * 0.82, y, z_off + hd * 0.75),
            (-hw * 0.32, y, z_off + hd),
            (hw * 0.32, y, z_off + hd),
            (hw * 0.82, y, z_off + hd * 0.75),
            (hw, y, z_off - hd * 0.6),
            (hw * 0.65, y, z_off - hd),
            (-hw * 0.65, y, z_off - hd),
        ]
        rings.append([bm.verts.new(p) for p in pts])

    m = len(rings[0])
    for r in range(len(rings) - 1):
        for i in range(m):
            j = (i + 1) % m
            bm.faces.new([rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i]])
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])

    # Stepped crest ridge on the shoulder knuckle
    def add_crest(cx, cy, cz, wx, wy, wz, rx=0.0):
        ret = bmesh.ops.create_cube(bm, size=1.0)
        rot = Euler((rx, 0.0, 0.0)).to_matrix()
        for v in ret["verts"]:
            top = v.co.z > 0
            p = Vector((v.co.x * wx * (0.82 if top else 1.0), v.co.y * wy * (0.85 if top else 1.0), v.co.z * wz))
            v.co = rot @ p + Vector((cx, cy, cz))

    add_crest(0.0, 0.21, 0.13, 0.50, 0.16, 0.09, rx=-0.38)
    add_crest(0.0, 0.06, 0.13, 0.78, 0.07, 0.07, rx=-0.10)
    add_crest(0.0, 0.33, -0.05, 0.60, 0.07, 0.08, rx=-0.68)

    return finalize_bmesh(name, bm, bevel_width=0.009, bevel_segments=2, smooth=False)


# 5. crown_crest: Sculpted guardian crest flanking the lotus crown
def build_crown_crest(name="crown_crest"):
    bm = bmesh.new()
    # Curved shield-like stone-and-bronze finial with stepped shoulders
    layers = [
        (-0.12, 0.00, 0.17, 0.042),
        (-0.02, 0.015, 0.19, 0.046),
        (0.11, 0.022, 0.155, 0.040),
        (0.21, 0.010, 0.095, 0.030),
        (0.26, -0.008, 0.032, 0.020),
    ]
    rings = []
    for y, z_lean, hw, hd in layers:
        pts = [
            (-hw, y, z_lean - hd),
            (-hw * 0.86, y, z_lean + hd * 0.7),
            (0.0, y, z_lean + hd * 1.12),
            (hw * 0.86, y, z_lean + hd * 0.7),
            (hw, y, z_lean - hd),
            (0.0, y, z_lean - hd * 1.05),
        ]
        rings.append([bm.verts.new(p) for p in pts])
    m = len(rings[0])
    for r in range(len(rings) - 1):
        for i in range(m):
            j = (i + 1) % m
            bm.faces.new([rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i]])
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return finalize_bmesh(name, bm, bevel_width=0.006, bevel_segments=2, smooth=False)


# 6. memory_stele_0..2: Faceted crystalline glass archive steles for the Memory Ring
def build_memory_stele(name, height=0.22, width=0.105, depth=0.036, crown_skew=0.0):
    bm = bmesh.new()
    # Hexagonal-faceted upright crystal tablet with a stepped shoulder & pitched chisel top
    levels = [
        (-height * 0.48, 1.00, 1.00, 0.0),
        (height * 0.22, 0.96, 0.92, 0.0),
        (height * 0.40, 0.76, 0.72, crown_skew * 0.5),
        (height * 0.52, 0.30, 0.35, crown_skew),
    ]
    rings = []
    for y, wx, wz, dx in levels:
        hw = width * 0.5 * wx
        hd = depth * 0.5 * wz
        pts = [
            (dx - hw, y, -hd * 0.55),
            (dx - hw * 0.68, y, hd),
            (dx + hw * 0.68, y, hd),
            (dx + hw, y, -hd * 0.55),
            (dx + hw * 0.62, y, -hd),
            (dx - hw * 0.62, y, -hd),
        ]
        rings.append([bm.verts.new(p) for p in pts])
    m = len(rings[0])
    for r in range(len(rings) - 1):
        for i in range(m):
            j = (i + 1) % m
            bm.faces.new([rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i]])
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return finalize_bmesh(name, bm, bevel_width=0.0025, bevel_segments=1, smooth=False)


# 7. turret_corbel: Curved architectural console bracket under the left/right crystal courts
def build_turret_corbel(name="turret_corbel"):
    bm = bmesh.new()
    # Sweeps from narrow lower stem up to wide circular balcony rim
    levels = [
        (-0.34, 0.09, 0.08, -0.10),
        (-0.22, 0.15, 0.13, -0.06),
        (-0.10, 0.23, 0.19, -0.02),
        (0.00, 0.31, 0.25, 0.00),
    ]
    segs = 10
    rings = []
    for y, rx, rz, z_shift in levels:
        row = []
        for i in range(segs):
            a = i * 2.0 * math.pi / segs
            # Ribbed fluting
            rib = 1.0 + 0.06 * math.cos(5.0 * a)
            row.append(bm.verts.new((math.sin(a) * rx * rib, y, math.cos(a) * rz * rib + z_shift)))
        rings.append(row)
    for r in range(len(rings) - 1):
        for i in range(segs):
            j = (i + 1) % segs
            bm.faces.new([rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i]])
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return finalize_bmesh(name, bm, bevel_width=0.005, bevel_segments=2, smooth=False)


# 8. keel_spire: Stepped golden inverted pagoda spire at the bottom keel
def build_keel_spire(name="keel_spire"):
    bm = bmesh.new()
    segs = 8
    profile = [
        (0.00, 0.44),
        (-0.05, 0.46),
        (-0.09, 0.34),
        (-0.14, 0.36),
        (-0.20, 0.23),
        (-0.25, 0.25),
        (-0.33, 0.11),
    ]
    rings = []
    for y, r in profile:
        row = []
        for i in range(segs):
            a = (i + 0.5) * 2.0 * math.pi / segs
            row.append(bm.verts.new((math.sin(a) * r, y, math.cos(a) * r)))
        rings.append(row)
    tip = bm.verts.new((0.0, -0.43, 0.0))
    top_c = bm.verts.new((0.0, 0.0, 0.0))
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new([top_c, rings[0][i], rings[0][j]])
        for r in range(len(rings) - 1):
            bm.faces.new([rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i]])
        bm.faces.new([tip, rings[-1][j], rings[-1][i]])
    return finalize_bmesh(name, bm, bevel_width=0.005, bevel_segments=2, smooth=False)


# 9. nacelle_cowl: Heavy ribbed semi-cylindrical engine cowling jaw (132-deg armored shell)
# Wraps an outer Agent nacelle like a cutaway jet-turbine / submarine pressure housing.
def build_nacelle_cowl(name="nacelle_cowl", radius=0.68, thickness=0.075, length=1.24):
    bm = bmesh.new()
    arc = math.radians(130.0)
    cols = 13
    # Stepped axial stations: intake lip -> front collar -> recessed waist -> mid rib -> recessed waist -> aft collar -> exhaust lip
    stations = [
        (-0.50, 0.94, 1.15),
        (-0.41, 1.03, 1.32),
        (-0.31, 0.99, 0.92),
        (-0.07, 0.99, 0.92),
        (0.00, 1.04, 1.36),
        (0.07, 0.99, 0.92),
        (0.31, 0.99, 0.92),
        (0.41, 1.03, 1.32),
        (0.50, 0.94, 1.15),
    ]
    rings = []
    for y_frac, r_mul, th_mul in stations:
        y = y_frac * length
        r_in = radius * r_mul
        r_out = r_in + thickness * th_mul
        outer_pts = []
        inner_pts = []
        for c in range(cols):
            u = c / (cols - 1) - 0.5
            a = u * arc
            # Subtle external longitudinal armor chine ribs
            chine = 1.0 + (0.032 if c in (2, 6, 10) else 0.0)
            outer_pts.append((math.sin(a) * r_out * chine, y, math.cos(a) * r_out * chine))
            inner_pts.append((math.sin(a) * r_in, y, math.cos(a) * r_in))
        # Closed cross-section loop: outer left->right, then inner right->left
        loop_pts = outer_pts + list(reversed(inner_pts))
        rings.append([bm.verts.new(p) for p in loop_pts])

    m = len(rings[0])
    for r in range(len(rings) - 1):
        for i in range(m):
            j = (i + 1) % m
            bm.faces.new([rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i]])
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return finalize_bmesh(name, bm, bevel_width=0.006, bevel_segments=2, smooth=False)


# 10. monolith_pillar: Monumental stepped architectural supercomputer spine cap for the Central Arbiter Core
def build_monolith_pillar(name="monolith_pillar"):
    bm = bmesh.new()
    segs = 8
    # Sweeps from wide octagonal machinery collar near the core (y=0) up to fluted spire manifold (y=1.18)
    profile = [
        (0.00, 0.54, 1.00),
        (0.10, 0.62, 1.06),
        (0.22, 0.58, 1.02),
        (0.28, 0.46, 0.95),
        (0.52, 0.44, 0.95),
        (0.58, 0.52, 1.04),
        (0.72, 0.48, 1.00),
        (0.78, 0.34, 0.92),
        (1.02, 0.30, 0.90),
        (1.16, 0.16, 0.85),
    ]
    rings = []
    for y, r, z_squash in profile:
        row = []
        for i in range(segs):
            a = (i + 0.5) * 2.0 * math.pi / segs
            rib = 1.06 if i % 2 == 0 else 0.94
            row.append(bm.verts.new((math.sin(a) * r * rib, y, math.cos(a) * r * rib * z_squash)))
        rings.append(row)
    bot_c = bm.verts.new((0.0, -0.02, 0.0))
    top_c = bm.verts.new((0.0, 1.24, 0.0))
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new([bot_c, rings[0][j], rings[0][i]])
        for r in range(len(rings) - 1):
            bm.faces.new([rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i]])
        bm.faces.new([top_c, rings[-1][i], rings[-1][j]])
    return finalize_bmesh(name, bm, bevel_width=0.007, bevel_segments=2, smooth=False)


# 11. dock_claw: Heavy industrial C-saddle & hydraulic docking bracket on the Star-Ring
def build_dock_claw(name="dock_claw"):
    bm = bmesh.new()
    # Extruded heavy C-jaw profile along Z depth
    jaw_xy = [
        (-0.42, -0.34),
        (0.42, -0.34),
        (0.54, -0.14),
        (0.52, 0.24),
        (0.36, 0.36),
        (0.28, 0.22),
        (0.34, -0.04),
        (0.22, -0.16),
        (-0.22, -0.16),
        (-0.34, -0.04),
        (-0.28, 0.22),
        (-0.36, 0.36),
        (-0.52, 0.24),
        (-0.54, -0.14),
    ]
    z_layers = [(-0.18, 0.88), (-0.09, 1.02), (0.09, 1.02), (0.18, 0.88)]
    rings = []
    for z, scale in z_layers:
        rings.append([bm.verts.new((x * scale, y * scale, z)) for x, y in jaw_xy])
    m = len(jaw_xy)
    for r in range(len(rings) - 1):
        for i in range(m):
            j = (i + 1) % m
            bm.faces.new([rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i]])
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return finalize_bmesh(name, bm, bevel_width=0.008, bevel_segments=2, smooth=False)


# 12. vault_gear: 16-tooth heavy beveled industrial drive gear (watertight star-cylinder)
def build_vault_gear(name="vault_gear", teeth=16, r_root=0.34, r_tip=0.42, thickness=0.088):
    bm = bmesh.new()
    pts_2d = []
    for t in range(teeth):
        base_a = t * 2.0 * math.pi / teeth
        step = 2.0 * math.pi / (teeth * 4.0)
        pts_2d.append((math.cos(base_a) * r_root, math.sin(base_a) * r_root))
        pts_2d.append((math.cos(base_a + step * 0.7) * r_tip, math.sin(base_a + step * 0.7) * r_tip))
        pts_2d.append((math.cos(base_a + step * 2.1) * r_tip, math.sin(base_a + step * 2.1) * r_tip))
        pts_2d.append((math.cos(base_a + step * 2.8) * r_root, math.sin(base_a + step * 2.8) * r_root))
    z_profile = [(-thickness * 0.5, 0.97), (-thickness * 0.32, 1.0), (thickness * 0.32, 1.0), (thickness * 0.5, 0.97)]
    rings = []
    for z, sc in z_profile:
        rings.append([bm.verts.new((x * sc, y * sc, z)) for x, y in pts_2d])
    m = len(pts_2d)
    for r in range(len(rings) - 1):
        for i in range(m):
            j = (i + 1) % m
            bm.faces.new([rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i]])
    bot_c = bm.verts.new((0.0, 0.0, -thickness * 0.56))
    top_c = bm.verts.new((0.0, 0.0, thickness * 0.56))
    for i in range(m):
        j = (i + 1) % m
        bm.faces.new([bot_c, rings[0][j], rings[0][i]])
        bm.faces.new([top_c, rings[-1][i], rings[-1][j]])
    return finalize_bmesh(name, bm, bevel_width=0.004, bevel_segments=1, smooth=False)


# 13. pod_cradle: Unified heavy semi-cutaway barrel nacelle rear hull & thick end-bulkhead collars (Direction B!)
# Sweeps a 204-degree rear armored cradle (-Z rear, open +Z front cutaway window) with flared intake/exhaust collars.
def build_pod_cradle(name="pod_cradle"):
    bm = bmesh.new()
    cols = 16
    # Angle sweeps across the rear arc from +78 deg around back (180 deg) to +282 deg (leaving front +/-78 deg cutaway window!)
    a0 = math.radians(78.0)
    a1 = math.radians(282.0)
    stations = [
        (-0.88, 0.72, 0.88),
        (-0.76, 0.80, 1.05),
        (-0.62, 0.86, 1.06),
        (-0.52, 0.84, 0.97),
        (-0.18, 0.88, 0.99),
        (0.18, 0.88, 0.99),
        (0.52, 0.84, 0.97),
        (0.62, 0.86, 1.06),
        (0.76, 0.80, 1.05),
        (0.88, 0.72, 0.88),
    ]
    rings = []
    for y, r_in, collar in stations:
        r_out = (r_in + 0.13) * collar
        outer_pts = []
        inner_pts = []
        for c in range(cols + 1):
            u = c / cols
            a = a0 + (a1 - a0) * u
            rib = 1.0 + (0.036 if c in (3, 8, 13) else 0.0)
            outer_pts.append((math.sin(a) * r_out * rib, y, math.cos(a) * r_out * rib))
            inner_pts.append((math.sin(a) * r_in, y, math.cos(a) * r_in))
        loop_pts = outer_pts + list(reversed(inner_pts))
        rings.append([bm.verts.new(p) for p in loop_pts])
    m = len(rings[0])
    for r in range(len(rings) - 1):
        for i in range(m):
            j = (i + 1) % m
            bm.faces.new([rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i]])
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return finalize_bmesh(name, bm, bevel_width=0.007, bevel_segments=2, smooth=False)


# 14. emerald_monolith: Asymmetric jagged raw-cut Ling-Cage emerald crystal spire
def build_emerald_monolith(name="emerald_monolith"):
    bm = bmesh.new()
    segs = 7
    radii_mod = [1.08, 0.88, 1.14, 0.92, 1.06, 0.84, 1.02]
    twist = [0.0, 0.06, -0.04, 0.08, -0.05]
    levels = [
        (0.00, 0.42, 0.86),
        (0.28, 0.48, 0.90),
        (0.76, 0.44, 0.88),
        (1.12, 0.28, 0.82),
        (1.38, 0.11, 0.76),
    ]
    rings = []
    for li, (y, r, z_sq) in enumerate(levels):
        row = []
        for i in range(segs):
            a = i * 2.0 * math.pi / segs + twist[li]
            rm = r * radii_mod[i]
            row.append(bm.verts.new((math.sin(a) * rm, y, math.cos(a) * rm * z_sq)))
        rings.append(row)
    bot_c = bm.verts.new((0.0, -0.08, 0.0))
    top_c = bm.verts.new((0.02, 1.56, 0.01))
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new([bot_c, rings[0][j], rings[0][i]])
        for r in range(len(rings) - 1):
            bm.faces.new([rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i]])
        bm.faces.new([top_c, rings[-1][i], rings[-1][j]])
    return finalize_bmesh(name, bm, bevel_width=0.005, bevel_segments=1, smooth=False)


# 15. maglev_shuttle: Sleek aerodynamic translucent capsule tram shell riding the Citadel rail tracks!
# Local +Z is forward direction of travel, +Y is up, +/-X is width. Watertight closed faceted canopy.
def build_maglev_shuttle(name="maglev_shuttle"):
    bm = bmesh.new()
    # Cross-section profiles along Z from rear (-0.28) to nose (+0.28)
    stations = [
        (-0.27, 0.055, 0.045, 0.012),
        (-0.20, 0.098, 0.086, 0.004),
        (-0.08, 0.112, 0.102, 0.000),
        (0.08, 0.112, 0.102, 0.000),
        (0.20, 0.094, 0.080, 0.004),
        (0.27, 0.050, 0.040, 0.012),
    ]
    rings = []
    for z, hw, hh, y_lift in stations:
        pts = [
            (-hw * 0.78, y_lift, z),
            (-hw, y_lift + hh * 0.36, z),
            (-hw * 0.66, y_lift + hh * 0.92, z),
            (0.0, y_lift + hh, z),
            (hw * 0.66, y_lift + hh * 0.92, z),
            (hw, y_lift + hh * 0.36, z),
            (hw * 0.78, y_lift, z),
            (0.0, y_lift - 0.008, z),
        ]
        rings.append([bm.verts.new(p) for p in pts])
    m = len(rings[0])
    tail_c = bm.verts.new((0.0, 0.032, -0.305))
    nose_c = bm.verts.new((0.0, 0.028, 0.310))
    for i in range(m):
        j = (i + 1) % m
        bm.faces.new([tail_c, rings[0][j], rings[0][i]])
        for r in range(len(rings) - 1):
            bm.faces.new([rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i]])
        bm.faces.new([nose_c, rings[-1][i], rings[-1][j]])
    return finalize_bmesh(name, bm, bevel_width=0.004, bevel_segments=1, smooth=False)


objects = [
    build_lotus_petal("lotus_petal_outer", length=0.54, width=0.27, lift=0.24, thickness=0.028),
    build_lotus_petal("lotus_petal_inner", length=0.44, width=0.19, lift=0.29, thickness=0.022),
    build_core_jewel("core_jewel", radius=0.46, height=1.42, sides=10),
    build_bow_knuckle("bow_knuckle"),
    build_bow_capital("bow_capital"),
    build_crown_crest("crown_crest"),
    build_memory_stele("memory_stele_0", height=0.23, width=0.102, depth=0.036, crown_skew=0.00),
    build_memory_stele("memory_stele_1", height=0.27, width=0.096, depth=0.034, crown_skew=0.012),
    build_memory_stele("memory_stele_2", height=0.195, width=0.108, depth=0.038, crown_skew=-0.010),
    build_turret_corbel("turret_corbel"),
    build_keel_spire("keel_spire"),
    build_nacelle_cowl("nacelle_cowl"),
    build_monolith_pillar("monolith_pillar"),
    build_dock_claw("dock_claw"),
    build_vault_gear("vault_gear"),
    build_pod_cradle("pod_cradle"),
    build_emerald_monolith("emerald_monolith"),
    build_maglev_shuttle("maglev_shuttle"),
]

# Arrange spaced out in the .blend file for comfortable visual inspection in Blender
depsgraph = bpy.context.evaluated_depsgraph_get()
encoded_parts = {}
total_tris = 0

for idx, obj in enumerate(objects):
    eval_obj = obj.evaluated_get(depsgraph)
    mesh = eval_obj.to_mesh()
    mesh.calc_loop_triangles()

    # Verify manifold watertightness on refractive / iris / heavy megastructure solids
    if obj.name in ("core_jewel", "lotus_petal_outer", "lotus_petal_inner", "nacelle_cowl", "monolith_pillar", "dock_claw", "vault_gear", "pod_cradle", "emerald_monolith", "maglev_shuttle"):
        check_bm = bmesh.new()
        check_bm.from_mesh(mesh)
        bmesh.ops.remove_doubles(check_bm, verts=check_bm.verts, dist=1e-6)
        non_manifold = [e for e in check_bm.edges if len(e.link_faces) != 2]
        assert not non_manifold, f"{obj.name} has {len(non_manifold)} non-manifold edges"
        vol = check_bm.calc_volume(signed=True)
        assert vol > 0, f"{obj.name} signed volume must be positive, got {vol}"
        check_bm.free()

    # Extract deduplicated welded vertices and outward-wound triangle indices
    # Note: Blender uses Z-up, Y-forward; our Three.js construct uses Y-up, Z-forward.
    # All builders above already authored coordinates directly in (x, y_up, z_forward)!
    verts = [tuple(round(c, 6) for c in v.co) for v in mesh.vertices]
    tris = []
    for tri in mesh.loop_triangles:
        a, b, c = tri.vertices
        # Verify non-degenerate
        pa, pb, pc = Vector(verts[a]), Vector(verts[b]), Vector(verts[c])
        if (pb - pa).cross(pc - pa).length > 1e-8:
            tris.extend([a, b, c])

    assert len(verts) < 65535, f"{obj.name} exceeds uint16 index range"
    xs = [v[0] for v in verts]
    ys = [v[1] for v in verts]
    zs = [v[2] for v in verts]
    min_v = [min(xs), min(ys), min(zs)]
    max_v = [max(xs), max(ys), max(zs)]
    span = [max(1e-6, max_v[k] - min_v[k]) for k in range(3)]

    v_buf = bytearray()
    for vx, vy, vz in verts:
        qx = int(round((vx - min_v[0]) / span[0] * 65535))
        qy = int(round((vy - min_v[1]) / span[1] * 65535))
        qz = int(round((vz - min_v[2]) / span[2] * 65535))
        v_buf.extend(struct.pack("<HHH", qx, qy, qz))

    i_buf = struct.pack(f"<{len(tris)}H", *tris)
    total_tris += len(tris) // 3
    encoded_parts[obj.name] = {
        "min": [round(x, 6) for x in min_v],
        "span": [round(x, 6) for x in span],
        "v": base64.b64encode(bytes(v_buf)).decode("ascii"),
        "i": base64.b64encode(bytes(i_buf)).decode("ascii"),
    }
    eval_obj.to_mesh_clear()

    # Lay out neatly along X in the saved .blend showcase
    obj.location.x = (idx - len(objects) / 2.0) * 1.15

# Export canonical GLB & save .blend project
bpy.ops.export_scene.gltf(filepath=GLB_OUT, export_format="GLB", export_apply=True)
bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)

ts_lines = [
    "// Generated by scripts/blender-sculpt-construct.py via Blender 5.2 LTS.",
    "// Canonical assets: apps/agent-construct/blender/construct-hero-parts.blend & src/assets/hero-parts.glb.",
    "import * as T from 'three';",
    "",
    f"export type SculptName = {' | '.join(repr(k) for k in encoded_parts)};",
    "",
    "const RAW: Record<SculptName, { min: [number, number, number]; span: [number, number, number]; v: string; i: string }> = "
    + json.dumps(encoded_parts, separators=(",", ":"))
    + ";",
    "",
    "function decodeBytes(b64: string): Uint8Array {",
    "  const bin = atob(b64), out = new Uint8Array(bin.length);",
    "  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);",
    "  return out;",
    "}",
    "",
    "const cache = new Map<SculptName, T.BufferGeometry>();",
    "",
    "/** Returns a fresh clone of a Blender-sculpted manifold mesh. */",
    "export function blenderSculpt(name: SculptName): T.BufferGeometry {",
    "  let base = cache.get(name);",
    "  if (!base) {",
    "    const entry = RAW[name];",
    "    const vb = decodeBytes(entry.v), ib = decodeBytes(entry.i);",
    "    const v16 = new Uint16Array(vb.buffer, vb.byteOffset, vb.byteLength >> 1);",
    "    const i16 = new Uint16Array(ib.buffer, ib.byteOffset, ib.byteLength >> 1);",
    "    const count = v16.length / 3, pos = new Float32Array(v16.length);",
    "    const [mx, my, mz] = entry.min, [sx, sy, sz] = entry.span;",
    "    for (let k = 0; k < count; k++) {",
    "      pos[k * 3] = mx + (v16[k * 3] / 65535) * sx;",
    "      pos[k * 3 + 1] = my + (v16[k * 3 + 1] / 65535) * sy;",
    "      pos[k * 3 + 2] = mz + (v16[k * 3 + 2] / 65535) * sz;",
    "    }",
    "    base = new T.BufferGeometry();",
    "    base.setAttribute('position', new T.BufferAttribute(pos, 3));",
    "    base.setIndex(new T.BufferAttribute(new Uint16Array(i16), 1));",
    "    base.computeVertexNormals();",
    "    cache.set(name, base);",
    "  }",
    "  return base.clone();",
    "}",
    "",
]

with open(TS_OUT, "w", encoding="utf-8") as f:
    f.write("\n".join(ts_lines))

print(
    "SCULPTED_OK",
    json.dumps(
        {
            "parts": list(encoded_parts.keys()),
            "total_tris": total_tris,
            "ts_bytes": os.path.getsize(TS_OUT),
            "glb_bytes": os.path.getsize(GLB_OUT),
            "blend_bytes": os.path.getsize(BLEND_OUT),
        }
    ),
)
