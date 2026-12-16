"""Re-import and inspect only the disposable M3.5C toolchain GLB."""
import json
import os
import sys
import bpy


def argument(name):
    arguments = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if name not in arguments:
        raise RuntimeError(f"Missing required argument: {name}")
    return arguments[arguments.index(name) + 1]


source = os.path.abspath(argument("--input"))
if not os.path.isfile(source):
    raise RuntimeError(f"Temporary GLB does not exist: {source}")
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=source)
meshes = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
if len(meshes) != 1 or meshes[0].name != "TOOLCHAIN_TEMPORARY_TEST_MESH":
    raise RuntimeError(f"Unexpected temporary GLB content: {[obj.name for obj in meshes]}")
if not meshes[0].data.materials or meshes[0].data.materials[0] is None:
    raise RuntimeError("Temporary GLB lost its material on import")
print(json.dumps({
    "tool": "M3.5C_TEMPORARY_GLB_REIMPORT",
    "reimport": "PASS",
    "meshCount": len(meshes),
    "projectAssetCreated": False,
}))
