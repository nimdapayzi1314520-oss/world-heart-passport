"""Render the fixed Stage 4D Harbor visual-review set from its editable source."""
from __future__ import annotations

import json
import sys
from pathlib import Path

import bpy
from mathutils import Vector


def argument(name: str) -> str:
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    if name not in args:
        raise RuntimeError(f"Missing required argument: {name}")
    return args[args.index(name) + 1]


def optional_argument(name: str) -> str | None:
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    return args[args.index(name) + 1] if name in args else None


project_root = Path(argument("--project-root")).resolve()
output_dir = project_root / "DAY1_RELEASE_EVIDENCE/STAGE_4D_HARBOR_CANDIDATE"
output_dir.mkdir(parents=True, exist_ok=True)
scene = bpy.context.scene
camera = bpy.data.objects.get("STAGE4D_HARBOR_EVIDENCE_CAMERA")
if camera is None or camera.type != "CAMERA":
    raise RuntimeError("Source blend does not contain STAGE4D_HARBOR_EVIDENCE_CAMERA")
scene.camera = camera
scene.render.engine = "BLENDER_EEVEE"
scene.render.resolution_x = 1280
scene.render.resolution_y = 720
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.film_transparent = False


def game_world(x: float, y: float, z: float) -> Vector:
    return Vector((x, -z, y))


def place_camera(position: tuple[float, float, float], target: tuple[float, float, float], lens: float) -> None:
    camera.location = game_world(*position)
    camera.rotation_euler = (game_world(*target) - camera.location).to_track_quat("-Z", "Y").to_euler()
    camera.data.lens = lens


views = [
    ("01_spawn_to_waterfront", (0.0, 2.0, 12.1), (0.0, 1.3, -7.2), 30.0),
    ("02_harbor_imprint", (8.0, 2.15, 2.55), (11.3, 1.25, 6.15), 42.0),
    ("03_manhattan_route", (9.5, 2.3, 0.45), (15.0, 1.65, 4.0), 38.0),
    ("04_ferry_berth", (-1.0, 2.65, 1.0), (-9.0, 1.05, -8.2), 34.0),
    ("05_terminal_arrival", (-8.2, 2.45, 0.2), (-15.2, 1.55, 5.3), 37.0),
    ("06_waterfront_depth", (16.4, 2.85, 10.5), (-3.5, 1.1, -8.2), 31.0),
    ("07_boardwalk_materials", (4.0, 1.25, 4.7), (5.5, 0.25, -1.2), 48.0),
    ("08_high_overview", (0.0, 14.5, 20.5), (0.0, 1.1, 1.5), 34.0),
    ("09_landward_terminal", (0.0, 2.6, 4.4), (0.0, 3.15, 31.0), 31.0),
]
requested_view = optional_argument("--view")
rendered = []
for name, position, target, lens in views:
    if requested_view and name != requested_view:
        continue
    place_camera(position, target, lens)
    path = output_dir / f"{name}.png"
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    rendered.append(str(path))
print(json.dumps({"tool": "STAGE_4D_HARBOR_EVIDENCE_RENDER", "renders": rendered}, indent=2))
