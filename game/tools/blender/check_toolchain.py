"""M3.5C Blender Python smoke check. This never creates a project asset."""
import json
import bpy

bpy.ops.wm.read_factory_settings(use_empty=True)
probe = bpy.data.objects.new("TOOLCHAIN_PYTHON_PROBE", None)
bpy.context.collection.objects.link(probe)
print(json.dumps({
    "tool": "M3.5C_TOOLCHAIN_CHECK",
    "blenderVersion": bpy.app.version_string,
    "python": "PASS",
    "temporaryScene": "PASS",
    "projectAssetCreated": False,
}))
