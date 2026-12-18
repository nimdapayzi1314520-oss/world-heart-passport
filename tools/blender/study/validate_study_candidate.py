"""Clean re-import validator for the Stage 4E Butler Study GLB candidate."""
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
brand_manifest_path = project_root / "CANONICAL_BRAND_ASSETS.json"
canonical_emblem_path = project_root / "assets/brand/world-heart-passport-emblem.svg"
errors: list[str] = []
if not source.is_file() or source.stat().st_size == 0:
    raise RuntimeError(f"Candidate does not exist: {source}")
brand_manifest = json.loads(brand_manifest_path.read_text(encoding="utf-8"))
canonical_emblem_hash = hashlib.sha256(canonical_emblem_path.read_bytes()).hexdigest()

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source))
objects = list(bpy.context.scene.objects)
names = {obj.name for obj in objects}
required_semantics = {
    "DAY1_STUDY_ROOT",
    "walkable_ground",
    "collision_static",
    "player_spawn",
    "camera_bounds",
    "navmesh",
    "interaction_passport",
    "interaction_globe",
}
missing = sorted(required_semantics - names)
if missing:
    errors.append(f"missing semantic nodes: {', '.join(missing)}")
if any(token in name.upper() for name in names for token in ("DEV_PROXY", "PLACEHOLDER", "TOOLCHAIN_TEMPORARY")):
    errors.append("proxy or temporary marker found in candidate")

required_identity_nodes = {
    "STUDY_LOCKED_DUSK_EXTERIOR",
    "STUDY_CANONICAL_PASSPORT_EMBLEM",
    "STUDY_CANONICAL_PASSPORT_TITLE_ZH",
    "STUDY_CANONICAL_PASSPORT_TITLE_EN",
    "STUDY_CANONICAL_GLOBE",
    "STUDY_CANONICAL_GLOBE_MERIDIAN",
    "STUDY_CANONICAL_GLOBE_EQUATOR",
    "STUDY_CANONICAL_GLOBE_AXIS",
}
missing_identity = sorted(required_identity_nodes - names)
if missing_identity:
    errors.append(f"missing canonical identity nodes: {', '.join(missing_identity)}")
if sum(name == "STUDY_CANONICAL_GLOBE" for name in names) != 1:
    errors.append("candidate must contain exactly one canonical Earth sphere")
if sum(name == "STUDY_CANONICAL_PASSPORT_EMBLEM" for name in names) != 1:
    errors.append("candidate must contain exactly one canonical passport emblem")

helper_prefixes = ("collision", "navmesh", "camera_bounds", "player_spawn", "interaction_")
visual_meshes = [
    obj for obj in objects
    if obj.type == "MESH" and len(obj.data.vertices) and not obj.name.lower().startswith(helper_prefixes)
]
collision_meshes = [obj for obj in objects if obj.type == "MESH" and obj.name.lower().startswith("collision_")]
if len(visual_meshes) < 30:
    errors.append(f"candidate is too sparse after batching: {len(visual_meshes)} visual meshes")
if len(visual_meshes) > 150:
    errors.append(f"Study visible mesh budget exceeded: {len(visual_meshes)} > 150")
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
if len(images) < 15:
    errors.append(f"formal material texture set too small: {len(images)}")

triangles = sum(sum(max(0, len(poly.vertices) - 2) for poly in obj.data.polygons) for obj in visual_meshes)
if triangles < 30000:
    errors.append(f"Study candidate detail floor not met: {triangles} triangles")
if triangles > 90000:
    errors.append(f"Study candidate exceeds desktop slice ceiling: {triangles} triangles")

corners = [obj.matrix_world @ Vector(corner) for obj in visual_meshes for corner in obj.bound_box]
diagonal = 0.0
if corners:
    minimum = Vector((min(p.x for p in corners), min(p.y for p in corners), min(p.z for p in corners)))
    maximum = Vector((max(p.x for p in corners), max(p.y for p in corners), max(p.z for p in corners)))
    diagonal = (maximum - minimum).length
    if not 8.0 <= diagonal <= 80.0:
        errors.append(f"bounding diagonal outside 8-80m: {diagonal:.3f}")

root = bpy.data.objects.get("DAY1_STUDY_ROOT")
up_dot = None
forward_dot = None
if root is not None:
    if root.get("assetStatus") != "FORMAL_CANDIDATE":
        errors.append(f"unexpected asset status: {root.get('assetStatus')}")
    if root.get("productionStage") != "STAGE_4E_BUTLER_STUDY_FORMAL":
        errors.append(f"unexpected production stage: {root.get('productionStage')}")
    if root.get("formalAssetReady") not in (False, 0):
        errors.append("candidate claimed formalAssetReady before acceptance")
    if root.get("candidateRole") != "FORMAL_REVIEW_ONLY":
        errors.append(f"unexpected candidate role: {root.get('candidateRole')}")
    if root.get("batchedRenderableMeshes") != len(visual_meshes):
        errors.append(f"batch metadata mismatch: root={root.get('batchedRenderableMeshes')} imported={len(visual_meshes)}")
    if root.get("uniquePassportCount") != 1 or root.get("uniqueGlobeCount") != 1:
        errors.append("canonical passport/globe uniqueness metadata drifted")
    if root.get("canonicalBrandId") != brand_manifest.get("canonicalId"):
        errors.append("canonical brand id does not match brand manifest")
    if root.get("canonicalEmblemSha256") != canonical_emblem_hash or brand_manifest.get("hash") != canonical_emblem_hash:
        errors.append("canonical emblem hash does not match the SVG master")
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
    "player_spawn": (0.0, 0.08, 4.70),
    "interaction_passport": (0.20, 0.08, -0.32),
    "interaction_globe": (3.25, 0.08, 0.15),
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
    if not (
        camera_safe[0] <= nav_bounds[0]
        and camera_safe[1] >= nav_bounds[1]
        and camera_safe[2] <= nav_bounds[2]
        and camera_safe[3] >= nav_bounds[3]
    ):
        errors.append(f"camera bounds do not contain navmesh: camera={camera_safe} navmesh={nav_bounds}")

report = {
    "tool": "STAGE_4E_BUTLER_STUDY_CLEAN_REIMPORT",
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
    "canonicalEmblemSha256": canonical_emblem_hash,
    "bytes": source.stat().st_size,
    "errors": errors,
}
print(json.dumps(report, indent=2))
if errors:
    raise SystemExit(1)
