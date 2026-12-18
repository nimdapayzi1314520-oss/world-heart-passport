"""Export the Stage 4D Harbor editable source as a review-only GLB candidate."""
from __future__ import annotations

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


output = Path(argument("--output")).resolve()
root = bpy.data.objects.get("DAY1_HARBOR_ROOT")
if root is None:
    raise RuntimeError("Source does not contain DAY1_HARBOR_ROOT")
if root.get("assetStatus") != "FORMAL_CANDIDATE":
    raise RuntimeError("Harbor source must remain FORMAL_CANDIDATE before acceptance")
if root.get("productionStage") != "STAGE_4D_HARBOR_FORMAL":
    raise RuntimeError("Harbor source has not entered the Stage 4D production contract")

hierarchy = {root, *root.children_recursive}
if any(token in obj.name.upper() for obj in hierarchy for token in ("DEV_PROXY", "PLACEHOLDER", "TOOLCHAIN_TEMPORARY")):
    raise RuntimeError("Proxy or temporary marker detected in the Harbor candidate hierarchy")
if any(not math.isfinite(value) for obj in hierarchy for value in (*obj.location, *obj.rotation_euler, *obj.scale)):
    raise RuntimeError("Non-finite transform detected")

required_semantics = (
    "walkable_ground",
    "collision_static",
    "player_spawn",
    "camera_bounds",
    "navmesh",
    "interaction_harbor_imprint",
    "interaction_manhattan",
)
missing = [name for name in required_semantics if bpy.data.objects.get(name) is None]
if missing:
    raise RuntimeError(f"Missing semantic nodes: {', '.join(missing)}")

source_visual_meshes = [obj for obj in hierarchy if obj.type == "MESH" and not obj.hide_render]
if len(source_visual_meshes) < 70:
    raise RuntimeError(f"Harbor source is structurally too sparse: {len(source_visual_meshes)} renderable meshes")
if any(not obj.data.materials or any(material is None for material in obj.data.materials) for obj in source_visual_meshes):
    raise RuntimeError("Every Harbor visual mesh must have an assigned final material")
images = {
    node.image
    for obj in source_visual_meshes
    for material in obj.data.materials
    if material and material.use_nodes and material.node_tree
    for node in material.node_tree.nodes
    if node.type == "TEX_IMAGE" and node.image
}
if len(images) < 10:
    raise RuntimeError(f"Harbor candidate texture set is too small: {len(images)}")
if any(max(image.size) > 2048 for image in images):
    raise RuntimeError("Harbor candidate contains a texture larger than 2K")

triangles = sum(sum(max(0, len(poly.vertices) - 2) for poly in obj.data.polygons) for obj in source_visual_meshes)


def bounds_center(obj: bpy.types.Object) -> Vector:
    corners = [obj.matrix_world @ Vector(corner) for corner in obj.bound_box]
    return sum(corners, Vector()) / max(1, len(corners))


def batch_cell(obj: bpy.types.Object) -> str:
    center = bounds_center(obj)
    game_x = center.x
    game_z = -center.y
    x_cell = "WEST" if game_x < -7.0 else "EAST" if game_x > 7.0 else "CORE"
    z_cell = "WATER" if game_z < -3.5 else "LAND" if game_z > 7.2 else "MID"
    return f"{x_cell}_{z_cell}"


protected_meshes = {
    "walkable_ground",
    "HARBOR_WATER_SURFACE",
    "HARBOR_LOCKED_SKYLINE_CYCLORAMA",
    "FERRY_SCULPTED_HULL",
    "FERRY_MAIN_DECK",
    "FERRY_CABIN",
    "FERRY_PILOTHOUSE",
    "HARBOR_IMPRINT_COLUMN",
    "HARBOR_IMPRINT_SCREEN",
    "MANHATTAN_GATE_ROUTE",
    "TERMINAL_CANOPY",
    "TERMINAL_SIGN_PANEL",
}
batch_groups: dict[tuple[str, str], list[bpy.types.Object]] = {}
for obj in source_visual_meshes:
    if obj.name in protected_meshes or obj.name.lower().startswith(("collision_", "navmesh", "camera_bounds")):
        continue
    material = obj.data.materials[0]
    batch_groups.setdefault((batch_cell(obj), material.name), []).append(obj)

for (cell, material_name), objects in sorted(batch_groups.items()):
    material = objects[0].data.materials[0]
    if len(objects) == 1:
        objects[0].name = f"STAGE4D_BATCH_{cell}_{material_name}"
        objects[0]["staticBatchCell"] = cell
        continue
    for obj in objects:
        world_matrix = obj.matrix_world.copy()
        obj.parent = None
        obj.matrix_world = world_matrix
        obj.hide_set(False)
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    active = objects[0]
    bpy.context.view_layer.objects.active = active
    bpy.ops.object.join()
    active.name = f"STAGE4D_BATCH_{cell}_{material_name}"
    active.data.materials.clear()
    active.data.materials.append(material)
    for polygon in active.data.polygons:
        polygon.material_index = 0
    world_matrix = active.matrix_world.copy()
    active.parent = root
    active.matrix_world = world_matrix
    active["assetStatus"] = "FORMAL_CANDIDATE"
    active["staticBatchCell"] = cell

hierarchy = {root, *root.children_recursive}
visual_meshes = [obj for obj in hierarchy if obj.type == "MESH" and not obj.hide_render]
if len(visual_meshes) > 120:
    raise RuntimeError(f"Stage 4D static batching target missed: {len(visual_meshes)} visual meshes > 120")
if len(visual_meshes) < 24:
    raise RuntimeError(f"Stage 4D batching collapsed spatial granularity too far: {len(visual_meshes)} visual meshes < 24")

root["sourceRenderableMeshes"] = len(source_visual_meshes)
root["batchedRenderableMeshes"] = len(visual_meshes)
root["visibleTriangles"] = triangles
root["desktopDrawCallProxy"] = len(visual_meshes)
root["candidateRole"] = "FORMAL_REVIEW_ONLY"

bpy.ops.object.select_all(action="DESELECT")
for obj in hierarchy:
    obj.hide_set(False)
    obj.select_set(True)
bpy.context.view_layer.objects.active = root
output.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=str(output),
    export_format="GLB",
    use_selection=True,
    export_yup=True,
    export_animations=False,
    export_extras=True,
    export_cameras=False,
    export_lights=False,
)
if not output.is_file() or output.stat().st_size == 0:
    raise RuntimeError("GLB export did not produce a Harbor candidate file")

print(json.dumps({
    "tool": "STAGE_4D_HARBOR_CANDIDATE_EXPORT",
    "output": str(output),
    "assetStatus": "FORMAL_CANDIDATE",
    "sourceRenderableMeshes": len(source_visual_meshes),
    "batchedRenderableMeshes": len(visual_meshes),
    "triangles": triangles,
    "materials": len({material for obj in visual_meshes for material in obj.data.materials if material}),
    "textures": len(images),
    "bytes": output.stat().st_size,
}, indent=2))
