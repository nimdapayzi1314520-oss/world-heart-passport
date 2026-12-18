"""Strict clean-session validator for a real formal character candidate."""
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


source = os.path.abspath(argument("--input"))
role = optional_argument("--role", "player").strip().lower()
if role not in {"player", "davis"}:
    raise RuntimeError(f"Unsupported formal character role: {role}")
required_actions = ["Idle", "Dialogue"] if role == "davis" else ["Idle", "Walk", "Run", "Interact", "Dialogue"]
errors = []
if not os.path.isfile(source) or os.path.getsize(source) == 0:
    raise RuntimeError(f"Player GLB is missing or empty: {source}")

bpy.ops.wm.read_factory_settings(use_empty=True)
try:
    bpy.ops.import_scene.gltf(filepath=source)
except Exception as error:
    raise RuntimeError(f"Clean GLB re-import failed: {error}") from error

all_objects = list(bpy.context.scene.objects)
root = (bpy.data.objects.get("M3_5_DAVIS_ROOT") or bpy.data.objects.get("DAVIS_ROOT")) if role == "davis" else (bpy.data.objects.get("M3_5_PLAYER_ROOT") or bpy.data.objects.get("PLAYER_ROOT"))
objects = [root, *root.children_recursive] if root is not None else all_objects
meshes = [obj for obj in objects if obj.type == "MESH" and len(obj.data.vertices) > 0]
armatures = [obj for obj in objects if obj.type == "ARMATURE"]
if root is None:
    errors.append("semantic player root is missing")
if not meshes:
    errors.append("renderable mesh is missing")
if not armatures:
    errors.append("armature is missing")
skinned = [obj for obj in meshes if any(mod.type == "ARMATURE" for mod in obj.modifiers)]
if not skinned:
    errors.append("skinned mesh is missing")
if any(token in obj.name.upper() for obj in objects for token in ["DEV_PROXY", "PLACEHOLDER", "TOOLCHAIN_TEMPORARY", "PRIMITIVE_HUMANOID"]):
    errors.append("known proxy/placeholder marker detected")
if any(obj.type in {"CAMERA", "LIGHT"} for obj in objects):
    errors.append("helper camera or light shipped in player GLB")

material_errors = [obj.name for obj in meshes if not obj.data.materials or any(material is None for material in obj.data.materials)]
if material_errors:
    errors.append(f"missing materials: {', '.join(material_errors)}")
images = {node.image for obj in meshes for material in obj.data.materials if material and material.use_nodes and material.node_tree for node in material.node_tree.nodes if node.type == "TEX_IMAGE" and node.image}
if not images:
    errors.append("no material textures resolved")
oversized = [f"{image.name} ({image.size[0]}x{image.size[1]})" for image in images if max(image.size) > 2048]
if oversized:
    errors.append(f"textures exceed 2K: {', '.join(oversized)}")

triangles = sum(sum(max(0, len(poly.vertices) - 2) for poly in obj.data.polygons) for obj in meshes)
if triangles > 120000:
    errors.append(f"triangle count exceeds 120000: {triangles}")
available_actions = sorted(action.name for action in bpy.data.actions)
missing_actions = [name for name in required_actions if name not in available_actions]
if missing_actions:
    errors.append(f"missing exact animations: {', '.join(missing_actions)}")

bone_aliases = {
    "root": ["root", "master", "root.x"], "hips": ["hips", "pelvis", "root.x"],
    "spine": ["spine", "spine01", "spine_01"], "chest": ["chest", "spine02", "spine_02", "spine1"],
    "neck": ["neck", "neck01", "neck_01"], "head": ["head"],
    "left_clavicle": ["leftshoulder", "clavicle_l", "shoulder.l", "upperarm01.l"],
    "right_clavicle": ["rightshoulder", "clavicle_r", "shoulder.r", "upperarm01.r"],
    "left_arm": ["leftarm", "upperarm_l", "upper_arm.l", "upperarm.l"],
    "right_arm": ["rightarm", "upperarm_r", "upper_arm.r", "upperarm.r"],
    "left_forearm": ["leftforearm", "lowerarm_l", "forearm.l", "lower_arm.l"],
    "right_forearm": ["rightforearm", "lowerarm_r", "forearm.r", "lower_arm.r"],
    "left_hand": ["lefthand", "hand_l", "hand.l"], "right_hand": ["righthand", "hand_r", "hand.r"],
    "left_thigh": ["leftupleg", "thigh_l", "thigh.l", "upper_leg.l"],
    "right_thigh": ["rightupleg", "thigh_r", "thigh.r", "upper_leg.r"],
    "left_calf": ["leftleg", "calf_l", "shin.l", "lower_leg.l"],
    "right_calf": ["rightleg", "calf_r", "shin.r", "lower_leg.r"],
    "left_foot": ["leftfoot", "foot_l", "foot.l"], "right_foot": ["rightfoot", "foot_r", "foot.r"],
}
if armatures:
    bone_names = {bone.name.lower().replace("mixamorig:", "") for bone in armatures[0].data.bones}
    missing_bones = [semantic for semantic, aliases in bone_aliases.items() if not any(alias.lower() in bone_names for alias in aliases)]
    if missing_bones:
        errors.append(f"humanoid bone contract missing: {', '.join(missing_bones)}")

corners = [obj.matrix_world @ Vector(corner) for obj in meshes for corner in obj.bound_box]
minimum_z = min((point.z for point in corners), default=float("nan"))
maximum_z = max((point.z for point in corners), default=float("nan"))
if not math.isfinite(minimum_z) or not -0.05 <= minimum_z <= 0.08:
    errors.append(f"feet/ground reference outside tolerance: min Z={minimum_z}")
height = maximum_z - minimum_z if math.isfinite(maximum_z) else float("nan")
minimum_height, maximum_height = ((1.80, 1.90) if role == "davis" else (1.5, 2.2))
if not math.isfinite(height) or not minimum_height <= height <= maximum_height:
    errors.append(f"adult character height outside {minimum_height}–{maximum_height}m: {height}")
if any(not math.isfinite(value) for obj in objects for value in [*obj.location, *obj.rotation_euler, *obj.scale]):
    errors.append("non-finite object transform detected")
if root is not None and any(value < 0.9 or value > 1.1 for value in root.scale):
    errors.append(f"semantic root scale outside 0.9–1.1: {tuple(root.scale)}")
if root is not None:
    basis = root.matrix_world.to_3x3()
    # After Blender imports a Y-up glTF, glTF +Y is Blender +Z and glTF +Z is
    # Blender -Y. The contract requires those local axes to resolve to world
    # +Y/up and -Z/forward in Babylon, respectively.
    up_dot = (basis @ Vector((0.0, 0.0, 1.0))).normalized().dot(Vector((0.0, 0.0, 1.0)))
    forward_dot = (basis @ Vector((0.0, -1.0, 0.0))).normalized().dot(Vector((0.0, 1.0, 0.0)))
    if up_dot < 0.98:
        errors.append(f"semantic root up axis violates glTF +Y: dot={up_dot}")
    if forward_dot < 0.98:
        errors.append(f"semantic root forward axis violates glTF -Z: dot={forward_dot}")

report = {
    "tool": "STAGE_3_DAVIS_CLEAN_REIMPORT" if role == "davis" else "STAGE_2_PLAYER_CLEAN_REIMPORT",
    "role": role,
    "source": source,
    "meshCount": len(meshes),
    "objects": [{"name": obj.name, "type": obj.type, "parent": obj.parent.name if obj.parent else None, "dimensions": list(obj.dimensions)} for obj in objects],
    "ignoredImporterHelpers": [obj.name for obj in all_objects if obj not in objects],
    "armatureCount": len(armatures),
    "skinnedMeshCount": len(skinned),
    "triangles": triangles,
    "materials": len(bpy.data.materials),
    "textures": [{"name": image.name, "size": list(image.size)} for image in sorted(images, key=lambda item: item.name)],
    "animations": available_actions,
    "heightMeters": height,
    "groundMinimumZ": minimum_z,
    "upDot": up_dot if root is not None else None,
    "forwardDot": forward_dot if root is not None else None,
    "errors": errors,
}
print(json.dumps(report, ensure_ascii=False, indent=2))
if errors:
    raise SystemExit(1)
