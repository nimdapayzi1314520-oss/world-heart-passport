"""Render the fixed Stage 4F Heartline Lobby visual-review set."""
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
output_dir = project_root / "DAY1_RELEASE_EVIDENCE/STAGE_4F_HEARTLINE_LOBBY_CANDIDATE"
output_dir.mkdir(parents=True, exist_ok=True)
scene = bpy.context.scene
camera = bpy.data.objects.get("STAGE4F_LOBBY_EVIDENCE_CAMERA")
if camera is None or camera.type != "CAMERA":
    raise RuntimeError("Source blend does not contain STAGE4F_LOBBY_EVIDENCE_CAMERA")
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
    ("01_spawn_to_reception", (0.0, 2.05, 17.9), (-1.2, 1.45, -2.6), 30.0),
    ("02_checkin_anchor", (1.7, 1.62, 1.10), (-3.05, 1.22, -2.35), 42.0),
    ("03_elevator_anchor", (1.2, 1.78, 0.15), (7.20, 2.55, -7.05), 46.0),
    ("04_window_lounge", (2.9, 1.75, 5.9), (8.2, 1.05, 3.85), 38.0),
    ("05_reception_identity", (-8.2, 2.05, 2.35), (-3.45, 2.35, -5.8), 39.0),
    ("06_entry_gallery", (0.0, 1.90, 21.2), (0.0, 1.35, 7.0), 33.0),
    ("07_double_height_atrium", (9.0, 2.15, 6.8), (-1.6, 4.05, -1.9), 29.0),
    ("08_high_overview", (0.0, 6.75, 8.50), (0.0, 0.85, 0.30), 25.0),
    ("09_material_closeup", (2.1, 1.05, 3.15), (-0.45, 0.38, 0.85), 48.0),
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
print(json.dumps({"tool": "STAGE_4F_HEARTLINE_LOBBY_EVIDENCE_RENDER", "renders": rendered}, indent=2))
