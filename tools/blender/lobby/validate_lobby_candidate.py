"""Clean re-import validator for the Stage 4F Heartline Lobby GLB candidate."""
from __future__ import annotations

import hashlib
import json
import math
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
project_root = Path(argument("--project-root")).resolve()
locked_reference = project_root / "assets/environment/heartline_hotel_lobby_v1.png"
expected_reference_hash = "2a21ee6cbdcc7e90e0b99a2bf341e9bba3df306b1f81545e9fc3905a23ecbe32"
errors: list[str] = []
if not source.is_file() or source.stat().st_size == 0:
    raise RuntimeError(f"Candidate does not exist: {source}")
if not locked_reference.is_file() or hashlib.sha256(locked_reference.read_bytes()).hexdigest() != expected_reference_hash:
    errors.append("locked Heartline lobby identity reference is missing or hash-drifted")

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source))
objects = list(bpy.context.scene.objects)
names = {obj.name for obj in objects}
required_semantics = {
    "DAY1_HEARTLINE_LOBBY_ROOT",
    "walkable_ground",
    "collision_static",
    "player_spawn",
    "camera_bounds",
    "navmesh",
    "interaction_checkin",
    "interaction_elevator",
}
missing = sorted(required_semantics - names)
if missing:
    errors.append(f"missing semantic nodes: {', '.join(missing)}")
if any(token in name.upper() for name in names for token in ("DEV_PROXY", "PLACEHOLDER", "TOOLCHAIN_TEMPORARY")):
    errors.append("proxy or temporary marker found in candidate")
if any(token in name.upper() for name in names for token in ("PRESS_E", "PRESS E", "GAMEPLAY_PROMPT", "INTERACT_PROMPT")):
    errors.append("baked gameplay text marker found in candidate")

required_identity_nodes = {
    "HEARTLINE_RECEPTION_DESK_BODY",
    "HEARTLINE_RECEPTION_DESK_STONE_TOP",
    "HEARTLINE_RECEPTION_ART_PANEL",
    "HEARTLINE_ELEVATOR_CORE",
    "HEARTLINE_MAIN_CEILING",
    "HEARTLINE_ATRIUM_MEDALLION",
    "HEARTLINE_WINDOW_GLASS_0",
}
missing_identity = sorted(required_identity_nodes - names)
if missing_identity:
    errors.append(f"missing Heartline identity nodes: {', '.join(missing_identity)}")

helper_prefixes = ("collision", "navmesh", "camera_bounds", "player_spawn", "interaction_")
visual_meshes = [
    obj for obj in objects
    if obj.type == "MESH" and len(obj.data.vertices) and not obj.name.lower().startswith(helper_prefixes)
]
collision_meshes = [obj for obj in objects if obj.type == "MESH" and obj.name.lower().startswith("collision_")]
if len(visual_meshes) < 28:
    errors.append(f"candidate is too sparse after batching: {len(visual_meshes)} visual meshes")
if len(visual_meshes) > 140:
    errors.append(f"Lobby visible mesh budget exceeded: {len(visual_meshes)} > 140")
if len(collision_meshes) < 8:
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
        material_images = [
            node.image for node in material.node_tree.nodes
            if node.type == "TEX_IMAGE" and node.image
        ] if material and material.use_nodes and material.node_tree else []
        if not material_images:
            textureless.append(obj.name)
if textureless:
    errors.append(f"visual meshes without textures: {', '.join(sorted(set(textureless)))}")
if len(images) < 16:
    errors.append(f"formal material texture set too small: {len(images)}")
if any("heartline_hotel_lobby_v1" in image.name.lower() for image in images):
    errors.append("locked lobby reference was embedded as a candidate texture")

triangles = sum(sum(max(0, len(poly.vertices) - 2) for poly in obj.data.polygons) for obj in visual_meshes)
if triangles < 25000:
    errors.append(f"Lobby candidate detail floor not met: {triangles} triangles")
if triangles > 80000:
    errors.append(f"Lobby candidate exceeds the 80k desktop slice ceiling: {triangles} triangles")

corners = [obj.matrix_world @ Vector(corner) for obj in visual_meshes for corner in obj.bound_box]
diagonal = 0.0
if corners:
    minimum = Vector((min(p.x for p in corners), min(p.y for p in corners), min(p.z for p in corners)))
    maximum = Vector((max(p.x for p in corners), max(p.y for p in corners), max(p.z for p in corners)))
    diagonal = (maximum - minimum).length
    if not 10.0 <= diagonal <= 120.0:
        errors.append(f"bounding diagonal outside 10-120m: {diagonal:.3f}")

root = bpy.data.objects.get("DAY1_HEARTLINE_LOBBY_ROOT")
up_dot = None
forward_dot = None
if root is not None:
    if root.get("assetStatus") != "FORMAL_CANDIDATE":
        errors.append(f"unexpected asset status: {root.get('assetStatus')}")
    if root.get("productionStage") != "STAGE_4F_HEARTLINE_LOBBY_FORMAL":
        errors.append(f"unexpected production stage: {root.get('productionStage')}")
    if root.get("formalAssetReady") not in (False, 0):
        errors.append("candidate claimed formalAssetReady before acceptance")
    if root.get("candidateRole") != "FORMAL_REVIEW_ONLY":
        errors.append(f"unexpected candidate role: {root.get('candidateRole')}")
    if root.get("lockedVisualReferenceSha256") != expected_reference_hash:
        errors.append("candidate identity-reference hash metadata drifted")
    if root.get("lockedReferenceEmbedded") not in (False, 0):
        errors.append("candidate claims the locked reference was embedded")
    if root.get("bakedGameplayText") not in (False, 0):
        errors.append("candidate claims baked gameplay text")
    if root.get("batchedRenderableMeshes") != len(visual_meshes):
        errors.append(f"batch metadata mismatch: root={root.get('batchedRenderableMeshes')} imported={len(visual_meshes)}")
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


def game_bounds(obj: bpy.types.Object) -> tuple[float, float, float, float]:
    world_corners = [obj.matrix_world @ Vector(corner) for corner in obj.bound_box]
    game_x = [corner.x for corner in world_corners]
    game_z = [-corner.y for corner in world_corners]
    return min(game_x), max(game_x), min(game_z), max(game_z)


def game_position(obj: bpy.types.Object) -> tuple[float, float, float]:
    position = obj.matrix_world.translation
    return position.x, position.z, -position.y


def contains(bounds: tuple[float, float, float, float], x: float, z: float, margin: float = 0.0) -> bool:
    min_x, max_x, min_z, max_z = bounds
    return min_x + margin <= x <= max_x - margin and min_z + margin <= z <= max_z - margin


expected_points = {
    "player_spawn": (0.0, 0.08, 7.50),
    "interaction_checkin": (0.0, 0.08, 0.10),
    "interaction_elevator": (7.20, 0.08, -5.60),
}
resolved_points: dict[str, bpy.types.Object] = {}
for label, expected in expected_points.items():
    obj = bpy.data.objects.get(label)
    if obj is None:
        continue
    resolved_points[label] = obj
    actual = game_position(obj)
    distance = math.sqrt(sum((actual[index] - expected[index]) ** 2 for index in range(3)))
    if distance > 0.16:
        errors.append(f"{label} moved from deterministic contract: actual={actual} expected={expected}")
    if abs(actual[1]) > 0.16:
        errors.append(f"{label} is not grounded: {actual[1]:.3f}")

navmesh = bpy.data.objects.get("navmesh")
camera_bounds = bpy.data.objects.get("camera_bounds")
if navmesh:
    nav_bounds = game_bounds(navmesh)
    for label, obj in resolved_points.items():
        x, _, z = game_position(obj)
        if not contains(nav_bounds, x, z, 0.05):
            errors.append(f"navmesh does not contain {label}: {(x, z)} in {nav_bounds}")
    for collision in collision_meshes:
        bounds = game_bounds(collision)
        for label, obj in resolved_points.items():
            x, _, z = game_position(obj)
            if contains(bounds, x, z, 0.03):
                errors.append(f"{label} overlaps {collision.name}")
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
    "tool": "STAGE_4F_HEARTLINE_LOBBY_CLEAN_REIMPORT",
    "source": str(source),
    "sha256": hashlib.sha256(source.read_bytes()).hexdigest(),
    "assetStatus": root.get("assetStatus") if root else None,
    "formalAssetReady": root.get("formalAssetReady") if root else None,
    "visualMeshes": len(visual_meshes),
    "sourceRenderableMeshes": root.get("sourceRenderableMeshes") if root else None,
    "collisionMeshes": len(collision_meshes),
    "triangles": triangles,
    "materials": len({material for obj in visual_meshes for material in obj.data.materials if material}),
    "textures": len(images),
    "boundingDiagonal": diagonal,
    "upDot": up_dot,
    "forwardDot": forward_dot,
    "lockedReferenceSha256": expected_reference_hash,
    "lockedReferenceEmbedded": False,
    "bytes": source.stat().st_size,
    "errors": errors,
}
print(json.dumps(report, indent=2))
if errors:
    raise SystemExit(1)
