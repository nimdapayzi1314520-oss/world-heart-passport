"""Render the fixed Stage 4B visual-review set from the editable source blend."""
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
output_dir = project_root / "M3.5_EVIDENCE/STAGE_4B_TIMES_SQUARE_REFINEMENT"
output_dir.mkdir(parents=True, exist_ok=True)
scene = bpy.context.scene
camera = bpy.data.objects.get("STAGE4_EVIDENCE_CAMERA")
if camera is None or camera.type != "CAMERA":
    raise RuntimeError("Source blend does not contain STAGE4_EVIDENCE_CAMERA")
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
    ("01_spawn_route", (0.0, 2.2, 21.0), (0.0, 3.9, -5.5), 31.0),
    ("02_davis_zone", (3.6, 2.5, 0.4), (-1.2, 2.0, -8.7), 36.0),
    ("03_crosswalk", (0.0, 2.3, 13.8), (0.0, 1.8, 5.4), 32.0),
    ("04_west_facades", (0.6, 4.6, 8.8), (-16.5, 8.0, 1.0), 38.0),
    ("05_east_facades", (-0.6, 4.8, 8.8), (16.5, 8.4, 1.0), 38.0),
    ("06_subway_entry", (3.8, 3.65, 3.0), (10.4, 0.42, -1.6), 32.0),
    ("07_night_overview", (0.0, 13.0, 25.0), (0.0, 7.0, -4.0), 29.0),
    ("08_module_detail", (7.2, 2.3, 4.0), (7.2, 1.3, 9.0), 48.0),
    ("09_storefront_depth", (-4.0, 2.35, 3.4), (-12.5, 1.9, -0.7), 38.0),
    ("10_street_density", (4.8, 3.0, 18.5), (0.0, 2.2, 3.5), 35.0),
]
rendered = []
requested_view = optional_argument("--view")
for name, position, target, lens in views:
    if requested_view and name != requested_view:
        continue
    place_camera(position, target, lens)
    path = output_dir / f"{name}.png"
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    rendered.append(str(path))
print(json.dumps({"tool": "STAGE_4B_TIMES_SQUARE_EVIDENCE_RENDER", "renders": rendered}, indent=2))
