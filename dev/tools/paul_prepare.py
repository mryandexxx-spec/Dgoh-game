"""Offline budget pass on approved Meshy sources, preserving skin/UV/materials.
blender -b --python dev/tools/paul_prepare.py -- /path/to/paul-originals
"""
import bpy,sys
from pathlib import Path
r=Path(sys.argv[sys.argv.index('--')+1]).resolve()
for stem,target in [('rig',12000),('blade',2500)]:
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
 bpy.ops.import_scene.gltf(filepath=str(r/(stem+'.glb')))
 o=next(o for o in bpy.context.scene.objects if o.type=='MESH')
 bpy.context.view_layer.objects.active=o
 count=sum(len(p.vertices)-2 for p in o.data.polygons)
 if count>target:
  m=o.modifiers.new('Approved mobile budget','DECIMATE');m.ratio=(target-2)/count
  bpy.ops.object.modifier_apply(modifier=m.name)
 bpy.ops.export_scene.gltf(filepath=str(r/(stem+'-mobile.glb')),export_format='GLB',export_animations=False,export_all_influences=False)
