"""M3.5 production gate: parse delivered GLBs in Blender and enforce the manifest contract."""
import json
import math
import os
import sys
import bpy
from mathutils import Vector


def argument(name):
    arguments = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if name not in arguments:
        raise RuntimeError(f"Missing required argument: {name}")
    return arguments[arguments.index(name) + 1]


def normalized(value):
    return value.strip().lower()


def helper(name):
    return normalized(name).startswith(("collision", "navmesh", "trigger", "anchor", "spawn", "camera", "walkable"))


def finite(values):
    return all(math.isfinite(value) for value in values)


def semantic_name(semantic_nodes, semantic_id, names):
    aliases = [normalized(alias) for alias in semantic_nodes[semantic_id]]
    return next((name for name in names if normalized(name) in aliases), None)


def semantic_contract(contract):
    nodes = dict(contract["semanticNodes"])
    for anchor_id, anchor in contract.get("interactionAnchors", {}).items():
        nodes[f"interaction:{anchor_id}"] = anchor["aliases"]
    return nodes


def is_descendant_of(obj, parent):
    current = obj.parent
    while current is not None:
        if current == parent:
            return True
        current = current.parent
    return False


def find_project_root(manifest_path):
    current = os.path.dirname(manifest_path)
    while current != os.path.dirname(current):
        if os.path.isfile(os.path.join(current, "package.json")):
            return current
        current = os.path.dirname(current)
    raise RuntimeError(f"Unable to resolve project root from {manifest_path}")


def validate_asset(contract, project_root):
    path = os.path.join(project_root, contract["path"])
    result = {"id": contract["id"], "path": contract["path"], "errors": []}
    if not os.path.isfile(path) or os.path.getsize(path) == 0:
        result["errors"].append("source file is missing or empty")
        return result

    bpy.ops.wm.read_factory_settings(use_empty=True)
    try:
        bpy.ops.import_scene.gltf(filepath=path)
    except Exception as error:
        result["errors"].append(f"GLB parser import failed: {error}")
        return result

    all_objects = list(bpy.context.scene.objects)
    all_names = [obj.name for obj in all_objects]
    semantic_nodes = semantic_contract(contract)
    root_name = semantic_name(semantic_nodes, "root", all_names)
    root = next((obj for obj in all_objects if obj.name == root_name), None)
    # glTF import can create animation-library helpers outside the delivered
    # semantic hierarchy. They are not renderable game content and must not be
    # mistaken for missing-material meshes (the role-specific validators use
    # the same semantic-root scope).
    objects = [root, *root.children_recursive] if root is not None else all_objects
    names = [obj.name for obj in objects]
    missing = [semantic_id for semantic_id in semantic_nodes if not semantic_name(semantic_nodes, semantic_id, names)]
    if missing:
        result["errors"].append(f"missing semantic nodes: {', '.join(missing)}")

    visual_meshes = [obj for obj in objects if obj.type == "MESH" and len(obj.data.vertices) > 0 and not helper(obj.name)]
    if not visual_meshes:
        result["errors"].append("no renderable mesh")
    minimum_mesh_count = contract.get("minimumMeshCount", 1)
    if len(visual_meshes) < minimum_mesh_count:
        result["errors"].append(f"renderable mesh count {len(visual_meshes)} below {minimum_mesh_count}")
    if contract.get("minimumCollisionMeshes"):
        collision_root_name = semantic_name(semantic_nodes, "collisionRoot", names)
        collision_root = next((obj for obj in objects if obj.name == collision_root_name), None)
        collision_meshes = [
            obj for obj in objects
            if obj.type == "MESH" and len(obj.data.vertices) > 0
            and (normalized(obj.name).startswith("collision_") or (collision_root is not None and (obj == collision_root or is_descendant_of(obj, collision_root))))
        ]
        result["collisionMeshCount"] = len(collision_meshes)
        if len(collision_meshes) < contract["minimumCollisionMeshes"]:
            result["errors"].append(f"collision mesh count {len(collision_meshes)} below {contract['minimumCollisionMeshes']}")
    material_errors = []
    texture_errors = []
    corners = []
    for obj in visual_meshes:
        if not obj.data.materials or any(material is None for material in obj.data.materials):
            material_errors.append(obj.name)
        for material in obj.data.materials:
            if material is None:
                continue
            textures = [node.image for node in material.node_tree.nodes if node.type == "TEX_IMAGE"] if material.use_nodes and material.node_tree else []
            if not textures or any(image is None for image in textures):
                texture_errors.append(obj.name)
        corners.extend(obj.matrix_world @ Vector(corner) for corner in obj.bound_box)
    if material_errors:
        result["errors"].append(f"missing materials: {', '.join(material_errors)}")
    if contract.get("requireTextures") and texture_errors:
        result["errors"].append(f"missing/unresolved textures: {', '.join(sorted(set(texture_errors)))}")

    if corners:
        min_corner = Vector((min(point.x for point in corners), min(point.y for point in corners), min(point.z for point in corners)))
        max_corner = Vector((max(point.x for point in corners), max(point.y for point in corners), max(point.z for point in corners)))
        diagonal = (max_corner - min_corner).length
        result["boundingDiagonal"] = diagonal
        bounds = contract["boundingDiagonalRange"]
        if diagonal < bounds["min"] or diagonal > bounds["max"]:
            result["errors"].append(f"bounds diagonal {diagonal:.3f} outside {bounds['min']}–{bounds['max']}m")

    if root:
        scale = root.scale
        minimum = contract["rootScaleRange"]["min"]
        maximum = contract["rootScaleRange"]["max"]
        if not finite([*root.location, *scale, *root.rotation_euler]):
            result["errors"].append("root transform is non-finite")
        if any(value < minimum or value > maximum for value in scale):
            result["errors"].append(f"root scale {tuple(scale)} outside {minimum}–{maximum}")
        matrix = root.matrix_world.to_3x3()
        # Blender converts glTF Y-up coordinates on import: glTF +Y becomes
        # Blender +Z, while the required glTF -Z forward becomes Blender +Y.
        # Testing Blender's local Y/Z directly reports a false failure for
        # every otherwise-correct asset.
        up_dot = (matrix @ Vector((0, 0, 1))).normalized().dot(Vector((0, 0, 1)))
        forward_dot = (matrix @ Vector((0, -1, 0))).normalized().dot(Vector((0, 1, 0)))
        if up_dot < 0.98:
            result["errors"].append("root up axis is not +Y")
        if forward_dot < 0.98:
            result["errors"].append("root forward axis is not -Z")
        result["upDot"] = up_dot
        result["forwardDot"] = forward_dot

    if contract["type"] == "character":
        armatures = [obj for obj in objects if obj.type == "ARMATURE"]
        skinned = [obj for obj in visual_meshes if any(modifier.type == "ARMATURE" for modifier in obj.modifiers)]
        if not armatures or not skinned:
            result["errors"].append("missing armature or skinned mesh")
        available_clips = {normalized(action.name) for action in bpy.data.actions}
        missing_clips = [clip for clip in contract.get("requiredAnimations", []) if normalized(clip) not in available_clips]
        if missing_clips:
            result["errors"].append(f"missing animations: {', '.join(missing_clips)}")
        result["animationNames"] = sorted(action.name for action in bpy.data.actions)

    return result


manifest_path = os.path.abspath(argument("--manifest"))
with open(manifest_path, "r", encoding="utf-8") as handle:
    manifest = json.load(handle)
project_root = find_project_root(manifest_path)
contracts = manifest.get("required")
if contracts is None:
    contracts = {**manifest.get("requiredScenes", {}), **manifest.get("requiredCharacters", {})}
tool_name = "M3.5_FORMAL_ASSET_PRODUCTION_GATE" if manifest.get("version") == "M3.5" else "DAY1_RELEASE_FORMAL_ASSET_PRODUCTION_GATE"
results = [validate_asset(contract, project_root) for contract in contracts.values()]
print(json.dumps({"tool": tool_name, "results": results}, ensure_ascii=False, indent=2))
if any(result["errors"] for result in results):
    raise SystemExit(1)
