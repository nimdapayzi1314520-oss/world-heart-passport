"""Render the fixed Stage 4E Butler Study visual-review set."""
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
output_dir = project_root / "DAY1_RELEASE_EVIDENCE/STAGE_4E_BUTLER_STUDY_CANDIDATE"
output_dir.mkdir(parents=True, exist_ok=True)
scene = bpy.context.scene
camera = bpy.data.objects.get("STAGE4E_STUDY_EVIDENCE_CAMERA")
if camera is None or camera.type != "CAMERA":
    raise RuntimeError("Source blend does not contain STAGE4E_STUDY_EVIDENCE_CAMERA")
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
    ("01_spawn_to_command_desk", (0.0, 1.95, 10.85), (0.0, 1.25, -2.0), 31.0),
    ("02_passport_interaction", (-1.18, 1.62, 0.04), (0.22, 1.25, -1.10), 52.0),
    ("03_globe_interaction", (2.35, 1.72, 0.55), (4.20, 1.72, -1.48), 47.0),
    ("04_desk_and_windows", (-5.6, 2.18, 2.0), (0.0, 1.35, -2.6), 36.0),
    ("05_west_library", (1.6, 2.25, 2.4), (-7.1, 2.35, 1.25), 34.0),
    ("06_east_reading_lounge", (7.95, 2.05, 1.25), (5.35, 1.12, 5.15), 40.0),
    ("07_south_gallery", (0.0, 2.15, 3.65), (0.0, 2.62, 12.50), 32.0),
    ("08_high_overview", (0.0, 5.18, 10.8), (0.0, 0.8, 2.3), 27.0),
    ("09_ceiling_and_materials", (7.20, 2.32, 8.65), (-0.65, 4.48, 1.15), 31.0),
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
print(json.dumps({"tool": "STAGE_4E_BUTLER_STUDY_EVIDENCE_RENDER", "renders": rendered}, indent=2))
