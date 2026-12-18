"""Diagnostic-only comparison of Stage 2 source and target skeleton conventions."""
import json
import os
import sys

import bpy


def argument(name):
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    return os.path.abspath(args[args.index(name) + 1])


ual = argument("--ual")
target = bpy.data.objects.get("PLAYER_GAME_ENGINE_RIG")
before = set(bpy.context.scene.objects)
bpy.ops.import_scene.gltf(filepath=ual)
imported = [obj for obj in bpy.context.scene.objects if obj not in before]
source = next(obj for obj in imported if obj.type == "ARMATURE")
source.animation_data_create()
source.animation_data.action = bpy.data.actions.get("Idle_Loop")
bpy.context.scene.frame_set(15)

names = ["Root", "pelvis", "spine_01", "spine_02", "spine_03", "neck_01", "head", "upperarm_l", "lowerarm_l", "thigh_l", "calf_l", "foot_l"]
report = {
    "sourceObject": {"name": source.name, "matrixWorld": [list(row) for row in source.matrix_world]},
    "targetObject": {"name": target.name, "matrixWorld": [list(row) for row in target.matrix_world]},
    "sourceBones": [],
    "targetBones": [],
    "sourceBoneNames": sorted(bone.name for bone in source.data.bones),
    "targetBoneNames": sorted(bone.name for bone in target.data.bones),
    "commonBoneNames": sorted(set(bone.name.lower() for bone in source.data.bones) & set(bone.name.lower() for bone in target.data.bones)),
}
for rig, key in [(source, "sourceBones"), (target, "targetBones")]:
    by_lower = {bone.name.lower(): bone.name for bone in rig.pose.bones}
    for requested in names:
        actual = by_lower.get(requested.lower())
        if not actual:
            continue
        pose = rig.pose.bones[actual]
        report[key].append({
            "name": actual,
            "parent": pose.parent.name if pose.parent else None,
            "rest": [list(row) for row in pose.bone.matrix_local],
            "basis": [list(row) for row in pose.matrix_basis],
            "pose": [list(row) for row in pose.matrix],
        })
print("RETARGET_INSPECT=" + json.dumps(report, indent=2))
