"""Export one locally built R3 player development candidate.

The output deliberately remains DEV_REVIEW_CANDIDATE. It shares the accepted
animation/node contract so runtime integration can be reviewed without
changing the 23/14/9 formal inventory or any accepted asset hash.
"""
from __future__ import annotations

import json
import math
import os
import sys

import bpy
from mathutils import Vector


def argument(name: str) -> str:
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    if name not in args:
        raise RuntimeError(f"Missing required argument: {name}")
    return args[args.index(name) + 1]


output = os.path.abspath(argument("--output"))
required_actions = {"Idle", "Walk", "Run", "Interact", "Dialogue"}
root = bpy.data.objects.get("M3_5_PLAYER_ROOT") or bpy.data.objects.get("PLAYER_ROOT")
if root is None:
    raise RuntimeError("R3 source is missing the player semantic root")
if root.get("formalAssetReady") is not False or root.get("assetStatus") != "DEV_REVIEW_CANDIDATE":
    raise RuntimeError("R3 output must remain a non-formal development candidate")
if any(token in obj.name.upper() for obj in bpy.data.objects for token in ["DEV_PROXY", "PLACEHOLDER", "PRIMITIVE_HUMANOID"]):
    raise RuntimeError("Proxy or primitive marker detected")

hierarchy = {root, *root.children_recursive}
meshes = [obj for obj in hierarchy if obj.type == "MESH"]
armatures = [obj for obj in hierarchy if obj.type == "ARMATURE"]
if not meshes or len(armatures) != 1:
    raise RuntimeError("Candidate requires render meshes and one humanoid armature")
missing_actions = sorted(required_actions - {action.name for action in bpy.data.actions})
if missing_actions:
    raise RuntimeError(f"Missing exact actions: {missing_actions}")
skin = bpy.data.objects.get("PLAYER_SKIN")
shape_keys = skin.data.shape_keys.key_blocks if skin and skin.data.shape_keys else []
if "FACE_B" not in shape_keys:
    raise RuntimeError("Candidate is missing the authored FACE_B morph target")

triangles = sum(sum(max(0, len(poly.vertices) - 2) for poly in obj.data.polygons) for obj in meshes)
if triangles > 50000:
    raise RuntimeError(f"R3 player LOD0 triangle ceiling exceeded: {triangles} > 50000")
if any(not obj.data.materials or any(material is None for material in obj.data.materials) for obj in meshes):
    raise RuntimeError("Every candidate mesh must have a material")
if any(not math.isfinite(value) for obj in hierarchy for value in [*obj.location, *obj.rotation_euler, *obj.scale]):
    raise RuntimeError("Non-finite transform detected")
corners = [obj.matrix_world @ Vector(corner) for obj in meshes for corner in obj.bound_box]
height = max(point.z for point in corners) - min(point.z for point in corners)
if not 1.60 <= height <= 1.90:
    raise RuntimeError(f"Candidate adult height is invalid: {height}")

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
    export_morph=True,
    export_morph_normal=True,
    export_extras=True,
)
if not os.path.isfile(output) or os.path.getsize(output) == 0:
    raise RuntimeError("Candidate GLB export did not produce a file")

print("R3_PLAYER_CANDIDATE_EXPORT=" + json.dumps({
    "output": output,
    "bytes": os.path.getsize(output),
    "assetStatus": root.get("assetStatus"),
    "formalAssetReady": root.get("formalAssetReady"),
    "gender": root.get("avatarGender"),
    "hair": root.get("avatarHair"),
    "outfit": root.get("avatarOutfit"),
    "faceMorphs": [key.name for key in shape_keys],
    "triangles": triangles,
    "heightMeters": height,
    "actions": sorted(required_actions),
}, ensure_ascii=False, indent=2))
