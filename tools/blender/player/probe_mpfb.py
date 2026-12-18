"""Headless MPFB2 service probe. Produces no game asset."""
import json
import importlib
import os
import sys

import bpy


def argument(name):
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if name not in args:
        raise RuntimeError(f"Missing required argument: {name}")
    return os.path.abspath(args[args.index(name) + 1])


argument("--mpfb-parent")  # Retained so the probe records the intended official distribution.
mpfb = importlib.import_module("bl_ext.user_default.mpfb")
services = importlib.import_module(f"{mpfb.__package__}.services")
HumanService = services.HumanService
TargetService = services.TargetService

bpy.ops.wm.read_factory_settings(use_empty=True)
macro = TargetService.get_default_macro_info_dict()
macro.update({"gender": 0.92, "age": 0.32, "muscle": 0.58, "weight": 0.48, "height": 0.56, "proportions": 0.54})
macro["race"] = {"asian": 0.72, "caucasian": 0.28, "african": 0.0}
body = HumanService.create_human(
    mask_helpers=True,
    detailed_helpers=True,
    extra_vertex_groups=True,
    feet_on_ground=True,
    scale=0.1,
    macro_detail_dict=macro,
)
body.name = "WHP_PLAYER_BODY"
rig = HumanService.add_builtin_rig(body, "game_engine", import_weights=True)
rig.name = "WHP_PLAYER_RIG"

print("MPFB_PROBE=" + json.dumps({
    "macro": macro,
    "bodyBounds": [[round(value, 5) for value in corner] for corner in body.bound_box],
    "bones": [bone.name for bone in rig.data.bones],
    "objects": [[obj.name, obj.type] for obj in bpy.context.scene.objects],
}, ensure_ascii=False))
