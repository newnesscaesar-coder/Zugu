import bpy, os, sys
src=sys.argv[-2]; dst=sys.argv[-1]
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=src)
objs=[o for o in bpy.context.scene.objects if o.type=='MESH']
if not objs: raise RuntimeError('No motorcycle mesh in '+src)
for o in objs:
    bpy.context.view_layer.objects.active=o
    o.select_set(True)
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.select_all(action='DESELECT')
for o in objs:o.select_set(True)
bpy.context.view_layer.objects.active=objs[0]
bpy.ops.object.join()
merged=bpy.context.view_layer.objects.active
bpy.context.scene.cursor.location=(0,0,0)
bpy.ops.object.origin_set(type='ORIGIN_CURSOR',center='MEDIAN')
bpy.ops.object.select_all(action='DESELECT');merged.select_set(True)
bpy.ops.export_scene.gltf(filepath=dst,export_format='GLB',use_selection=True,export_apply=True,export_materials='EXPORT')
print('Merged',len(objs),'objects into',dst)
