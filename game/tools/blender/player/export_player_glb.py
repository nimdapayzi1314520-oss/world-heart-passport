"""Export an already art-directed formal character source.

This script never creates a humanoid. The default remains the Stage 2 player;
``--role davis`` selects the Stage 3 Davis contract.
"""
import json
import math
import os
import sys
import bpy
from mathutils import Vector


def argument(name):
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if name not in args:
        raise RuntimeError(f"Missing required argument: {name}")
    return args[args.index(name) + 1]


def optional_argument(name, default):
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    return args[args.index(name) + 1] if name in args else default


output = os.path.abspath(argument("--output"))
role = optional_argument("--role", "player").strip().lower()
if role not in {"player", "davis"}:
    raise RuntimeError(f"Unsupported formal character role: {role}")
required_actions = ["Idle", "Dialogue"] if role == "davis" else ["Idle", "Walk", "Run", "Interact", "Dialogue"]
root = (bpy.data.objects.get("M3_5_DAVIS_ROOT") or bpy.data.objects.get("DAVIS_ROOT")) if role == "davis" else (bpy.data.objects.get("M3_5_PLAYER_ROOT") or bpy.data.objects.get("PLAYER_ROOT"))
if root is None:
    raise RuntimeError(f"Source .blend does not contain the required semantic root for {role}")
if any(token in obj.name.upper() for obj in bpy.data.objects for token in ["DEV_PROXY", "PLACEHOLDER", "TOOLCHAIN_TEMPORARY", "PRIMITIVE_HUMANOID"]):
    raise RuntimeError("Proxy or temporary object marker detected")
missing_actions = [name for name in required_actions if bpy.data.actions.get(name) is None]
if missing_actions:
    raise RuntimeError(f"Missing exact actions: {', '.join(missing_actions)}")

hierarchy = {root, *root.children_recursive}
meshes = [obj for obj in hierarchy if obj.type == "MESH"]
armatures = [obj for obj in hierarchy if obj.type == "ARMATURE"]
if not meshes or not armatures:
    raise RuntimeError("Formal source must contain renderable meshes and a humanoid armature")
if not any(any(mod.type == "ARMATURE" for mod in obj.modifiers) for obj in meshes):
    raise RuntimeError("No skinned mesh is bound to an armature")

triangles = sum(sum(max(0, len(poly.vertices) - 2) for poly in obj.data.polygons) for obj in meshes)
if triangles > 120000:
    raise RuntimeError(f"Triangle limit exceeded: {triangles} > 120000")
if any(not obj.data.materials or any(material is None for material in obj.data.materials) for obj in meshes):
    raise RuntimeError("Every renderable mesh must have assigned materials")
images = {node.image for obj in meshes for material in obj.data.materials if material and material.use_nodes and material.node_tree for node in material.node_tree.nodes if node.type == "TEX_IMAGE" and node.image}
if not images:
    raise RuntimeError("No textures are connected to the formal player materials")
oversized = [image.name for image in images if max(image.size) > 2048]
if oversized:
    raise RuntimeError(f"Textures exceed 2K: {', '.join(oversized)}")

corners = [obj.matrix_world @ Vector(corner) for obj in meshes for corner in obj.bound_box]
minimum_z = min(point.z for point in corners)
if not -0.05 <= minimum_z <= 0.08:
    raise RuntimeError(f"Feet/geometry ground reference is outside tolerance: min Z={minimum_z:.4f}m")
if any(not math.isfinite(value) for obj in hierarchy for value in [*obj.location, *obj.rotation_euler, *obj.scale]):
    raise RuntimeError("Non-finite transform detected")

bpy.ops.object.select_all(action="DESELECT")
for obj in hierarchy:
    obj.select_set(True)
bpy.context.view_layer.objects.active = root
os.makedirs(os.path.dirname(output), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=output,
    export_format="GLB",
    use_selection=True,
    export_yup=True,
    export_animations=True,
    export_animation_mode="ACTIONS",
    export_force_sampling=True,
)
if not os.path.isfile(output) or os.path.getsize(output) == 0:
    raise RuntimeError(f"{role} GLB export did not produce a file")
print(json.dumps({"tool": "STAGE_3_DAVIS_EXPORT" if role == "davis" else "STAGE_2_PLAYER_EXPORT", "role": role, "output": output, "triangles": triangles, "textures": len(images), "actions": required_actions}, indent=2))
