"""
Deterministic Blender 5.2 EEVEE render of the Misty Basalt Chasm Canyon backdrop
(apps/agent-construct/src/assets/sky-abyss-v2.jpg) matching the Octagonal Citadel Plinth reference:
- Jagged dark obsidian-basalt canyon cliff walls on the far left and right flanks
- Bright misty chasm opening at upper-back with soft diagonal cool daylight shafts from upper-right
- Deep calm dark slate-charcoal abyss below the platform (ZERO distracting pillars, circles, or columns in center!)
"""
import math
import os
import random
import bmesh
import bpy

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT = os.path.join(ROOT, "apps/agent-construct/src/assets/sky-abyss-v2.jpg")

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "BLENDER_EEVEE"
scene.eevee.taa_render_samples = 96
scene.render.resolution_x = 1600
scene.render.resolution_y = 900
scene.render.image_settings.file_format = "JPEG"
scene.render.image_settings.quality = 92
scene.render.filepath = OUT

# Atmospheric misty canyon world
world = bpy.data.worlds.new("ChasmCanyon")
scene.world = world
wn = world.node_tree.nodes
wl = world.node_tree.links
wn.clear()
bg = wn.new("ShaderNodeBackground")
bg.inputs["Color"].default_value = (0.012, 0.020, 0.026, 1.0)
bg.inputs["Strength"].default_value = 1.0
vol = wn.new("ShaderNodeVolumeScatter")
vol.inputs["Color"].default_value = (0.52, 0.68, 0.74, 1.0)
vol.inputs["Density"].default_value = 0.0052
vol.inputs["Anisotropy"].default_value = 0.62
out_w = wn.new("ShaderNodeOutputWorld")
wl.new(bg.outputs["Background"], out_w.inputs["Surface"])
wl.new(vol.outputs["Volume"], out_w.inputs["Volume"])
scene.eevee.use_volumetric_shadows = True


def make_mat(name, base_rgb, metallic=0.06, roughness=0.88, emit_rgb=None, emit_str=0.0):
    m = bpy.data.materials.new(name)
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_rgb, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emit_rgb and emit_str > 0:
        bsdf.inputs["Emission Color"].default_value = (*emit_rgb, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emit_str
    return m


mat_cliff_near = make_mat("BasaltNear", (0.020, 0.028, 0.033), metallic=0.05, roughness=0.86)
mat_cliff_mid = make_mat("BasaltMid", (0.042, 0.058, 0.066), metallic=0.04, roughness=0.90)
mat_cliff_far = make_mat("BasaltFar", (0.085, 0.115, 0.128), metallic=0.02, roughness=0.94)
mat_sky = make_mat("MistyChasmSky", (0.72, 0.84, 0.88), emit_rgb=(0.68, 0.82, 0.86), emit_str=4.2)


def build_craggy_cliff(name, seed, x_base, y_depth, width, height, z_center, mat, side):
    rng = random.Random(seed)
    bm = bmesh.new()
    nx, nz = 18, 26
    grid = []
    for iz in range(nz + 1):
        vz = z_center - height * 0.5 + height * (iz / nz)
        row = []
        for ix in range(nx + 1):
            u = ix / nx  # 0 = inner canyon face, 1 = outer wall
            # Jagged vertical strata + stepped basalt ledges
            strata = math.sin(vz * 0.45 + seed) * 1.1 + math.cos(vz * 1.15 - ix * 0.4) * 0.55
            crag = (rng.random() - 0.5) * 0.95
            inward_jut = math.sin((iz / nz) * math.pi) * 1.8 * (1.0 - u)
            vx = x_base + side * (u * width - inward_jut + strata * 0.45 + crag * 0.35)
            vy = y_depth + (u - 0.5) * 7.5 + crag * 0.65
            row.append(bm.verts.new((vx, vy, vz)))
        grid.append(row)
    for iz in range(nz):
        for ix in range(nx):
            v00, v10 = grid[iz][ix], grid[iz][ix + 1]
            v01, v11 = grid[iz + 1][ix], grid[iz + 1][ix + 1]
            if side > 0:
                bm.faces.new([v00, v10, v11, v01])
            else:
                bm.faces.new([v00, v01, v11, v10])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    scene.collection.objects.link(obj)
    return obj


# Near dark foreground canyon walls framing the far left & far right edges (like the uploaded reference!)
build_craggy_cliff("CliffNearL", 11, -13.5, -4.0, 8.0, 32.0, 0.0, mat_cliff_near, -1.0)
build_craggy_cliff("CliffNearR", 23, 13.5, -4.0, 8.0, 32.0, 0.0, mat_cliff_near, 1.0)

# Mid-distance overlapping canyon ridges receding into the mist
build_craggy_cliff("CliffMidL", 37, -10.8, 10.5, 9.0, 36.0, 4.5, mat_cliff_mid, -1.0)
build_craggy_cliff("CliffMidR", 53, 11.2, 10.5, 9.0, 36.0, 4.5, mat_cliff_mid, 1.0)

# Far upper rocky silhouettes partially veiled in upper chasm mist (leaving center dark below z=3 so core stays crisp!)
build_craggy_cliff("CliffFarL", 71, -6.5, 24.0, 11.0, 26.0, 11.5, mat_cliff_far, -1.0)
build_craggy_cliff("CliffFarR", 89, 7.8, 25.0, 11.0, 26.0, 12.0, mat_cliff_far, 1.0)

# Dark abyssal chasm floor slab keeping the center & lower half dark charcoal-obsidian
bpy.ops.mesh.primitive_plane_add(size=80.0, location=(0.0, 14.0, -8.5), rotation=(math.radians(72.0), 0.0, 0.0))
lower_shadow = bpy.context.active_object
lower_shadow.data.materials.append(mat_cliff_near)

# Soft misty upper chasm sky opening high at the top back
bpy.ops.mesh.primitive_plane_add(size=44.0, location=(0.0, 34.0, 17.5), rotation=(math.radians(85.0), 0.0, 0.0))
sky_card = bpy.context.active_object
sky_card.scale = (1.2, 0.48, 1.0)
sky_card.data.materials.append(mat_sky)

# Diagonal soft silver-cyan daylight shaft streaming from upper-right (exact match to uploaded reference!)
diag_sun = bpy.data.lights.new("DiagonalChasmShaft", type="SPOT")
diag_sun.energy = 240000.0
diag_sun.color = (0.76, 0.90, 0.96)
diag_sun.spot_size = math.radians(44.0)
diag_sun.spot_blend = 0.86
diag_sun.shadow_soft_size = 4.5
sun_obj = bpy.data.objects.new("DiagonalChasmShaft", diag_sun)
scene.collection.objects.link(sun_obj)
sun_obj.location = (11.5, 14.0, 18.5)
sun_obj.rotation_euler = (math.radians(-14.0), math.radians(34.0), 0.0)

# Subtle cool upper-left rim fill on the right cliff wall
rim_fill = bpy.data.lights.new("CanyonRim", type="POINT")
rim_fill.energy = 14000.0
rim_fill.color = (0.54, 0.74, 0.82)
rim_fill.shadow_soft_size = 8.0
rf_obj = bpy.data.objects.new("CanyonRim", rim_fill)
scene.collection.objects.link(rf_obj)
rf_obj.location = (-6.0, 16.0, 14.0)

cam_data = bpy.data.cameras.new("CanyonCam")
cam_data.lens = 26.0
cam_obj = bpy.data.objects.new("CanyonCam", cam_data)
scene.collection.objects.link(cam_obj)
cam_obj.location = (0.0, -21.0, 2.2)
cam_obj.rotation_euler = (math.radians(88.0), 0.0, 0.0)
scene.camera = cam_obj

bpy.ops.render.render(write_still=True)
print("CANYON_BACKDROP_OK", OUT, os.path.getsize(OUT))
