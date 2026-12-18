"""Clean re-import validator for the Stage 4B Times Square review candidate."""
from __future__ import annotations

import json
import math
import os
import sys
from pathlib import Path

import bpy
from mathutils import Vector


def argument(name: str) -> str:
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    if name not in args:
        raise RuntimeError(f"Missing required argument: {name}")
    return args[args.index(name) + 1]


source = Path(argument("--input")).resolve()
errors: list[str] = []
if not source.is_file() or source.stat().st_size == 0:
    raise RuntimeError(f"Candidate does not exist: {source}")

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source))
objects = list(bpy.context.scene.objects)
names = {obj.name for obj in objects}
required_semantics = {
    "M3_5_TIMES_SQUARE_ROOT",
    "walkable_ground",
    "collision_static",
    "player_spawn",
    "davis_anchor",
    "camera_bounds",
    "interaction_davis",
    "navmesh",
}
missing = sorted(required_semantics - names)
if missing:
    errors.append(f"missing semantic nodes: {', '.join(missing)}")

helper_prefixes = ("collision", "navmesh", "camera_bounds", "player_spawn", "davis_anchor", "interaction_davis")
visual_meshes = [obj for obj in objects if obj.type == "MESH" and len(obj.data.vertices) and not obj.name.lower().startswith(helper_prefixes)]
collision_meshes = [obj for obj in objects if obj.type == "MESH" and obj.name.lower().startswith("collision")]
if len(visual_meshes) < 35:
    errors.append(f"candidate is too sparse: {len(visual_meshes)} visual meshes")
if len(visual_meshes) > 140:
    errors.append(f"Stage 4B visible mesh budget exceeded: {len(visual_meshes)} > 140")
if len(collision_meshes) < 4:
    errors.append(f"collision-compatible geometry incomplete: {len(collision_meshes)} meshes")

missing_materials = [obj.name for obj in visual_meshes if not obj.data.materials or any(material is None for material in obj.data.materials)]
if missing_materials:
    errors.append(f"missing materials: {', '.join(missing_materials)}")
images = {
    node.image
    for obj in visual_meshes
    for material in obj.data.materials
    if material and material.use_nodes and material.node_tree
    for node in material.node_tree.nodes
    if node.type == "TEX_IMAGE" and node.image
}
unresolved = sorted(image.name for image in images if image.size[0] < 1 or image.size[1] < 1)
if unresolved:
    errors.append(f"unresolved textures: {', '.join(unresolved)}")
textureless = []
for obj in visual_meshes:
    for material in obj.data.materials:
        material_images = [node.image for node in material.node_tree.nodes if node.type == "TEX_IMAGE" and node.image] if material and material.use_nodes and material.node_tree else []
        if not material_images:
            textureless.append(obj.name)
if textureless:
    errors.append(f"visual meshes without textures: {', '.join(sorted(set(textureless)))}")

triangles = sum(sum(max(0, len(poly.vertices) - 2) for poly in obj.data.polygons) for obj in visual_meshes)
if triangles < 120000:
    errors.append(f"Stage 4B candidate detail floor not met: {triangles} triangles")
if triangles > 180000:
    errors.append(f"Stage 4B candidate exceeds slice ceiling: {triangles} triangles")

corners = [obj.matrix_world @ Vector(corner) for obj in visual_meshes for corner in obj.bound_box]
diagonal = 0.0
if corners:
    minimum = Vector((min(p.x for p in corners), min(p.y for p in corners), min(p.z for p in corners)))
    maximum = Vector((max(p.x for p in corners), max(p.y for p in corners), max(p.z for p in corners)))
    diagonal = (maximum - minimum).length
    if not 20.0 <= diagonal <= 500.0:
        errors.append(f"bounding diagonal outside 20-500m: {diagonal:.3f}")

root = bpy.data.objects.get("M3_5_TIMES_SQUARE_ROOT")
up_dot = None
forward_dot = None
if root is not None:
    if root.get("productionStage") != "STAGE_4B_WORLD_KIT":
        errors.append(f"unexpected production stage: {root.get('productionStage')}")
    if root.get("batchedRenderableMeshes") != len(visual_meshes):
        errors.append(
            f"batch metadata mismatch: root={root.get('batchedRenderableMeshes')} imported={len(visual_meshes)}"
        )
    if any(not math.isfinite(value) for value in (*root.location, *root.rotation_euler, *root.scale)):
        errors.append("semantic root has non-finite transform")
    if any(not 0.9 <= value <= 1.1 for value in root.scale):
        errors.append(f"semantic root scale is not sane: {tuple(root.scale)}")
    basis = root.matrix_world.to_3x3()
    up_dot = (basis @ Vector((0.0, 0.0, 1.0))).normalized().dot(Vector((0.0, 0.0, 1.0)))
    forward_dot = (basis @ Vector((0.0, -1.0, 0.0))).normalized().dot(Vector((0.0, 1.0, 0.0)))
    if up_dot < 0.98:
        errors.append(f"semantic root violates glTF +Y up: dot={up_dot}")
    if forward_dot < 0.98:
        errors.append(f"semantic root violates glTF -Z forward: dot={forward_dot}")

spawn = bpy.data.objects.get("player_spawn")
davis = bpy.data.objects.get("davis_anchor")
interaction = bpy.data.objects.get("interaction_davis")
if spawn and abs(spawn.matrix_world.translation.z) > 0.25:
    errors.append(f"player spawn is not grounded: {spawn.matrix_world.translation.z:.3f}")
if davis and abs(davis.matrix_world.translation.z) > 0.25:
    errors.append(f"Davis anchor is not grounded: {davis.matrix_world.translation.z:.3f}")
if davis and interaction and (davis.matrix_world.translation - interaction.matrix_world.translation).length > 3.5:
    errors.append("Davis interaction anchor is outside the intended trigger relationship")


def game_bounds(obj: bpy.types.Object) -> tuple[float, float, float, float]:
    """Return minX/maxX/minZ/maxZ from Blender's re-imported X/-Y ground plane."""
    world_corners = [obj.matrix_world @ Vector(corner) for corner in obj.bound_box]
    game_x = [corner.x for corner in world_corners]
    game_z = [-corner.y for corner in world_corners]
    return min(game_x), max(game_x), min(game_z), max(game_z)


def contains(bounds: tuple[float, float, float, float], x: float, z: float, margin: float = 0.0) -> bool:
    min_x, max_x, min_z, max_z = bounds
    return min_x + margin <= x <= max_x - margin and min_z + margin <= z <= max_z - margin


navmesh = bpy.data.objects.get("navmesh")
camera_bounds = bpy.data.objects.get("camera_bounds")
if navmesh:
    nav_bounds = game_bounds(navmesh)
    required_route_points = {
        "player_spawn": (0.0, 16.0),
        "city_coordinate": (7.2, 9.0),
        "davis_interaction": (-1.5, -4.8),
        "davis_anchor": (-1.5, -7.2),
    }
    for label, (x, z) in required_route_points.items():
        if not contains(nav_bounds, x, z, 0.25):
            errors.append(f"navmesh does not contain required route point {label}: {(x, z)} in {nav_bounds}")
if navmesh and camera_bounds:
    nav_bounds = game_bounds(navmesh)
    camera_safe = game_bounds(camera_bounds)
    camera_radius = 14.0
    expanded_nav = (
        nav_bounds[0] - camera_radius,
        nav_bounds[1] + camera_radius,
        nav_bounds[2] - camera_radius,
        nav_bounds[3] + camera_radius,
    )
    if not (
        camera_safe[0] <= expanded_nav[0]
        and camera_safe[1] >= expanded_nav[1]
        and camera_safe[2] <= expanded_nav[2]
        and camera_safe[3] >= expanded_nav[3]
    ):
        errors.append(f"camera bounds do not contain navmesh plus 14m orbit radius: camera={camera_safe} required={expanded_nav}")

report = {
    "tool": "STAGE_4B_TIMES_SQUARE_CLEAN_REIMPORT",
    "source": str(source),
    "assetStatus": root.get("assetStatus") if root else None,
    "visualMeshes": len(visual_meshes),
    "sourceRenderableMeshes": root.get("sourceRenderableMeshes") if root else None,
    "collisionMeshes": len(collision_meshes),
    "triangles": triangles,
    "materials": len({material for obj in visual_meshes for material in obj.data.materials if material}),
    "textures": len(images),
    "boundingDiagonal": diagonal,
    "upDot": up_dot,
    "forwardDot": forward_dot,
    "errors": errors,
}
print(json.dumps(report, indent=2))
if errors:
    raise SystemExit(1)
