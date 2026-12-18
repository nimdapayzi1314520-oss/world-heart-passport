"""Normalize the public Quaternius Standard GLB to the project humanoid contract.

Quaternius' March 2025 Standard download uses Blender DEF bone names while the
later package used by the accepted character sources uses the 53-bone game
engine names. Both packages contain the same project-selected action names.
This tool performs only a deterministic bone rename and clean GLB export; it
does not create or promote a formal character asset.
"""
from __future__ import annotations

import json
import os
import sys

import bpy


def argument(name: str) -> str:
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    if name not in args:
        raise RuntimeError(f"Missing required argument: {name}")
    return os.path.abspath(args[args.index(name) + 1])


source = argument("--input")
output = argument("--output")

side_names = {
    "shoulder": "clavicle",
    "upper_arm": "upperarm",
    "forearm": "lowerarm",
    "hand": "hand",
    "f_index.01": "index_01",
    "f_index.02": "index_02",
    "f_index.03": "index_03",
    "f_middle.01": "middle_01",
    "f_middle.02": "middle_02",
    "f_middle.03": "middle_03",
    "f_pinky.01": "pinky_01",
    "f_pinky.02": "pinky_02",
    "f_pinky.03": "pinky_03",
    "f_ring.01": "ring_01",
    "f_ring.02": "ring_02",
    "f_ring.03": "ring_03",
    "thumb.01": "thumb_01",
    "thumb.02": "thumb_02",
    "thumb.03": "thumb_03",
    "thigh": "thigh",
    "shin": "calf",
    "foot": "foot",
    "toe": "ball",
}

bone_names = {
    "root": "root",
    "DEF-hips": "pelvis",
    "DEF-spine.001": "spine_01",
    "DEF-spine.002": "spine_02",
    "DEF-spine.003": "spine_03",
    "DEF-neck": "neck_01",
    "DEF-head": "head",
}
for old_stem, new_stem in side_names.items():
    bone_names[f"DEF-{old_stem}.L"] = f"{new_stem}_l"
    bone_names[f"DEF-{old_stem}.R"] = f"{new_stem}_r"

required_actions = {"Idle_Loop", "Walk_Loop", "Jog_Fwd_Loop", "Interact", "Idle_Talking_Loop"}

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=source)
armatures = [obj for obj in bpy.context.scene.objects if obj.type == "ARMATURE"]
if len(armatures) != 1:
    raise RuntimeError(f"Expected exactly one source armature, found {len(armatures)}")
rig = armatures[0]
actual_names = {bone.name for bone in rig.data.bones}
if actual_names == set(bone_names.values()):
    profile = "canonical-53"
elif actual_names == set(bone_names):
    profile = "quaternius-standard-2025-def"
    for old_name, new_name in bone_names.items():
        rig.data.bones[old_name].name = new_name
else:
    missing = sorted(set(bone_names) - actual_names)
    unexpected = sorted(actual_names - set(bone_names))
    raise RuntimeError(f"Unsupported source skeleton; missing={missing}, unexpected={unexpected}")

actions = {action.name for action in bpy.data.actions}
missing_actions = sorted(required_actions - actions)
if missing_actions:
    raise RuntimeError(f"Source package lacks project-selected clips: {missing_actions}")

final_names = {bone.name for bone in rig.data.bones}
if final_names != set(bone_names.values()):
    raise RuntimeError("Canonical 53-bone rename did not complete")

rig.name = rig.data.name = "UAL_STANDARD_GAME_ENGINE_RIG"
for obj in bpy.context.scene.objects:
    obj.select_set(True)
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
    raise RuntimeError("Normalized GLB export did not produce a file")

print("R3_UAL_NORMALIZATION=" + json.dumps({
    "source": source,
    "output": output,
    "sourceProfile": profile,
    "boneCount": len(final_names),
    "actions": sorted(actions),
    "formalAssetReady": False,
    "assetStatus": "AUTHORING_INPUT_ONLY",
}, ensure_ascii=False, indent=2))
