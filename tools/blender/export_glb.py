"""Export a disposable M3.5C toolchain GLB. Never use this as a game asset."""
import json
import os
import sys
import bpy


def argument(name):
    arguments = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if name not in arguments:
        raise RuntimeError(f"Missing required argument: {name}")
    return arguments[arguments.index(name) + 1]


output = os.path.abspath(argument("--output"))
os.makedirs(os.path.dirname(output), exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, 0.0))
probe = bpy.context.active_object
probe.name = "TOOLCHAIN_TEMPORARY_TEST_MESH"
probe["assetClass"] = "TOOLCHAIN_TEMPORARY_NON_GAME_ASSET"
material = bpy.data.materials.new("TOOLCHAIN_TEMPORARY_TEST_MATERIAL")
material.diffuse_color = (0.25, 0.55, 0.9, 1.0)
probe.data.materials.append(material)
bpy.ops.export_scene.gltf(filepath=output, export_format="GLB", export_yup=True)
if not os.path.isfile(output) or os.path.getsize(output) == 0:
    raise RuntimeError("Temporary GLB was not created")
print(json.dumps({
    "tool": "M3.5C_TEMPORARY_GLB_EXPORT",
    "export": "PASS",
    "output": output,
    "projectAssetCreated": False,
}))
