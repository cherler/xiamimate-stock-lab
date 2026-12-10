import bpy, sys, json, os
glb, out = sys.argv[sys.argv.index('--')+1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
meshes=[o for o in bpy.data.objects if o.type=='MESH']
stats={
  'objects':len(bpy.data.objects),'meshes':len(meshes),
  'with_color':sum(1 for o in meshes if o.data.color_attributes),
  'with_uv':sum(1 for o in meshes if o.data.uv_layers),
  'images':[i.name+' %dx%d'%tuple(i.size) for i in bpy.data.images],
  'actions':[a.name for a in bpy.data.actions],
  'components':sorted({o.name for o in bpy.data.objects if o.type=='EMPTY' and o.name in ('market-feed','context','memory-search','admission','interior-frame')}),
  'verts':sum(len(o.data.vertices) for o in meshes),
}
print('STATS '+json.dumps(stats,ensure_ascii=False))
# Simple turntable preview: frame the import, sun + sky, Eevee.
scene=bpy.context.scene
scene.render.engine='BLENDER_EEVEE' if 'BLENDER_EEVEE' in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE_NEXT'
scene.render.resolution_x,scene.render.resolution_y=900,900
world=bpy.data.worlds.new('w');scene.world=world;world.use_nodes=True
world.node_tree.nodes['Background'].inputs[0].default_value=(.62,.74,.82,1);world.node_tree.nodes['Background'].inputs[1].default_value=.9
sun=bpy.data.objects.new('sun',bpy.data.lights.new('sun','SUN'));sun.data.energy=3.5;sun.rotation_euler=(0.9,0,-0.6);scene.collection.objects.link(sun)
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam'));scene.collection.objects.link(cam);scene.camera=cam
cam.data.type='ORTHO'
import mathutils
mins=mathutils.Vector((1e9,)*3);maxs=-mins
for o in meshes:
  for c in o.bound_box:
    w=o.matrix_world@mathutils.Vector(c);mins=mathutils.Vector(map(min,mins,w));maxs=mathutils.Vector(map(max,maxs,w))
center=(mins+maxs)/2;size=max(maxs-mins)
cam.data.ortho_scale=size*1.15
d=mathutils.Vector((0.12,-1,0.18)).normalized()  # glTF +Z forward becomes Blender -Y
cam.location=center+d*size*3
cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler()
scene.frame_set(0)
scene.render.filepath=out
bpy.ops.render.render(write_still=True)
print('RENDERED',out,os.path.getsize(out))
