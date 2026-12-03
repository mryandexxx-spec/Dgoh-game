"""Blender: decimate approved blade and bisect rear cloak, preserving UVs.
blender -b --python dev/tools/leto_prepare_accessories.py -- PATH_TO_EXTRACTED_SOURCES
"""
import bpy,sys
from pathlib import Path
r=Path(sys.argv[sys.argv.index('--')+1]).resolve()
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(r/'blade.glb'))
o=next(o for o in bpy.context.scene.objects if o.type=='MESH');bpy.context.view_layer.objects.active=o
m=o.modifiers.new('Mobile triangle budget','DECIMATE');m.ratio=2498/2646;bpy.ops.object.modifier_apply(modifier=m.name)
bpy.ops.export_scene.gltf(filepath=str(r/'blade-mobile.glb'),export_format='GLB',export_animations=False)
import bmesh
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(r/'cape.glb'));o=next(o for o in bpy.context.scene.objects if o.type=='MESH');bm=bmesh.new();bm.from_mesh(o.data)
# glTF +Y is Blender +Z, glTF +Z is Blender -Y. Preserve the upper
# rear drape; the former waist cut removed the entire shoulder attachment.
for co,no,inner,outer in [((0,0,.34),(0,0,1),False,True),((0,-.055,0),(0,1,0),True,False)]:
 bmesh.ops.bisect_plane(bm,geom=list(bm.verts)+list(bm.edges)+list(bm.faces),dist=1e-6,plane_co=co,plane_no=no,clear_inner=inner,clear_outer=outer)
bm.to_mesh(o.data);bm.free();o.data.update()
bpy.ops.export_scene.gltf(filepath=str(r/'cape-trim.glb'),export_format='GLB',export_animations=False)
