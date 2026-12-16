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
    errors.append(f"missing Heartline identity …7294 tokens truncated…        jaw = max(0.0, 1.0 - abs(vertical - 0.155) / 0.042) * front
        cheek = max(0.0, 1.0 - abs(vertical - 0.105) / 0.036) * front
        chin = max(0.0, 1.0 - abs(vertical - 0.185) / 0.022) * front
        nose = max(0.0, 1.0 - abs(vertical - 0.092) / 0.038) * front * max(0.0, 1.0 - abs(point.x) / (height * 0.038))
        target = face_b.data[index].co
        target.x = point.x * (1.0 + jaw * (0.075 if female else 0.11) - cheek * (0.035 if female else 0.015))
        target.y = point.y + cheek * height * (0.008 if female else 0.012) + nose * height * (0.014 if female else 0.019)
        target.z = point.z - chin * height * (0.010 if female else 0.006)
    face_b.value = 0.0


def decimate_mesh_to_triangle_budget(obj: bpy.types.Object, maximum: int) -> None:
    """Reduce authored garment topology while preserving silhouette, UVs and weights."""
    triangles = sum(max(0, len(polygon.vertices) - 2) for polygon in obj.data.polygons)
    if triangles <= maximum:
        return
    if obj.data.shape_keys:
        raise RuntimeError(f"Cannot decimate shape-key mesh {obj.name}")
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    modifier = obj.modifiers.new("R3_LOD0_GARMENT_DECIMATE", "DECIMATE")
    modifier.ratio = maximum / triangles
    modifier.use_collapse_triangulate = True
    # Keep topology reduction before skin deformation so vertex groups remain
    # useful to the final animation rig.
    while obj.modifiers.find(modifier.name) > 0:
        bpy.ops.object.modifier_move_up(modifier=modifier.name)
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    reduced = sum(max(0, len(polygon.vertices) - 2) for polygon in obj.data.polygons)
    if reduced > maximum * 1.02:
        raise RuntimeError(f"Garment decimation missed budget: {obj.name} {reduced} > {maximum}")


def fit_davis_shoes_under_trousers(obj: bpy.types.Object) -> None:
    """Keep the boot upper inside the fitted trouser cuff in every accepted pose."""
    minimum_z = min(vertex.co.z for vertex in obj.data.vertices)
    for vertex in obj.data.vertices:
        vertex.co.z = minimum_z + (vertex.co.z - minimum_z) * 0.65
    obj.data.update()


def bind_rigid_mesh_to_bone(obj: bpy.types.Object, rig: bpy.types.Object, bone_name: str) -> None:
    world_matrix = obj.matrix_world.copy()
    obj.parent = rig
    obj.parent_type = "BONE"
    obj.parent_bone = bone_name
    obj.matrix_world = world_matrix


def make_davis_camera_kit(
    rig: bpy.types.Object,
    body_material: bpy.types.Material,
    detail_material: bpy.types.Material,
    glass_material: bpy.types.Material,
    strap_material: bpy.types.Material,
) -> list[bpy.types.Object]:
    """Author a compact unbranded camera and fitted neck strap for Davis."""
    parts: list[bpy.types.Object] = []

    def box(name: str, location: tuple[float, float, float], dimensions: tuple[float, float, float], material: bpy.types.Material, bevel: float) -> bpy.types.Object:
        bpy.ops.mesh.primitive_cube_add(location=location)
        obj = bpy.context.object
        obj.name = name
        obj.dimensions = dimensions
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        modifier = obj.modifiers.new("FORMAL_CAMERA_EDGE", "BEVEL")
        modifier.width = bevel
        modifier.segments = 2
        bpy.ops.object.modifier_apply(modifier=modifier.name)
        set_single_material(obj, material)
        bind_rigid_mesh_to_bone(obj, rig, "spine_02")
        parts.append(obj)
        return obj

    def cylinder(name: str, location: tuple[float, float, float], radius: float, depth: float, material: bpy.types.Material) -> bpy.types.Object:
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=radius, depth=depth, location=location, rotation=(math.pi / 2, 0.0, 0.0))
        obj = bpy.context.object
        obj.name = name
        for polygon in obj.data.polygons:
            polygon.use_smooth = True
        set_single_material(obj, material)
        bind_rigid_mesh_to_bone(obj, rig, "spine_02")
        parts.append(obj)
        return obj

    box("DAVIS_CAMERA_BODY", (0.0, 0.235, 1.06), (0.25, 0.10, 0.145), body_material, 0.014)
    box("DAVIS_CAMERA_GRIP", (-0.105, 0.255, 1.055), (0.065, 0.07, 0.125), detail_material, 0.010)
    box("DAVIS_CAMERA_VIEWFINDER", (0.025, 0.235, 1.145), (0.075, 0.065, 0.045), detail_material, 0.008)
    box("DAVIS_CAMERA_TOP_DIAL", (-0.065, 0.238, 1.145), (0.045, 0.050, 0.025), detail_material, 0.006)
    cylinder("DAVIS_CAMERA_LENS_BARREL", (0.0, 0.325, 1.06), 0.067, 0.095, detail_material)
    cylinder("DAVIS_CAMERA_LENS_RING", (0.0, 0.377, 1.06), 0.058, 0.020, body_material)
    cylinder("DAVIS_CAMERA_LENS_GLASS", (0.0, 0.389, 1.06), 0.050, 0.008, glass_material)

    centers = [Vector(point) for point in [
        (0.17, 0.08, 1.50), (0.15, 0.17, 1.39), (0.11, 0.22, 1.24),
        (0.08, 0.235, 1.13), (-0.08, 0.235, 1.13), (-0.11, 0.22, 1.24),
        (-0.15, 0.17, 1.39), (-0.17, 0.08, 1.50), (-0.14, -0.07, 1.52),
        (0.14, -0.07, 1.52),
    ]]
    half_width = 0.008
    half_thickness = 0.002
    vertices: list[Vector] = []
    for index, center in enumerate(centers):
        previous = centers[(index - 1) % len(centers)]
        following = centers[(index + 1) % len(centers)]
        tangent = (following - previous).normalized()
        outward = Vector((center.x, center.y, 0.0))
        if outward.length < 1e-6:
            outward = Vector((0.0, -1.0, 0.0))
        outward.normalize()
        across = outward.cross(tangent)
        if across.length < 1e-6:
            across = Vector((1.0, 0.0, 0.0))
        across.normalize()
        vertices.extend([
            center - across * half_width - outward * half_thickness,
            center + across * half_width - outward * half_thickness,
            center + across * half_width + outward * half_thickness,
            center - across * half_width + outward * half_thickness,
        ])
    faces = []
    for index in range(len(centers)):
        following = (index + 1) % len(centers)
        for side in range(4):
            next_side = (side + 1) % 4
            faces.append((index * 4 + side, following * 4 + side, following * 4 + next_side, index * 4 + next_side))
    mesh = bpy.data.meshes.new("DAVIS_CAMERA_NECK_STRAP_MESH")
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    strap = bpy.data.objects.new("DAVIS_CAMERA_NECK_STRAP", mesh)
    bpy.context.collection.objects.link(strap)
    set_single_material(strap, strap_material)
    bind_rigid_mesh_to_bone(strap, rig, "spine_02")
    parts.append(strap)
    return parts


def add_asset(relative: str, body: bpy.types.Object, asset_type: str, material_type: str = "GAMEENGINE") -> bpy.types.Object:
    path = assets / relative
    if not path.is_file():
        raise RuntimeError(f"Required CC0 component missing: {path}")
    return HumanService.add_mhclo_asset(
        str(path), body, asset_type=asset_type, subdiv_levels=0, material_type=material_type,
        set_up_rigging=True, interpolate_weights=True, import_subrig=True, import_weights=True,
    )


def world_bounds(objects: list[bpy.types.Object]) -> tuple[Vector, Vector]:
    bpy.context.view_layer.update()
    points = [obj.matrix_world @ Vector(corner) for obj in objects for corner in obj.bound_box]
    return (
        Vector((min(p.x for p in points), min(p.y for p in points), min(p.z for p in points))),
        Vector((max(p.x for p in points), max(p.y for p in points), max(p.z for p in points))),
    )


def prune_vertex_groups(obj: bpy.types.Object, bone_names: set[str]) -> None:
    modifier_groups = {getattr(mod, "vertex_group", "") for mod in obj.modifiers}
    keep = bone_names | {name for name in modifier_groups if name}
    for group in list(obj.vertex_groups):
        if group.name not in keep:
            obj.vertex_groups.remove(group)


def bake_body_masks(obj: bpy.types.Object) -> None:
    """Permanently remove MakeHuman helper and clothing-hidden vertices before glTF export."""
    body_group = obj.vertex_groups.get("body")
    deletion_groups = [group for group in obj.vertex_groups if group.name.startswith("Delete.")]
    if body_group is None:
        raise RuntimeError("MakeHuman body mask group is missing")

    remove_indices = []
    for vertex in obj.data.vertices:
        weights = {membership.group: membership.weight for membership in vertex.groups}
        is_body = weights.get(body_group.index, 0.0) > 0.5
        is_hidden_by_clothing = any(weights.get(group.index, 0.0) > 0.5 for group in deletion_groups)
        if not is_body or is_hidden_by_clothing:
            remove_indices.append(vertex.index)

    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.verts[index] for index in remove_indices], context="VERTS")
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    for modifier in list(obj.modifiers):
        if modifier.type == "MASK":
            obj.modifiers.remove(modifier)


def retarget_actions(source_rig: bpy.types.Object, target_rig: bpy.types.Object) -> dict[str, dict]:
    requested = {
        "Idle": "Idle_Loop",
        "Walk": "Walk_Loop",
        "Run": "Jog_Fwd_Loop",
        "Interact": "Interact",
        "Dialogue": "Idle_Talking_Loop",
    }
    original_actions = {action.name: action for action in bpy.data.actions}
    missing = [name for name in requested.values() if name not in original_actions]
    if missing:
        raise RuntimeError(f"Quaternius Standard package lacks selected clips: {missing}")
    for action in original_actions.values():
        action.name = f"UAL_SOURCE__{action.name}"

    source_by_lower = {bone.name.lower(): bone.name for bone in source_rig.pose.bones}
    target_by_lower = {bone.name.lower(): bone.name for bone in target_rig.pose.bones}
    common = sorted(set(source_by_lower) & set(target_by_lower))
    if len(common) < 45:
        raise RuntimeError(f"Rig mapping is unexpectedly incomplete: {len(common)} common bones")

    source_rig.animation_data_create()
    target_rig.animation_data_create()
    scene = bpy.context.scene
    scene.render.fps = 30
    reports = {}

    for final_name, source_name in requested.items():
        source_action = original_actions[source_name]
        source_rig.animation_data.action = source_action
        action = bpy.data.actions.new(final_name)
        action.use_fake_user = True
        target_rig.animation_data.action = action
        start, end = [int(round(value)) for value in source_action.frame_range]
        start = max(0, start)
        if end <= start:
            raise RuntimeError(f"Invalid source action range for {source_name}: {source_action.frame_range[:]} ")

        for frame in range(start, end + 1):
            scene.frame_set(frame)
            for pose_bone in target_rig.pose.bones:
                pose_bone.matrix_basis = Matrix.Identity(4)
                pose_bone.rotation_mode = "QUATERNION"
            bpy.context.view_layer.update()

            # Transfer each parent-local pose delta relative to the source rest pose,
            # then apply it after the target rest transform. This avoids compounding
            # parent motion and preserves target bone lengths/proportions.
            ordered = sorted(
                common,
                key=lambda lowered: len(source_rig.data.bones[source_by_lower[lowered]].parent_recursive),
            )
            for lowered in ordered:
                source_pose = source_rig.pose.bones[source_by_lower[lowered]]
                target_pose = target_rig.pose.bones[target_by_lower[lowered]]
                source_rest = source_pose.bone.matrix_local
                target_rest = target_pose.bone.matrix_local
                source_parent = source_pose.parent
                target_parent = target_pose.parent
                source_rest_local = source_parent.bone.matrix_local.inverted() @ source_rest if source_parent else source_rest
                source_pose_local = source_parent.matrix.inverted() @ source_pose.matrix if source_parent else source_pose.matrix
                source_delta = source_rest_local.inverted() @ source_pose_local
                delta_rotation = source_delta.to_quaternion().to_matrix().to_4x4()
                target_rest_local = target_parent.bone.matrix_local.inverted() @ target_rest if target_parent else target_rest
                target_local_pose = target_rest_local @ delta_rotation
                target_pose.matrix = target_parent.matrix @ target_local_pose if target_parent else target_local_pose
                target_pose.keyframe_insert("rotation_quaternion", frame=frame, group=target_pose.name)
                if lowered in {"root", "pelvis"}:
                    target_pose.location = (0.0, 0.0, 0.0)
                    target_pose.keyframe_insert("location", frame=frame, group=target_pose.name)

        # Navigation owns horizontal displacement. Force an in-place root throughout every clip.
        root_pose = target_rig.pose.bones.get("Root") or target_rig.pose.bones.get("root")
        if root_pose:
            for frame in range(start, end + 1):
                root_pose.location = (0.0, 0.0, 0.0)
                root_pose.keyframe_insert("location", frame=frame, group=root_pose.name)
        action["sourcePackage"] = "Quaternius Universal Animation Library[Standard]"
        action["sourceClip"] = source_name
        action["loop"] = final_name != "Interact"
        reports[final_name] = {"source": source_name, "frames": [start, end], "loop": final_name != "Interact"}

    target_rig.animation_data.action = bpy.data.actions["Idle"]
    # Remove all source library actions and any accidental extras.
    for action in list(bpy.data.actions):
        if action.name not in requested:
            bpy.data.actions.remove(action)
    scene.frame_set(0)
    return reports


def adopt_animation_rig(
    source_rig: bpy.types.Object,
    target_rig: bpy.types.Object,
    meshes: list[bpy.types.Object],
    requested: dict[str, str],
    final_rig_name: str,
) -> tuple[bpy.types.Object, dict[str, dict]]:
    """Align the MPFB Game Engine rig rest axes to the compatible animation rig.

    The final armature remains the MPFB-generated Game Engine rig. Only its
    compatible rest transforms/casing are aligned so native Quaternius actions
    can be used without unstable per-frame matrix copying.
    """
    actions = {action.name: action for action in bpy.data.actions}
    missing = [name for name in requested.values() if name not in actions]
    if missing:
        raise RuntimeError(f"Quaternius Standard package lacks selected clips: {missing}")

    source_names = {bone.name.lower(): bone.name for bone in source_rig.data.bones}
    target_names = {bone.name.lower(): bone.name for bone in target_rig.data.bones}
    if set(target_names) - set(source_names):
        raise RuntimeError(f"Animation rig lacks target deformation bones: {sorted(set(target_names) - set(source_names))}")

    arm_prefixes = ("clavicle_", "upperarm_", "lowerarm_", "hand_", "thumb_", "index_", "middle_", "ring_", "pinky_")

    for mesh in meshes:
        target_to_world = target_rig.matrix_world
        mesh_to_target = target_to_world.inverted() @ mesh.matrix_world
        original_coordinates = [mesh_to_target @ vertex.co for vertex in mesh.data.vertices]
        transformed_coordinates = []
        for vertex, coordinate in zip(mesh.data.vertices, original_coordinates):
            blended = Vector((0.0, 0.0, 0.0))
            total_weight = 0.0
            for membership in vertex.groups:
                group = mesh.vertex_groups[membership.group]
                lowered = group.name.lower()
                source_name = source_names.get(lowered)
                target_name = target_names.get(lowered)
                if source_name is None or target_name is None or membership.weight <= 0.0:
                    continue
                if lowered.startswith(arm_prefixes):
                    source_bone = source_rig.data.bones[source_name]
                    target_bone = target_rig.data.bones[target_name]
                    source_vector = source_bone.tail_local - source_bone.head_local
                    target_vector = target_bone.tail_local - target_bone.head_local
                    if source_vector.length > 1e-6 and target_vector.length > 1e-6:
                        rotation = target_vector.normalized().rotation_difference(source_vector.normalized())
                        offset = rotation @ (coordinate - target_bone.head_local)
                        source_direction = source_vector.normalized()
                        parallel_length = offset.dot(source_direction)
                        parallel = source_direction * parallel_length * (source_vector.length / target_vector.length)
                        perpendicular = offset - source_direction * parallel_length
                        mapped = source_bone.head_local + parallel + perpendicular
                    else:
                        mapped = coordinate + (source_bone.head_local - target_bone.head_local)
                else:
                    mapped = coordinate
                blended += mapped * membership.weight
                total_weight += membership.weight
            transformed_coordinates.append(blended / total_weight if total_weight > 1e-8 else coordinate)

        for vertex, coordinate in zip(mesh.data.vertices, transformed_coordinates):
            vertex.co = coordinate
        mesh.data.update()
        for modifier in mesh.modifiers:
            if modifier.type == "ARMATURE":
                modifier.object = target_rig
        if mesh.vertex_groups and not any(modifier.type == "ARMATURE" for modifier in mesh.modifiers):
            modifier = mesh.modifiers.new("Armature", "ARMATURE")
            modifier.object = target_rig

    # Copy the compatible source bind axes into the MPFB-created armature while
    # preserving its own 53-bone hierarchy and identity as the final game rig.
    if bpy.context.object and bpy.context.object.mode != "OBJECT":
        bpy.ops.object.mode_set(mode="OBJECT")
    bpy.ops.object.select_all(action="DESELECT")
    target_rig.select_set(True)
    bpy.context.view_layer.objects.active = target_rig
    bpy.ops.object.mode_set(mode="EDIT")
    for edit_bone in target_rig.data.edit_bones:
        edit_bone.use_connect = False
    for lowered, target_name in target_names.items():
        source_bone = source_rig.data.bones[source_names[lowered]]
        edit_bone = target_rig.data.edit_bones[target_name]
        edit_bone.matrix = source_bone.matrix_local
        edit_bone.length = source_bone.length
    bpy.ops.object.mode_set(mode="OBJECT")
    for lowered, target_name in target_names.items():
        target_rig.data.bones[target_name].name = source_names[lowered]

    target_rig.name = target_rig.data.name = final_rig_name
    target_rig.animation_data_create()
    source_rig.animation_data_create()
    for action in actions.values():
        action.name = f"UAL_SOURCE__{action.name}"

    reports = {}
    selected_actions = set()
    for final_name, source_name in requested.items():
        source_action = actions[source_name]
        source_rig.animation_data.action = source_action
        action = bpy.data.actions.new(final_name)
        action.use_fake_user = True
        target_rig.animation_data.action = action
        start, end = [int(round(value)) for value in source_action.frame_range]
        for frame in range(start, end + 1):
            bpy.context.scene.frame_set(frame)
            for target_pose in target_rig.pose.bones:
                source_pose = source_rig.pose.bones.get(source_names[target_pose.name.lower()])
                if source_pose is None:
                    continue
                location, rotation, scale = source_pose.matrix_basis.decompose()
                lowered = target_pose.name.lower()
                if final_name in {"Idle", "Dialogue", "Interact"}:
                    if lowered.startswith(("thigh_", "calf_", "foot_", "ball_")):
                        rotation = Quaternion().slerp(rotation, 0.06)
                    elif lowered == "pelvis":
                        rotation = Quaternion().slerp(rotation, 0.08 if final_name == "Idle" else 0.24)
                        # Davis is a stationary dialogue actor.  The source
                        # library carries a small pelvis translation that is
                        # appropriate for its original proportions but makes
                        # the retargeted actor read roughly ten centimetres
                        # shorter in the shipped idle pose.  Keep his pelvis
                        # at the authored bind position; locomotion/root motion
                        # is neither required nor allowed by the Davis slot.
                        location = Vector((0.0, 0.0, 0.0)) if is_davis else location * (0.06 if final_name == "Idle" else 0.20)
                    elif lowered.startswith(("spine_", "neck_", "head")):
                        # The source library's stylized idle leans markedly
                        # forward. Keep its subtle breathing motion while the
                        # travel avatar reads as a calm, upright adult.
                        rotation = Quaternion().slerp(rotation, 0.12 if final_name == "Idle" else 0.42)
                    if final_name == "Idle" and lowered.startswith(("thumb_", "index_", "middle_", "ring_", "pinky_")):
                        rotation = Quaternion().slerp(rotation, 0.20)
                target_pose.rotation_mode = "QUATERNION"
                target_pose.location = (0.0, 0.0, 0.0) if lowered == "root" else location
                target_pose.rotation_quaternion = rotation
                target_pose.scale = scale
                target_pose.keyframe_insert("location", frame=frame, group=target_pose.name)
                target_pose.keyframe_insert("rotation_quaternion", frame=frame, group=target_pose.name)
                target_pose.keyframe_insert("scale", frame=frame, group=target_pose.name)
        action["sourcePackage"] = "Quaternius Universal Animation Library[Standard]"
        action["sourceClip"] = source_name
        action["loop"] = final_name != "Interact"
        selected_actions.add(action)
        reports[final_name] = {"source": source_name, "frames": [start, end], "loop": final_name != "Interact"}

    for action in list(bpy.data.actions):
        if action not in selected_actions:
            bpy.data.actions.remove(action)
    idle_action = bpy.data.actions["Idle"]
    target_rig.animation_data.action = idle_action
    if idle_action.slots:
        target_rig.animation_data.action_slot = idle_action.slots[0]
    bpy.context.scene.render.fps = 30
    bpy.context.scene.frame_set(0)
    return target_rig, reports


clear_scene()

# Art-directed adult phenotypes; both roles deliberately depart from raw MPFB defaults.
macro = TargetService.get_default_macro_info_dict()
if is_davis:
    macro.update({"gender": 0.97, "age": 0.58, "muscle": 0.63, "weight": 0.49, "height": 0.78, "proportions": 0.63})
    macro["race"] = {"asian": 0.16, "caucasian": 0.74, "african": 0.10}
    face_targets = [
        {"target": "head-oval", "value": 0.20},
        {"target": "head-scale-depth-incr", "value": 0.07},
        {"target": "chin-width-incr", "value": 0.10},
        {"target": "chin-height-incr", "value": 0.06},
        {"target": "chin-prominent-incr", "value": 0.13},
        {"target": "l-cheek-bones-incr", "value": 0.15},
        {"target": "r-cheek-bones-incr", "value": 0.15},
        {"target": "nose-scale-depth-incr", "value": 0.07},
        {"target": "nose-scale-horiz-decr", "value": 0.04},
        {"target": "l-eye-scale-decr", "value": 0.04},
        {"target": "r-eye-scale-decr", "value": 0.04},
        {"target": "mouth-scale-horiz-incr", "value": 0.07},
    ]
    skin_material_source = "skins/young_caucasian_male2/young_caucasian_male2.mhmat"
    skin_texture_source = "skins/young_caucasian_male2/young_lightskinned_male_diffuse2.png"
    eyebrow_asset = "eyebrows/eyebrow002/eyebrow002.mhclo"
    eyebrow_texture = "eyebrows/eyebrow002/eyebrow002.png"
    hair_asset = "hair/short02/short02.mhclo"
    hair_texture = "hair/short02/short02_diffuse.png"
    outfit_asset = "clothes/male_casualsuit01/male_casualsuit01.mhclo"
    outfit_texture = "clothes/male_casualsuit01/male_casualsuit01_diffuse.png"
    shoes_asset = "clothes/shoes04/shoes04.mhclo"
    shoes_texture = "clothes/shoes04/shoes04_diffuse.png"
elif is_r3_candidate:
    if is_female_candidate:
        macro.update({"gender": 0.04, "age": 0.48, "muscle": 0.42, "weight": 0.46, "height": 0.62, "proportions": 0.53})
        macro["race"] = {"asian": 0.60, "caucasian": 0.30, "african": 0.10}
        face_targets = [
            {"target": "head-oval", "value": 0.17},
            {"target": "head-scale-depth-incr", "value": 0.04},
            {"target": "chin-width-decr", "value": 0.10},
            {"target": "chin-prominent-incr", "value": 0.05},
            {"target": "l-cheek-bones-incr", "value": 0.15},
            {"target": "r-cheek-bones-incr", "value": 0.15},
            {"target": "nose-scale-horiz-decr", "value": 0.08},
            {"target": "nose-scale-depth-incr", "value": 0.03},
            {"target": "l-eye-scale-incr", "value": 0.04},
            {"target": "r-eye-scale-incr", "value": 0.04},
            {"target": "mouth-scale-horiz-incr", "value": 0.06},
        ]
        skin_material_source = "skins/young_asian_female/young_asian_female.mhmat"
        skin_texture_source = "skins/young_asian_female/young_lightskinned_female_diffuse3.png"
        eyebrow_asset = "eyebrows/eyebrow002/eyebrow002.mhclo"
        eyebrow_texture = "eyebrows/eyebrow002/eyebrow002.png"
        hair_choice = {"soft_bob": "bob02", "tied_back": "ponytail01"}[candidate_hair]
        outfit_choice = {
            "travel_denim": "female_casualsuit01",
            "smart_casual": "female_elegantsuit01",
            "street_layer": "female_sportsuit01",
        }[candidate_outfit]
        hair_asset = f"hair/{hair_choice}/{hair_choice}.mhclo"
        hair_texture = f"hair/{hair_choice}/{hair_choice}_diffuse.png"
        outfit_asset = f"clothes/{outfit_choice}/{outfit_choice}.mhclo"
        outfit_texture = f"clothes/{outfit_choice}/{outfit_choice}_diffuse.png"
        shoes_asset = "clothes/shoes03/shoes03.mhclo"
        shoes_texture = "clothes/shoes03/shoes03_diffuse.png"
    else:
        macro.update({"gender": 0.96, "age": 0.50, "muscle": 0.55, "weight": 0.47, "height": 0.69, "proportions": 0.60})
        macro["race"] = {"asian": 0.58, "caucasian": 0.32, "african": 0.10}
        face_targets = [
            {"target": "head-rectangular", "value": 0.11},
            {"target": "head-scale-depth-incr", "value": 0.08},
            {"target": "chin-width-incr", "value": 0.14},
            {"target": "chin-height-incr", "value": 0.04},
            {"target": "chin-prominent-incr", "value": 0.12},
            {"target": "l-cheek-bones-incr", "value": 0.13},
            {"target": "r-cheek-bones-incr", "value": 0.13},
            {"target": "nose-scale-depth-incr", "value": 0.08},
            {"target": "nose-scale-horiz-decr", "value": 0.05},
            {"target": "l-eye-scale-decr", "value": 0.03},
            {"target": "r-eye-scale-decr", "value": 0.03},
            {"target": "mouth-scale-horiz-incr", "value": 0.04},
        ]
        skin_material_source = "skins/young_asian_male/young_asian_male.mhmat"
        skin_texture_source = "skins/young_asian_male/young_lightskinned_male_diffuse3.png"
        eyebrow_asset = "eyebrows/eyebrow004/eyebrow004.mhclo"
        eyebrow_texture = "eyebrows/eyebrow004/eyebrow004.png"
        hair_choice = {"short_clean": "short02", "side_part": "short04"}[candidate_hair]
        outfit_choice = {
            "travel_denim": "male_casualsuit05",
            "smart_casual": "male_casualsuit01",
            "street_layer": "male_elegantsuit01",
        }[candidate_outfit]
        hair_asset = f"hair/{hair_choice}/{hair_choice}.mhclo"
        hair_texture = f"hair/{hair_choice}/{hair_choice}_diffuse.png"
        outfit_asset = f"clothes/{outfit_choice}/{outfit_choice}.mhclo"
        outfit_texture = f"clothes/{outfit_choice}/{outfit_choice}_diffuse.png"
        shoes_asset = "clothes/shoes05/shoes05.mhclo"
        shoes_texture = "clothes/shoes05/shoes05_diffuse.png"
else:
    macro.update({"gender": 0.94, "age": 0.55, "muscle": 0.57, "weight": 0.46, "height": 0.72, "proportions": 0.58})
    macro["race"] = {"asian": 0.68, "caucasian": 0.32, "african": 0.0}
    face_targets = [
        {"target": "head-rectangular", "value": 0.16},
        {"target": "head-scale-vert-incr", "value": 0.07},
        {"target": "chin-width-incr", "value": 0.18},
        {"target": "chin-prominent-incr", "value": 0.10},
        {"target": "l-cheek-bones-incr", "value": 0.10},
        {"target": "r-cheek-bones-incr", "value": 0.10},
        {"target": "nose-scale-horiz-decr", "value": 0.08},
        {"target": "nose-scale-depth-decr", "value": 0.04},
        {"target": "l-eye-scale-decr", "value": 0.06},
        {"target": "r-eye-scale-decr", "value": 0.06},
        {"target": "mouth-scale-horiz-incr", "value": 0.05},
    ]
    skin_material_source = "skins/young_asian_male/young_asian_male.mhmat"
    skin_texture_source = "skins/young_asian_male/young_lightskinned_male_diffuse3.png"
    eyebrow_asset = "eyebrows/eyebrow004/eyebrow004.mhclo"
    eyebrow_texture = "eyebrows/eyebrow004/eyebrow004.png"
    hair_asset = "hair/short04/short04.mhclo"
    hair_texture = "hair/short04/short04_diffuse.png"
    outfit_asset = "clothes/male_casualsuit05/male_casualsuit05.mhclo"
    outfit_texture = "clothes/male_casualsuit05/male_casualsuit05_diffuse.png"
    shoes_asset = "clothes/shoes05/shoes05.mhclo"
    shoes_texture = "clothes/shoes05/shoes05_diffuse.png"

body = HumanService.create_human(
    mask_helpers=True, detailed_helpers=True, extra_vertex_groups=True,
    feet_on_ground=True, scale=0.1, macro_detail_dict=macro,
)
body.name = f"{object_prefix}_SKIN"
TargetService.bulk_load_targets(body, face_targets)

rig = HumanService.add_builtin_rig(body, "game_engine", import_weights=True)
rig.name = rig.data.name = rig_object_name
HumanService.set_character_skin(
    str(assets / skin_material_source),
    body, skin_type="GAMEENGINE", material_instances=False,
)

eyes = add_asset("eyes/high-poly/high-poly.mhclo", body, "Eyes", "NONE")
eyes.name = f"{object_prefix}_EYES"
eyebrows = add_asset(eyebrow_asset, body, "Eyebrows")
eyebrows.name = f"{object_prefix}_BROWS"
eyelashes = add_asset("eyelashes/eyelashes01/eyelashes01.mhclo", body, "Eyelashes")
eyelashes.name = f"{object_prefix}_EYELASHES"
hair = add_asset(hair_asset, body, "Hair")
hair.name = f"{object_prefix}_HAIR"
outfit = add_asset(outfit_asset, body, "Clothes")
outfit.name = "DAVIS_PHOTOGRAPHER_OUTFIT" if is_davis else "PLAYER_TRAVEL_OUTFIT"
shoes = add_asset(shoes_asset, body, "Clothes")
shoes.name = "DAVIS_CITY_SHOES" if is_davis else "PLAYER_SNEAKERS"
if is_davis:
    fit_davis_shoes_under_trousers(shoes)

skin_material = pbr_texture_material(
    f"{object_prefix}_SKIN_PBR", assets / skin_texture_source, 0.56 if is_davis else 0.58,
)
eye_material = pbr_texture_material(
    f"{object_prefix}_EYES_BROWN", assets / ("eyes/materials/brownlight_eye.png" if is_davis else "eyes/materials/brown_eye.png"), 0.24,
    use_alpha=True, backface_culling=False,
)
brow_material = pbr_texture_material(
    f"{object_prefix}_BROWS_PBR", assets / eyebrow_texture, 0.62,
    use_alpha=True, backface_culling=False,
)
eyelash_material = pbr_texture_material(
    f"{object_prefix}_EYELASHES_PBR", assets / "eyelashes/eyelashes01/eyelashes01.png", 0.70,
    use_alpha=True, backface_culling=False,
)
if is_davis:
    hair_material = tinted_texture_material(
        "DAVIS_HAIR_DARK_BROWN", assets / hair_texture, (0.055, 0.026, 0.018), 0.22, 0.52,
        use_alpha=True,
    )
elif is_r3_candidate:
    hair_material = tinted_texture_material(
        "PLAYER_HAIR_NATURAL_BASE", assets / hair_texture, (0.075, 0.045, 0.032), 0.24, 0.52,
        use_alpha=True,
    )
else:
    hair_material = pbr_texture_material(
        "PLAYER_HAIR_PBR", assets / hair_texture, 0.48,
        use_alpha=True, backface_culling=False,
    )
outfit_diffuse = assets / outfit_texture
if is_davis:
    shirt_material = tinted_texture_material(
        "DAVIS_SHIRT_MUTED_BURGUNDY", outfit_diffuse, (0.19, 0.045, 0.065), 0.20, 0.88,
    )
    trouser_material = tinted_texture_material(
        "DAVIS_TROUSERS_SLATE", outfit_diffuse, (0.055, 0.070, 0.082), 0.24, 0.94,
    )
    belt_material = solid_texture_material(
        "DAVIS_BELT_BROWN", (0.11, 0.035, 0.018, 1.0), 0.72, specular_ior=0.20,
    )
elif is_r3_candidate:
    candidate_palette = {
        "travel_denim": ((0.055, 0.10, 0.17, 1.0), (0.055, 0.075, 0.10, 1.0), (0.025, 0.045, 0.070, 1.0)),
        "smart_casual": ((0.26, 0.12, 0.075, 1.0), (0.075, 0.07, 0.08, 1.0), (0.13, 0.055, 0.038, 1.0)),
        "street_layer": ((0.045, 0.20, 0.19, 1.0), (0.045, 0.065, 0.075, 1.0), (0.025, 0.09, 0.085, 1.0)),
    }[candidate_outfit]
    candidate_upper_material = solid_texture_material("PLAYER_OUTFIT_UPPER", candidate_palette[0], 0.74, specular_ior=0.14)
    candidate_lower_material = solid_texture_material("PLAYER_OUTFIT_LOWER", candidate_palette[1], 0.82, specular_ior=0.11)
    candidate_accent_material = solid_texture_material("PLAYER_OUTFIT_ACCENT", candidate_palette[2], 0.68, specular_ior=0.16)
else:
    jacket_material = tinted_texture_material(
        "PLAYER_JACKET_DARK_NAVY", outfit_diffuse, (0.055, 0.085, 0.145), 0.075, 0.95,
    )
    inner_material = solid_texture_material(
        "PLAYER_INNER_WARM_IVORY", (0.66, 0.60, 0.48, 1.0), 0.95, specular_ior=0.08,
    )
    trouser_material = tinted_texture_material(
        "PLAYER_TROUSERS_CHARCOAL", outfit_diffuse, (0.050, 0.057, 0.070), 0.13, 0.95,
    )
shoe_material = pbr_texture_material(
    "DAVIS_CITY_SHOES_PBR" if is_davis else "PLAYER_SNEAKERS_PBR", assets / shoes_texture, 0.62 if is_davis else 0.58,
)
set_single_material(body, skin_material)
set_single_material(eyes, eye_material)
set_single_material(eyebrows, brow_material)
set_single_material(eyelashes, eyelash_material)
set_single_material(hair, hair_material)
if is_davis:
    assign_davis_outfit_materials(outfit, shirt_material, trouser_material, belt_material)
elif is_r3_candidate:
    assign_candidate_outfit_materials(outfit, candidate_upper_material, candidate_lower_material, candidate_accent_material)
else:
    assign_outfit_component_materials(outfit, jacket_material, inner_material, trouser_material)
apply_surface_subdivision(outfit)
if is_r3_candidate:
    decimate_mesh_to_triangle_budget(outfit, 18000)
set_single_material(shoes, shoe_material)
if is_davis:
    camera_body_material = solid_texture_material("DAVIS_CAMERA_GRAPHITE", (0.035, 0.042, 0.050, 1.0), 0.52, metallic=0.06, specular_ior=0.28)
    camera_detail_material = solid_texture_material("DAVIS_CAMERA_DETAIL", (0.085, 0.095, 0.105, 1.0), 0.48, metallic=0.08, specular_ior=0.32)
    camera_glass_material = solid_texture_material("DAVIS_CAMERA_GLASS", (0.018, 0.070, 0.095, 1.0), 0.16, metallic=0.12, specular_ior=0.46)
    camera_strap_material = solid_texture_material("DAVIS_CAMERA_STRAP_BROWN", (0.12, 0.038, 0.018, 1.0), 0.78, specular_ior=0.18)
else:
    strap_material = solid_texture_material(
        "PLAYER_STRAP_BROWN", (0.18, 0.065, 0.025, 1.0), 0.72, specular_ior=0.24,
    )
    make_travel_strap(rig, strap_material)

# Bake facial targets after all fitted assets have consumed the final phenotype.
TargetService.bake_targets(body)
bake_body_masks(body)

# Some legacy rigid footwear assets arrive parented but without the deformation
# modifier. Bind them to the same formal armature when bone groups are available.
if shoes.vertex_groups and not any(modifier.type == "ARMATURE" for modifier in shoes.modifiers):
    modifier = shoes.modifiers.new("Armature", "ARMATURE")
    modifier.object = rig

render_meshes = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
minimum, maximum = world_bounds(render_meshes)
target_height = 1.86 if is_davis else (1.72 if is_female_candidate else (1.80 if is_r3_candidate else 1.83))
factor = target_height / (maximum.z - minimum.z)
scale_matrix = Matrix.Scale(factor, 4)
for obj in render_meshes:
    obj.data.transform(scale_matrix)
rig.data.transform(scale_matrix)
bpy.context.view_layer.update()

# Align the full character, including footwear, to Blender Z=0 (glTF Y=0 after export).
minimum, maximum = world_bounds(render_meshes)
ground_shift = -minimum.z
translation = Matrix.Translation((0.0, 0.0, ground_shift))
for obj in render_meshes:
    obj.data.transform(translation)
rig.data.transform(translation)
bpy.context.view_layer.update()

bone_names = {bone.name for bone in rig.data.bones}
for obj in render_meshes:
    prune_vertex_groups(obj, bone_names)

root = bpy.data.objects.new(semantic_root_name, None)
bpy.context.collection.objects.link(root)
# Blender's authored character faces -Y. A 180-degree Z rotation maps that
# forward to glTF/Babylon -Z while preserving Blender +Z -> glTF +Y as up.
root.rotation_euler[2] = math.pi
root["formalAssetReady"] = not is_r3_candidate
root["assetStatus"] = "DEV_REVIEW_CANDIDATE" if is_r3_candidate else "FORMAL_CANDIDATE"
root["authoredForward"] = "-Z_GLTF"
root["unitMeters"] = 1.0
if is_r3_candidate:
    root["avatarGender"] = candidate_gender
    root["avatarHair"] = candidate_hair
    root["avatarOutfit"] = candidate_outfit
    root["faceVariants"] = "FACE_A,FACE_B"
rig.parent = root

# Import the verified no-root-motion CC0 library and retain its native animation rig.
before_objects = set(bpy.context.scene.objects)
bpy.ops.import_scene.gltf(filepath=str(ual))
imported_objects = [obj for obj in bpy.context.scene.objects if obj not in before_objects]
source_rig = next((obj for obj in imported_objects if obj.type == "ARMATURE"), None)
if source_rig is None:
    raise RuntimeError("Quaternius GLB imported without a humanoid armature")
rig, animation_report = adopt_animation_rig(source_rig, rig, render_meshes, requested_actions, rig_object_name)
for obj in imported_objects:
    if obj != rig:
        bpy.data.objects.remove(obj, do_unlink=True)
old_target_rig = next((obj for obj in bpy.data.objects if obj.type == "ARMATURE" and obj != rig), None)
if old_target_rig:
    bpy.data.objects.remove(old_target_rig, do_unlink=True)
rig.parent = root

# Normalize the adopted animation skeleton and bind-pose meshes together to the
# formal character scale, then restore a deterministic ground reference.
rig.data.pose_position = "REST"
bpy.context.view_layer.update()
if is_davis:
    # Bind the rigid photographer kit only after the final animation skeleton
    # has replaced the MPFB source skeleton.  Bone-parent inverses authored
    # against the discarded rig do not survive glTF export and would scatter
    # individual camera parts across the character hierarchy.
    render_meshes.extend(make_davis_camera_kit(
        rig,
        camera_body_material,
        camera_detail_material,
        camera_glass_material,
        camera_strap_material,
    ))
    bpy.context.view_layer.update()
minimum, maximum = world_bounds(render_meshes)
adopted_scale = target_height / (maximum.z - minimum.z)
adopted_scale_matrix = Matrix.Scale(adopted_scale, 4)
for obj in render_meshes:
    obj.data.transform(adopted_scale_matrix)
rig.data.transform(adopted_scale_matrix)
bpy.context.view_layer.update()
minimum, maximum = world_bounds(render_meshes)
adopted_ground_translation = Matrix.Translation((0.0, 0.0, -minimum.z))
for obj in render_meshes:
    obj.data.transform(adopted_ground_translation)
rig.data.transform(adopted_ground_translation)
rig.data.pose_position = "POSE"

# Source scene contains only the formal character hierarchy and its canonical actions.
for obj in bpy.context.scene.objects:
    if obj.type in {"LIGHT", "CAMERA"}:
        bpy.data.objects.remove(obj, do_unlink=True)
for material in list(bpy.data.materials):
    if material.users == 0:
        bpy.data.materials.remove(material)
for image in list(bpy.data.images):
    if image.users == 0:
        bpy.data.images.remove(image)
bpy.context.view_layer.update()
for image in bpy.data.images:
    if image.users > 0 and max(image.size) > 2048:
        width, height = image.size
        factor = min(2048 / width, 2048 / height)
        image.scale(max(1, round(width * factor)), max(1, round(height * factor)))
        image.pack()
bpy.ops.outliner.orphans_purge(do_recursive=True)
for material in bpy.data.materials:
    material.use_fake_user = material.users > 0
for image in bpy.data.images:
    if image.users > 0 and not image.packed_file:
        try:
            image.pack()
        except RuntimeError:
            pass

rig.data.pose_position = "REST"
bpy.context.view_layer.update()
final_render_meshes = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
minimum, maximum = world_bounds(final_render_meshes)
height = maximum.z - minimum.z
if is_davis and abs(height - target_height) > 0.01:
    # Rigid camera parts add independent object-space transforms after the
    # animation-rig adoption. Normalize the complete accepted hierarchy once
    # more in rest pose so the actor/camera package shares one deterministic
    # adult scale and ground reference.
    correction = Matrix.Scale(target_height / height, 4)
    for obj in final_render_meshes:
        obj.data.transform(correction)
    rig.data.transform(correction)
    bpy.context.view_layer.update()
    minimum, maximum = world_bounds(final_render_meshes)
    correction_ground = Matrix.Translation((0.0, 0.0, -minimum.z))
    for obj in final_render_meshes:
        obj.data.transform(correction_ground)
    rig.data.transform(correction_ground)
    bpy.context.view_layer.update()
    minimum, maximum = world_bounds(final_render_meshes)
    height = maximum.z - minimum.z
if is_r3_candidate:
    add_face_variant_shape_key(body, is_female_candidate)
triangles = sum(sum(max(0, len(poly.vertices) - 2) for poly in obj.data.polygons) for obj in bpy.context.scene.objects if obj.type == "MESH")
minimum_height, maximum_height = ((1.80, 1.90) if is_davis else ((1.66, 1.76) if is_female_candidate else ((1.76, 1.84) if is_r3_candidate else (1.78, 1.84))))
if not minimum_height <= height <= maximum_height:
    diagnostic_bounds = {}
    for obj in final_render_meshes:
        obj_min, obj_max = world_bounds([obj])
        diagnostic_bounds[obj.name] = {
            "minZ": round(obj_min.z, 4),
            "maxZ": round(obj_max.z, 4),
            "location": [round(value, 4) for value in obj.location],
        }
    raise RuntimeError(
        f"Final height outside {minimum_height:.2f}–{maximum_height:.2f}m: {height}; "
        f"bounds={json.dumps(diagnostic_bounds, sort_keys=True)}"
    )
triangle_ceiling = 50000 if is_r3_candidate else 120000
if triangles > triangle_ceiling:
    raise RuntimeError(f"Triangle hard ceiling exceeded: {triangles} > {triangle_ceiling}")
if sorted(action.name for action in bpy.data.actions) != sorted(requested_actions):
    raise RuntimeError(f"Unexpected final action set: {[action.name for action in bpy.data.actions]}")

root["heightMeters"] = round(height, 5)
root["triangleCount"] = triangles
root["boneCount"] = len(rig.data.bones)
root["animationSources"] = json.dumps(animation_report, sort_keys=True)
rig.data.pose_position = "POSE"
rig.animation_data.action = bpy.data.actions["Idle"]
bpy.context.scene.frame_set(0)
output_blend.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(output_blend), check_existing=False)
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(output_blend), check_existing=False)

print(("STAGE_3_DAVIS_BUILD=" if is_davis else ("R3_PLAYER_CANDIDATE_BUILD=" if is_r3_candidate else "STAGE_2_PLAYER_BUILD=")) + json.dumps({
    "role": role,
    "assetStatus": "DEV_REVIEW_CANDIDATE" if is_r3_candidate else "FORMAL_CANDIDATE",
    "candidate": {"gender": candidate_gender, "hair": candidate_hair, "outfit": candidate_outfit} if is_r3_candidate else None,
    "output": str(output_blend),
    "heightMeters": height,
    "triangles": triangles,
    "bones": len(rig.data.bones),
    "meshes": [obj.name for obj in bpy.context.scene.objects if obj.type == "MESH"],
    "materials": [material.name for material in bpy.data.materials if material.users],
    "textures": [{"name": image.name, "size": list(image.size), "packed": bool(image.packed_file)} for image in bpy.data.images if image.users],
    "animations": animation_report,
}, ensure_ascii=False, indent=2))
