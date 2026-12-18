"""Author the Stage 4D New York Harbor formal environment candidate.

This is an editable production source builder, not a DEV_PROXY generator. It
creates the playable near- and mid-ground harbor in real geometry while the
already locked harbor panorama remains a separate, byte-locked runtime asset.
The output remains FORMAL_CANDIDATE until clean re-import, visual, gameplay,
collision, navigation, camera, performance, provenance, and browser acceptance
have all passed.
"""
from __future__ import annotations

import json
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector


def argument(name: str) -> str:
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    if name not in args:
        raise RuntimeError(f"Missing required argument: {name}")
    return args[args.index(name) + 1]


PROJECT_ROOT = Path(argument("--project-root")).resolve()
SOURCE_DIR = PROJECT_ROOT / "assets/3d/source/scenes/new_york_harbor_day1"
TEXTURE_DIR = SOURCE_DIR / "textures"
SOURCE_BLEND = SOURCE_DIR / "new_york_harbor_day1_source.blend"
LOCKED_PANORAMA = PROJECT_ROOT / "assets/environment/new_york_harbor_golden_hour_v1.png"
TEXTURE_DIR.mkdir(parents=True, exist_ok=True)

random.seed(41017)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.unit_settings.scale_length = 1.0
scene.render.engine = "BLENDER_EEVEE"
scene.render.resolution_x = 1280
scene.render.resolution_y = 720
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.film_transparent = False
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = 0.72
if scene.world is None:
    scene.world = bpy.data.worlds.new("STAGE4D_HARBOR_WORLD")
scene.world.use_nodes = True
world_background = scene.world.node_tree.nodes.get("Background")
if world_background:
    world_background.inputs["Color"].default_value = (0.055, 0.095, 0.15, 1.0)
    world_background.inputs["Strength"].default_value = 0.45


def game_local(x: float, y: float, z: float) -> tuple[float, float, float]:
    """Game x/y/z to local Blender x/y/z under the semantic root."""
    return (-x, z, y)


def game_world(x: float, y: float, z: float) -> Vector:
    """Game x/y/z to source-scene world coordinates after root rotation."""
    return Vector((x, -z, y))


def make_texture(
    name: str,
    base: tuple[float, float, float],
    pattern: str,
    seed: int,
    size: int = 256,
) -> bpy.types.Image:
    path = TEXTURE_DIR / f"{name.lower()}.png"
    rng = random.Random(seed)
    pixels: list[float] = []
    for py in range(size):
        for px in range(size):
            nx = px / max(1, size - 1)
            ny = py / max(1, size - 1)
            noise = rng.uniform(-1.0, 1.0)
            value = 1.0
            tint = (1.0, 1.0, 1.0)
            if pattern == "marine_wood":
                grain = math.sin((nx * 25.0 + noise * 0.9) * math.pi)
                seam = 0.62 if px % 64 in (0, 1, 2) else 1.0
                value = (0.84 + grain * 0.075 + noise * 0.035) * seam
            elif pattern == "weathered_metal":
                brushed = math.sin(nx * 88.0) * 0.025
                salt = 0.12 if rng.random() < 0.008 else 0.0
                value = 0.88 + brushed + noise * 0.045 + salt
            elif pattern == "paint":
                value = 0.94 + noise * 0.025
                if rng.random() < 0.002:
                    value *= 0.72
            elif pattern == "concrete":
                value = 0.88 + noise * 0.07
                if px % 96 in (0, 1) or py % 96 in (0, 1):
                    value *= 0.70
            elif pattern == "glass":
                band = 0.82 + 0.11 * math.sin((nx * 4.0 + ny * 1.7) * math.pi)
                value = band + noise * 0.025
            elif pattern == "water":
                wave = 0.12 * math.sin(nx * 34.0 + ny * 8.0) + 0.08 * math.sin(nx * 8.0 - ny * 27.0)
                value = 0.84 + wave + noise * 0.035
                tint = (0.83 + ny * 0.16, 0.92 + ny * 0.06, 1.0)
            elif pattern == "rubber":
                value = 0.80 + noise * 0.085
            elif pattern == "fabric":
                weave = math.sin(px * 0.72) * math.sin(py * 0.72)
                value = 0.89 + weave * 0.045 + noise * 0.025
            elif pattern == "foliage":
                value = 0.78 + noise * 0.16 + 0.06 * math.sin(nx * 31.0 + ny * 19.0)
            elif pattern == "signage":
                stripe = 0.84 if ((px + py * 2) // max(8, size // 8)) % 2 else 1.04
                value = stripe + noise * 0.018
            rgb = [max(0.0, min(1.0, base[index] * value * tint[index])) for index in range(3)]
            pixels.extend((*rgb, 1.0))
    image = bpy.data.images.new(name, width=size, height=size, alpha=True)
    image.pixels.foreach_set(pixels)
    image.filepath_raw = str(path)
    image.file_format = "PNG"
    image.save()
    image.pack()
    image.colorspace_settings.name = "sRGB"
    return image


def material(
    name: str,
    base: tuple[float, float, float],
    pattern: str,
    seed: int,
    roughness: float,
    metallic: float = 0.0,
    emission_strength: float = 0.0,
    size: int = 256,
) -> bpy.types.Material:
    image = make_texture(f"{name}_BASECOLOR", base, pattern, seed, size)
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    nodes.clear()
    output = nodes.new("ShaderNodeOutputMaterial")
    shader = nodes.new("ShaderNodeBsdfPrincipled")
    texture = nodes.new("ShaderNodeTexImage")
    texture.image = image
    texture.interpolation = "Linear"
    texture.extension = "REPEAT"
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metallic
    mat.node_tree.links.new(texture.outputs["Color"], shader.inputs["Base Color"])
    if emission_strength > 0:
        emission_input = shader.inputs.get("Emission Color") or shader.inputs.get("Emission")
        if emission_input:
            mat.node_tree.links.new(texture.outputs["Color"], emission_input)
        strength_input = shader.inputs.get("Emission Strength")
        if strength_input:
            strength_input.default_value = emission_strength
    if pattern not in {"glass", "paint", "signage"}:
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.19 if pattern == "water" else 0.13
        bump.inputs["Distance"].default_value = 0.055
        mat.node_tree.links.new(texture.outputs["Color"], bump.inputs["Height"])
        mat.node_tree.links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    mat.node_tree.links.new(shader.outputs["BSDF"], output.inputs["Surface"])
    mat["textureSource"] = "PROJECT_AUTHORED_GENERATIVE_TEXTURE"
    mat["formalStage"] = "STAGE_4D_HARBOR"
    return mat


MATS = {
    "deck": material("HARBOR_MARINE_DECK", (0.22, 0.27, 0.28), "marine_wood", 410, 0.72, size=512),
    "deck_groove": material("HARBOR_DECK_GROOVE", (0.055, 0.072, 0.080), "rubber", 411, 0.91),
    "concrete": material("HARBOR_SALT_CONCRETE", (0.39, 0.41, 0.40), "concrete", 412, 0.84),
    "steel": material("HARBOR_GRAPHITE_STEEL", (0.095, 0.125, 0.145), "weathered_metal", 413, 0.33, 0.72),
    "aluminum": material("HARBOR_BRUSHED_ALUMINUM", (0.42, 0.48, 0.51), "weathered_metal", 414, 0.29, 0.84),
    "brass": material("HARBOR_WARM_BRASS", (0.58, 0.34, 0.095), "weathered_metal", 415, 0.31, 0.72),
    "route": material("HARBOR_ROUTE_GOLD", (0.83, 0.47, 0.10), "signage", 416, 0.36, 0.08, 1.4),
    "signage": material("HARBOR_SIGNAGE_NAVY", (0.035, 0.16, 0.27), "signage", 417, 0.41, 0.05, 0.55),
    "water": material("HARBOR_NEAR_WATER", (0.035, 0.19, 0.29), "water", 418, 0.24, 0.16, size=512),
    "ferry_white": material("HARBOR_FERRY_IVORY", (0.72, 0.72, 0.66), "paint", 419, 0.43, 0.06),
    "ferry_navy": material("HARBOR_FERRY_NAVY", (0.025, 0.09, 0.16), "paint", 420, 0.37, 0.11),
    "glass": material("HARBOR_COOL_GLASS", (0.055, 0.20, 0.28), "glass", 421, 0.21, 0.22),
    "glass_warm": material("HARBOR_WARM_GLASS", (0.48, 0.23, 0.065), "glass", 422, 0.27, 0.12, 0.72),
    "rubber": material("HARBOR_MARINE_RUBBER", (0.018, 0.025, 0.029), "rubber", 423, 0.94),
    "fabric": material("HARBOR_BENCH_FABRIC", (0.16, 0.22, 0.24), "fabric", 424, 0.76),
    "foliage": material("HARBOR_WIND_FOLIAGE", (0.055, 0.22, 0.13), "foliage", 425, 0.81),
    "lamp": material("HARBOR_LAMP_GLOW", (0.95, 0.57, 0.20), "paint", 426, 0.31, 0.02, 5.0),
    "red": material("HARBOR_SAFETY_RED", (0.64, 0.055, 0.045), "paint", 427, 0.46, 0.04),
}


root = bpy.data.objects.new("DAY1_HARBOR_ROOT", None)
bpy.context.collection.objects.link(root)
root.rotation_euler[2] = math.pi
root["assetStatus"] = "FORMAL_CANDIDATE"
root["formalAssetReady"] = False
root["unitMeters"] = 1.0
root["authoredForward"] = "-Z_GLTF"
root["productionStage"] = "STAGE_4D_HARBOR_FORMAL"
root["lockedPanoramaDependency"] = "new_york_harbor_golden_hour_v1.png"


def assign_material(obj: bpy.types.Object, mat: bpy.types.Material) -> None:
    obj.data.materials.clear()
    obj.data.materials.append(mat)


def apply_bevel(obj: bpy.types.Object, width: float, segments: int = 3) -> None:
    if width <= 0:
        return
    modifier = obj.modifiers.new("Production edge", "BEVEL")
    modifier.width = width
    modifier.segments = segments
    modifier.limit_method = "ANGLE"
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=modifier.name)


def ensure_uv(obj: bpy.types.Object) -> None:
    if obj.type != "MESH" or not obj.data.polygons or obj.data.uv_layers:
        return
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(island_margin=0.02)
    bpy.ops.object.mode_set(mode="OBJECT")


def box(
    name: str,
    location: tuple[float, float, float],
    dimensions: tuple[float, float, float],
    mat: bpy.types.Material,
    bevel: float = 0.0,
    yaw: float = 0.0,
    parent: bpy.types.Object = root,
) -> bpy.types.Object:
    bpy.ops.mesh.primitive_cube_add(location=game_local(*location))
    obj = bpy.context.object
    obj.name = name
    obj.parent = parent
    obj.dimensions = (dimensions[0], dimensions[2], dimensions[1])
    obj.rotation_euler[2] = math.radians(yaw)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    assign_material(obj, mat)
    apply_bevel(obj, bevel)
    obj["assetStatus"] = "FORMAL_CANDIDATE"
    return obj


def cylinder(
    name: str,
    location: tuple[float, float, float],
    radius: float,
    depth: float,
    mat: bpy.types.Material,
    vertices: int = 24,
    parent: bpy.types.Object = root,
) -> bpy.types.Object:
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=game_local(*location))
    obj = bpy.context.object
    obj.name = name
    obj.parent = parent
    assign_material(obj, mat)
    apply_bevel(obj, min(radius * 0.12, 0.035), 2)
    obj["assetStatus"] = "FORMAL_CANDIDATE"
    return obj


def sphere(
    name: str,
    location: tuple[float, float, float],
    scale: tuple[float, float, float],
    mat: bpy.types.Material,
    subdivisions: int = 2,
) -> bpy.types.Object:
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdivisions, radius=1.0, location=game_local(*location))
    obj = bpy.context.object
    obj.name = name
    obj.parent = root
    obj.scale = (scale[0], scale[2], scale[1])
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    assign_material(obj, mat)
    obj["assetStatus"] = "FORMAL_CANDIDATE"
    return obj


def empty(name: str, location: tuple[float, float, float], parent: bpy.types.Object = root) -> bpy.types.Object:
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.location = game_local(*location)
    obj["semanticHelper"] = True
    return obj


def mesh_object(
    name: str,
    vertices: list[tuple[float, float, float]],
    faces: list[tuple[int, ...]],
    mat: bpy.types.Material,
    parent: bpy.types.Object = root,
) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(f"{name}_MESH")
    mesh.from_pydata([game_local(*vertex) for vertex in vertices], [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    assign_material(obj, mat)
    ensure_uv(obj)
    obj["assetStatus"] = "FORMAL_CANDIDATE"
    return obj


def combined_boxes(
    name: str,
    specs: list[tuple[tuple[float, float, float], tuple[float, float, float]]],
    mat: bpy.types.Material,
    parent: bpy.types.Object = root,
) -> bpy.types.Object:
    vertices: list[tuple[float, float, float]] = []
    faces: list[tuple[int, int, int, int]] = []
    base_faces = ((0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (4, 0, 3, 7))
    for location, dimensions in specs:
        cx, cy, cz = game_local(*location)
        hx, hy, hz = dimensions[0] / 2, dimensions[2] / 2, dimensions[1] / 2
        offset = len(vertices)
        vertices.extend([
            (cx - hx, cy - hy, cz - hz), (cx + hx, cy - hy, cz - hz),
            (cx + hx, cy + hy, cz - hz), (cx - hx, cy + hy, cz - hz),
            (cx - hx, cy - hy, cz + hz), (cx + hx, cy - hy, cz + hz),
            (cx + hx, cy + hy, cz + hz), (cx - hx, cy + hy, cz + hz),
        ])
        faces.extend(tuple(index + offset for index in face) for face in base_faces)
    mesh = bpy.data.meshes.new(f"{name}_MESH")
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    assign_material(obj, mat)
    ensure_uv(obj)
    obj["assetStatus"] = "FORMAL_CANDIDATE"
    return obj


def text_mesh(
    name: str,
    value: str,
    location: tuple[float, float, float],
    size: float,
    mat: bpy.types.Material,
    facing: str = "south",
) -> bpy.types.Object:
    bpy.ops.object.text_add(location=game_local(*location))
    obj = bpy.context.object
    obj.name = name
    obj.data.body = value
    obj.data.align_x = "CENTER"
    obj.data.align_y = "CENTER"
    obj.data.size = size
    obj.data.extrude = 0.018
    obj.data.bevel_depth = 0.005
    obj.data.bevel_resolution = 2
    rotations = {
        "south": (math.radians(90), 0, 0),
        "north": (math.radians(90), 0, math.pi),
        "east": (math.radians(90), 0, math.radians(-90)),
        "west": (math.radians(90), 0, math.radians(90)),
    }
    obj.rotation_euler = rotations[facing]
    obj.parent = root
    assign_material(obj, mat)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    ensure_uv(obj)
    obj["assetStatus"] = "FORMAL_CANDIDATE"
    return obj


def rope_curve(name: str, points: list[tuple[float, float, float]], radius: float, mat: bpy.types.Material) -> bpy.types.Object:
    curve_data = bpy.data.curves.new(f"{name}_CURVE", "CURVE")
    curve_data.dimensions = "3D"
    curve_data.bevel_depth = radius
    curve_data.bevel_resolution = 2
    spline = curve_data.splines.new("BEZIER")
    spline.bezier_points.add(len(points) - 1)
    for point, coordinate in zip(spline.bezier_points, points):
        point.co = game_local(*coordinate)
        point.handle_left_type = "AUTO"
        point.handle_right_type = "AUTO"
    obj = bpy.data.objects.new(name, curve_data)
    bpy.context.collection.objects.link(obj)
    obj.parent = root
    assign_material(obj, mat)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    ensure_uv(obj)
    obj["assetStatus"] = "FORMAL_CANDIDATE"
    return obj


def water_surface() -> bpy.types.Object:
    width_segments = 48
    depth_segments = 24
    min_x, max_x = -26.0, 26.0
    min_z, max_z = -28.0, -5.2
    vertices = []
    for iz in range(depth_segments + 1):
        z = min_z + (max_z - min_z) * iz / depth_segments
        for ix in range(width_segments + 1):
            x = min_x + (max_x - min_x) * ix / width_segments
            y = -0.34 + 0.035 * math.sin(x * 0.72 + z * 0.27) + 0.018 * math.sin(x * 1.8 - z * 0.91)
            vertices.append((x, y, z))
    faces = []
    stride = width_segments + 1
    for iz in range(depth_segments):
        for ix in range(width_segments):
            a = iz * stride + ix
            faces.append((a, a + 1, a + stride + 1, a + stride))
    return mesh_object("HARBOR_WATER_SURFACE", vertices, faces, MATS["water"])


def lamp(name: str, x: float, z: float) -> None:
    cylinder(f"{name}_POLE", (x, 1.65, z), 0.075, 3.3, MATS["steel"], 20)
    combined_boxes(f"{name}_ARM", [((x, 3.1, z - 0.24), (0.08, 0.08, 0.52)), ((x, 3.12, z - 0.49), (0.32, 0.07, 0.07))], MATS["steel"])
    box(f"{name}_LANTERN", (x, 2.96, z - 0.55), (0.38, 0.32, 0.24), MATS["lamp"], 0.05)
    box(f"{name}_CAP", (x, 3.15, z - 0.55), (0.46, 0.08, 0.31), MATS["steel"], 0.035)


def bench(name: str, x: float, z: float, yaw: float = 0.0) -> None:
    box(f"{name}_SEAT", (x, 0.52, z), (2.15, 0.18, 0.56), MATS["fabric"], 0.09, yaw)
    box(f"{name}_BACK", (x, 0.91, z + 0.22), (2.15, 0.56, 0.15), MATS["deck"], 0.055, yaw)
    for offset in (-0.78, 0.78):
        box(f"{name}_LEG_{offset}", (x + offset, 0.27, z), (0.10, 0.52, 0.42), MATS["steel"], 0.025, yaw)


def planter(name: str, x: float, z: float) -> None:
    cylinder(f"{name}_POT", (x, 0.38, z), 0.52, 0.76, MATS["steel"], 28)
    sphere(f"{name}_FOLIAGE_A", (x - 0.16, 1.04, z), (0.58, 0.72, 0.58), MATS["foliage"], 2)
    sphere(f"{name}_FOLIAGE_B", (x + 0.22, 1.12, z + 0.08), (0.46, 0.62, 0.46), MATS["foliage"], 2)


def bollard(name: str, x: float, z: float) -> None:
    cylinder(f"{name}_BASE", (x, 0.16, z), 0.31, 0.16, MATS["steel"], 24)
    cylinder(f"{name}_BODY", (x, 0.46, z), 0.19, 0.58, MATS["steel"], 24)
    cylinder(f"{name}_CAP", (x, 0.79, z), 0.27, 0.09, MATS["brass"], 24)


def ferry() -> None:
    center_x, center_z = -9.0, -8.4
    sections = [(-4.7, 0.18), (-3.6, 1.26), (3.4, 1.38), (4.7, 0.26)]
    vertices: list[tuple[float, float, float]] = []
    for dx, half_width in sections:
        x = center_x + dx
        vertices.extend([
            (x, 0.34, center_z - half_width),
            (x, 0.34, center_z + half_width),
            (x, -0.18, center_z - half_width * 0.90),
            (x, -0.18, center_z + half_width * 0.90),
            (x, -0.68, center_z),
        ])
    faces: list[tuple[int, ...]] = []
    for index in range(len(sections) - 1):
        a, b = index * 5, (index + 1) * 5
        faces.extend([
            (a, b, b + 1, a + 1),
            (a, a + 2, b + 2, b),
            (a + 1, b + 1, b + 3, a + 3),
            (a + 2, a + 4, b + 4, b + 2),
            (a + 4, a + 3, b + 3, b + 4),
        ])
    faces.extend([(0, 1, 3, 4, 2), (15, 17, 19, 18, 16)])
    hull = mesh_object("FERRY_SCULPTED_HULL", vertices, faces, MATS["ferry_navy"])
    apply_bevel(hull, 0.055, 3)
    box("FERRY_MAIN_DECK", (center_x, 0.40, center_z), (7.2, 0.18, 2.45), MATS["ferry_white"], 0.10)
    box("FERRY_CABIN", (center_x - 0.25, 1.22, center_z), (4.55, 1.52, 1.82), MATS["ferry_white"], 0.19)
    box("FERRY_PILOTHOUSE", (center_x + 1.25, 2.10, center_z), (1.65, 0.82, 1.52), MATS["ferry_white"], 0.16)
    box("FERRY_ROOF", (center_x - 0.20, 2.02, center_z), (5.10, 0.18, 2.16), MATS["aluminum"], 0.10)
    windows = []
    for side in (-1, 1):
        z = center_z + side * 0.93
        for offset in (-1.55, -0.55, 0.45, 1.38):
            windows.append(((center_x + offset, 1.35, z), (0.68, 0.62, 0.055)))
    combined_boxes("FERRY_CABIN_WINDOWS", windows, MATS["glass_warm"])
    box("FERRY_PILOTHOUSE_GLASS", (center_x + 2.08, 2.14, center_z), (0.055, 0.48, 1.18), MATS["glass"])
    rail_specs = []
    for side in (-1, 1):
        rail_z = center_z + side * 1.19
        rail_specs.extend([
            ((center_x, 0.92, rail_z), (6.9, 0.055, 0.055)),
            ((center_x, 0.58, rail_z), (6.9, 0.045, 0.045)),
        ])
        for offset in (-3.25, -2.1, -0.9, 0.3, 1.5, 2.7, 3.25):
            rail_specs.append(((center_x + offset, 0.74, rail_z), (0.045, 0.72, 0.045)))
    combined_boxes("FERRY_DECK_RAILS", rail_specs, MATS["aluminum"])
    cylinder("FERRY_STACK", (center_x - 1.0, 2.72, center_z), 0.18, 1.18, MATS["steel"], 28)
    cylinder("FERRY_RADAR_MAST", (center_x + 1.15, 2.90, center_z), 0.055, 1.1, MATS["aluminum"], 18)
    box("FERRY_RADAR_BAR", (center_x + 1.15, 3.34, center_z), (0.95, 0.06, 0.10), MATS["aluminum"], 0.025)
    sphere("FERRY_BOW_LIGHT", (center_x + 3.67, 0.72, center_z), (0.14, 0.14, 0.14), MATS["lamp"], 2)
    combined_boxes(
        "FERRY_BRAND_STRIPES",
        [
            ((center_x - 0.85, 1.10, center_z + 0.97), (0.82, 0.13, 0.04)),
            ((center_x, 1.10, center_z + 0.97), (0.62, 0.13, 0.04)),
            ((center_x + 0.72, 1.10, center_z + 0.97), (0.42, 0.13, 0.04)),
        ],
        MATS["route"],
    )


def terminal_pavilion() -> None:
    x, z = -15.4, 5.4
    box("TERMINAL_PLATFORM", (x, 0.10, z), (6.0, 0.20, 4.2), MATS["concrete"], 0.08)
    posts = []
    for dx in (-2.65, 2.65):
        for dz in (-1.70, 1.70):
            posts.append(((x + dx, 1.55, z + dz), (0.14, 3.1, 0.14)))
    combined_boxes("TERMINAL_CANOPY_POSTS", posts, MATS["steel"])
    box("TERMINAL_CANOPY", (x, 3.17, z), (6.35, 0.28, 4.55), MATS["aluminum"], 0.18)
    box("TERMINAL_CANOPY_INLAY", (x, 3.00, z - 0.15), (5.65, 0.05, 3.85), MATS["deck"], 0.05)
    box("TERMINAL_GLASS_WEST", (x - 2.74, 1.48, z), (0.06, 2.35, 3.18), MATS["glass"])
    box("TERMINAL_GLASS_NORTH", (x, 1.48, z + 1.73), (4.75, 2.35, 0.06), MATS["glass"])
    box("TERMINAL_SIGN_PANEL", (x, 2.35, z - 2.02), (4.25, 0.62, 0.08), MATS["signage"], 0.06)
    text_mesh("TERMINAL_SIGN_TEXT", "ARRIVAL", (x, 2.34, z - 2.075), 0.31, MATS["lamp"], "south")
    box("TERMINAL_TICKET_DESK", (x + 0.65, 0.73, z + 0.62), (2.2, 1.25, 0.72), MATS["deck"], 0.10)
    box("TERMINAL_TICKET_SCREEN", (x + 0.65, 1.05, z + 0.245), (1.55, 0.55, 0.045), MATS["glass_warm"], 0.025)


def harbor_kiosk() -> None:
    x, z = 11.3, 6.2
    cylinder("HARBOR_IMPRINT_BASE", (x, 0.12, z), 0.72, 0.24, MATS["brass"], 32)
    box("HARBOR_IMPRINT_COLUMN", (x, 1.05, z), (1.28, 1.72, 0.54), MATS["steel"], 0.15)
    box("HARBOR_IMPRINT_SCREEN", (x, 1.28, z - 0.286), (0.96, 0.88, 0.035), MATS["glass_warm"], 0.04)
    box("HARBOR_IMPRINT_HEADER", (x, 1.88, z - 0.29), (1.18, 0.24, 0.04), MATS["route"], 0.04)
    text_mesh("HARBOR_IMPRINT_TITLE", "MEMORY", (x, 1.88, z - 0.318), 0.13, MATS["lamp"], "south")
    cylinder("HARBOR_IMPRINT_BEACON", (x, 2.18, z), 0.12, 0.34, MATS["lamp"], 24)


def manhattan_gate() -> None:
    x, z = 15.0, 4.0
    box("MANHATTAN_GATE_LEFT", (x - 1.45, 1.58, z), (0.22, 3.16, 0.34), MATS["steel"], 0.065)
    box("MANHATTAN_GATE_RIGHT", (x + 1.45, 1.58, z), (0.22, 3.16, 0.34), MATS["steel"], 0.065)
    box("MANHATTAN_GATE_TOP", (x, 3.08, z), (3.15, 0.24, 0.34), MATS["brass"], 0.075)
    box("MANHATTAN_GATE_ROUTE", (x, 0.035, z), (2.45, 0.035, 2.15), MATS["route"], 0.06)
    box("MANHATTAN_GATE_SIGN_PANEL", (x, 2.75, z - 0.205), (2.42, 0.46, 0.08), MATS["signage"], 0.055)
    text_mesh("MANHATTAN_GATE_TEXT", "MIDTOWN", (x, 2.75, z - 0.258), 0.18, MATS["lamp"], "south")
    for side in (-1, 1):
        cylinder(f"MANHATTAN_GATE_LIGHT_{side}", (x + side * 1.45, 3.32, z), 0.10, 0.32, MATS["lamp"], 20)


def landward_terminal() -> None:
    """Close the distant landward hemisphere without entering the camera orbit."""
    terminal_z = 31.0
    facade_z = terminal_z - 1.13
    box("LANDWARD_TERMINAL_SHELL", (0.0, 3.2, terminal_z), (44.0, 6.4, 2.15), MATS["concrete"], 0.12)
    box("LANDWARD_TERMINAL_BASE", (0.0, 0.36, terminal_z - 1.21), (44.0, 0.72, 0.38), MATS["steel"], 0.05)
    box("LANDWARD_TERMINAL_CANOPY", (0.0, 2.66, terminal_z - 1.35), (42.5, 0.22, 2.25), MATS["aluminum"], 0.13)
    window_specs = []
    warm_specs = []
    frame_specs = []
    for index, x in enumerate((-15.8, -12.6, -9.4, -6.2, -3.0, 3.0, 6.2, 9.4, 12.6, 15.8)):
        target = warm_specs if index % 3 == 0 else window_specs
        target.append(((x, 4.10, facade_z), (2.45, 1.55, 0.08)))
        frame_specs.extend([
            ((x, 4.92, facade_z - 0.06), (2.68, 0.09, 0.12)),
            ((x, 3.28, facade_z - 0.06), (2.68, 0.09, 0.12)),
            ((x - 1.30, 4.10, facade_z - 0.06), (0.09, 1.72, 0.12)),
            ((x + 1.30, 4.10, facade_z - 0.06), (0.09, 1.72, 0.12)),
        ])
    combined_boxes("LANDWARD_TERMINAL_WINDOWS", window_specs, MATS["glass"])
    combined_boxes("LANDWARD_TERMINAL_WINDOWS_WARM", warm_specs, MATS["glass_warm"])
    combined_boxes("LANDWARD_TERMINAL_WINDOW_FRAMES", frame_specs, MATS["steel"])
    for index, x in enumerate((-12.0, 0.0, 12.0)):
        box(f"LANDWARD_TERMINAL_DOOR_{index}", (x, 1.35, facade_z - 0.04), (2.25, 2.55, 0.10), MATS["glass_warm"], 0.05)
        box(f"LANDWARD_TERMINAL_DOOR_FRAME_{index}", (x, 2.67, facade_z - 0.08), (2.48, 0.11, 0.14), MATS["brass"], 0.03)
    box("LANDWARD_TERMINAL_TITLE_PANEL", (0.0, 5.65, facade_z - 0.03), (10.8, 0.54, 0.10), MATS["signage"], 0.08)
    text_mesh("LANDWARD_TERMINAL_TITLE", "NEW YORK HARBOR", (0.0, 5.65, facade_z - 0.10), 0.28, MATS["lamp"], "south")


# Playable deck and near water geometry.
box("walkable_ground", (0.0, -0.075, 3.9), (38.0, 0.15, 17.8), MATS["deck"], 0.025)
box("HARBOR_SEAWALL_CAP", (0.0, 0.10, -5.18), (38.0, 0.30, 0.62), MATS["concrete"], 0.08)
box("HARBOR_LANDWARD_CURB", (0.0, 0.08, 12.65), (38.0, 0.16, 0.38), MATS["concrete"], 0.04)
# The forecourt is visual depth beyond the playable/navmesh edge. It fills the
# landward camera hemisphere without silently extending the traversable area.
box("LANDWARD_FORECOURT_BASE", (0.0, -0.06, 21.25), (44.0, 0.12, 16.45), MATS["concrete"], 0.025)
box("LANDWARD_FORECOURT_ROAD", (0.0, 0.012, 23.85), (44.0, 0.025, 6.10), MATS["rubber"], 0.015)
box("LANDWARD_TERMINAL_APRON", (0.0, 0.018, 28.15), (44.0, 0.035, 2.45), MATS["concrete"], 0.025)
combined_boxes(
    "LANDWARD_FORECOURT_LANE_MARKINGS",
    [
        ((x, 0.030, z), (1.55, 0.018, 0.075))
        for z in (22.45, 25.20)
        for x in (-18.0, -14.0, -10.0, -6.0, -2.0, 2.0, 6.0, 10.0, 14.0, 18.0)
    ],
    MATS["aluminum"],
)
combined_boxes(
    "LANDWARD_FORECOURT_CURBS",
    [
        ((0.0, 0.09, 20.72), (44.0, 0.18, 0.24)),
        ((0.0, 0.09, 26.95), (44.0, 0.18, 0.24)),
    ],
    MATS["concrete"],
)
water_surface()

grooves = []
for index in range(22):
    z = -4.65 + index * 0.79
    grooves.append(((0.0, 0.008, z), (37.45, 0.012, 0.028)))
for x in (-12.6, -6.3, 0.0, 6.3, 12.6):
    grooves.append(((x, 0.011, 3.95), (0.035, 0.014, 17.1)))
combined_boxes("HARBOR_DECK_JOINERY", grooves, MATS["deck_groove"])

route_inlays = []
for index in range(8):
    route_inlays.append(((1.8 + index * 1.62, 0.025, 8.7 - index * 0.62), (1.08, 0.025, 0.075)))
combined_boxes("HARBOR_MANHATTAN_ROUTE_INLAYS", route_inlays, MATS["route"])

# Waterfront rail has an intentional ferry-berth opening.
rail_segments = [(-15.75, 6.45), (3.3, 25.1)]
for center_x, width in rail_segments:
    combined_boxes(
        f"WATERFRONT_RAIL_{center_x}",
        [
            ((center_x, 1.08, -5.02), (width, 0.075, 0.075)),
            ((center_x, 0.58, -5.02), (width, 0.055, 0.055)),
        ],
        MATS["aluminum"],
    )
for x in [value * 1.9 for value in range(-10, 11) if not -6.7 < value * 1.9 < -4.9]:
    cylinder(f"WATERFRONT_RAIL_POST_{x:.1f}", (x, 0.61, -5.02), 0.055, 1.22, MATS["steel"], 18)

for index, x in enumerate((-17.2, -13.4, -5.1, 1.3, 7.7, 13.8, 17.2)):
    bollard(f"MOORING_BOLLARD_{index}", x, -4.56)
rope_curve("FERRY_MOORING_ROPE_A", [(-12.4, 0.70, -4.62), (-12.0, 0.42, -6.2), (-12.1, 0.66, -7.25)], 0.035, MATS["rubber"])
rope_curve("FERRY_MOORING_ROPE_B", [(-5.2, 0.70, -4.62), (-5.5, 0.40, -6.25), (-5.9, 0.64, -7.2)], 0.035, MATS["rubber"])

for index, (x, z) in enumerate(((-17.0, 10.8), (-9.0, 10.8), (8.5, 10.8), (17.0, 10.8), (-3.0, -3.5), (7.0, -3.5), (17.0, -3.5))):
    lamp(f"HARBOR_LAMP_{index}", x, z)

bench("HARBOR_BENCH_WEST", -10.2, 8.0)
bench("HARBOR_BENCH_CENTER", -2.0, 8.0)
bench("HARBOR_BENCH_EAST", 5.3, 8.0)
bench("HARBOR_BENCH_WATER", 4.8, -2.7, 180.0)
for index, (x, z) in enumerate(((-7.0, 8.2), (2.0, 8.2), (8.0, 8.2), (17.4, 7.8))):
    planter(f"HARBOR_PLANTER_{index}", x, z)

terminal_pavilion()
ferry()
harbor_kiosk()
manhattan_gate()
landward_terminal()

# Small final-detail props: life-safety stations, bins, and a luggage trolley.
for index, x in enumerate((-2.3, 9.1)):
    cylinder(f"LIFE_RING_{index}_OUTER", (x, 1.26, -4.88), 0.36, 0.12, MATS["red"], 32)
    cylinder(f"LIFE_RING_{index}_INNER", (x, 1.26, -4.94), 0.18, 0.14, MATS["ferry_white"], 32)
    box(f"LIFE_RING_{index}_POST", (x, 0.72, -4.94), (0.10, 1.42, 0.10), MATS["steel"], 0.025)
for index, (x, z) in enumerate(((-6.1, 10.9), (6.1, 10.9), (18.0, 2.0))):
    cylinder(f"HARBOR_BIN_{index}", (x, 0.52, z), 0.34, 1.04, MATS["steel"], 28)
    cylinder(f"HARBOR_BIN_{index}_RIM", (x, 1.04, z), 0.38, 0.08, MATS["brass"], 28)
box("LUGGAGE_TROLLEY_DECK", (-11.8, 0.42, 2.0), (1.38, 0.18, 0.74), MATS["aluminum"], 0.08)
combined_boxes("LUGGAGE_TROLLEY_FRAME", [((-12.42, 1.02, 2.0), (0.08, 1.28, 0.70)), ((-11.8, 1.60, 2.0), (1.30, 0.08, 0.70))], MATS["steel"])
for index, (x, z) in enumerate(((-12.25, 1.72), (-11.35, 1.72), (-12.25, 2.28), (-11.35, 2.28))):
    cylinder(f"LUGGAGE_TROLLEY_WHEEL_{index}", (x, 0.18, z), 0.12, 0.10, MATS["rubber"], 20)

# Contract semantics and collision/navigation-compatible helper geometry.
collision_root = empty("collision_static", (0.0, 0.0, 0.0))
collision_specs = [
    ("collision_water_edge", (0.0, 0.72, -5.52), (38.0, 1.44, 0.56)),
    ("collision_ferry_berth", (-9.0, 0.72, -4.34), (6.4, 1.44, 1.35)),
    ("collision_terminal_pavilion", (-15.4, 1.60, 5.4), (6.15, 3.2, 4.25)),
    ("collision_landward_service", (-18.45, 1.25, 10.25), (1.0, 2.5, 4.7)),
    ("collision_landward_terminal", (0.0, 3.2, 31.0), (44.0, 6.4, 1.0)),
]
for name, location, dimensions in collision_specs:
    helper = box(name, location, dimensions, MATS["steel"], parent=collision_root)
    helper.display_type = "WIRE"
    helper.hide_render = True
    helper["helperType"] = "collision"

navmesh = box("navmesh", (0.0, 0.025, 3.9), (38.0, 0.025, 17.8), MATS["deck"])
navmesh.display_type = "WIRE"
navmesh.hide_render = True
navmesh["helperType"] = "navigation"
camera_bounds = box("camera_bounds", (0.0, 8.0, 3.9), (68.0, 16.0, 48.0), MATS["steel"])
camera_bounds.display_type = "WIRE"
camera_bounds.hide_render = True
camera_bounds["helperType"] = "camera_bounds"
player_spawn = empty("player_spawn", (0.0, 0.08, 9.0))
player_spawn["deterministic"] = True
interaction_harbor = empty("interaction_harbor_imprint", (11.3, 0.08, 6.2))
interaction_harbor["radiusMeters"] = 2.6
interaction_manhattan = empty("interaction_manhattan", (15.0, 0.08, 4.0))
interaction_manhattan["radiusMeters"] = 2.7

# The original LOCKED_FORMAL panorama is read without modification and wrapped
# around the playable southern hemisphere. It remains the exact locked image;
# the cyclorama only gives that image production-safe 3D coverage in the GLB.
if not LOCKED_PANORAMA.is_file():
    raise RuntimeError(f"Locked harbor panorama missing: {LOCKED_PANORAMA}")
panorama_image = bpy.data.images.load(str(LOCKED_PANORAMA), check_existing=True)
panorama_mat = bpy.data.materials.new("HARBOR_LOCKED_SKYLINE_MATERIAL")
panorama_mat.use_nodes = True
nodes = panorama_mat.node_tree.nodes
nodes.clear()
panorama_output = nodes.new("ShaderNodeOutputMaterial")
panorama_shader = nodes.new("ShaderNodeBsdfPrincipled")
panorama_texture = nodes.new("ShaderNodeTexImage")
panorama_texture.image = panorama_image
panorama_shader.inputs["Roughness"].default_value = 0.92
panorama_mat.node_tree.links.new(panorama_texture.outputs["Color"], panorama_shader.inputs["Base Color"])
panorama_emission = panorama_shader.inputs.get("Emission Color") or panorama_shader.inputs.get("Emission")
if panorama_emission:
    panorama_mat.node_tree.links.new(panorama_texture.outputs["Color"], panorama_emission)
panorama_strength = panorama_shader.inputs.get("Emission Strength")
if panorama_strength:
    panorama_strength.default_value = 0.34
panorama_mat.node_tree.links.new(panorama_shader.outputs["BSDF"], panorama_output.inputs["Surface"])
panorama_mat["lockedFormalDependency"] = True
arc_segments = 64
arc_radius = 42.0
arc_start = math.radians(-110.0)
arc_end = math.radians(110.0)
arc_vertices: list[tuple[float, float, float]] = []
for index in range(arc_segments + 1):
    angle = arc_start + (arc_end - arc_start) * index / arc_segments
    x = arc_radius * math.sin(angle)
    z = -arc_radius * math.cos(angle)
    arc_vertices.extend([(x, -0.85, z), (x, 24.8, z)])
arc_faces = []
for index in range(arc_segments):
    lower = index * 2
    arc_faces.append((lower, lower + 2, lower + 3, lower + 1))
panorama = mesh_object("HARBOR_LOCKED_SKYLINE_CYCLORAMA", arc_vertices, arc_faces, panorama_mat)
while panorama.data.uv_layers:
    panorama.data.uv_layers.remove(panorama.data.uv_layers[0])
uv_layer = panorama.data.uv_layers.new(name="HARBOR_PANORAMA_UV")
for polygon in panorama.data.polygons:
    for loop_index in polygon.loop_indices:
        vertex_index = panorama.data.loops[loop_index].vertex_index
        arc_index = vertex_index // 2
        uv_layer.data[loop_index].uv = (arc_index / arc_segments, 1.0 if vertex_index % 2 else 0.0)
panorama["lockedFormalDependency"] = True
panorama["sourceHashAuthority"] = "ASSET_REGISTRY.harborPanorama.sha256"


def aim_at(obj: bpy.types.Object, target: Vector) -> None:
    obj.rotation_euler = (target - obj.location).to_track_quat("-Z", "Y").to_euler()


sun_data = bpy.data.lights.new("STAGE4D_HARBOR_SUN", "SUN")
sun_data.energy = 2.0
sun_data.color = (1.0, 0.54, 0.24)
sun_data.angle = math.radians(12.0)
sun = bpy.data.objects.new("STAGE4D_HARBOR_SUN", sun_data)
bpy.context.collection.objects.link(sun)
sun.rotation_euler = (math.radians(38), math.radians(-18), math.radians(-58))
sun["sourceOnly"] = True

for index, (position, target, energy, size, color) in enumerate([
    ((-14.0, 9.0, 7.0), (-7.0, 1.0, 2.0), 850.0, 7.0, (1.0, 0.50, 0.25)),
    ((13.0, 7.0, 8.0), (9.0, 1.0, 3.0), 700.0, 6.0, (1.0, 0.62, 0.35)),
    ((0.0, 8.0, -10.0), (0.0, 0.0, 2.0), 520.0, 8.0, (0.28, 0.48, 0.75)),
    ((0.0, 7.0, 15.5), (0.0, 3.0, 31.0), 920.0, 9.0, (1.0, 0.48, 0.24)),
]):
    data = bpy.data.lights.new(f"STAGE4D_HARBOR_AREA_{index}", "AREA")
    data.energy = energy
    data.shape = "DISK"
    data.size = size
    data.color = color
    light = bpy.data.objects.new(f"STAGE4D_HARBOR_AREA_{index}", data)
    bpy.context.collection.objects.link(light)
    light.location = game_world(*position)
    aim_at(light, game_world(*target))
    light["sourceOnly"] = True

camera_data = bpy.data.cameras.new("STAGE4D_HARBOR_EVIDENCE_CAMERA")
camera_data.lens = 34
camera_data.sensor_width = 36
camera = bpy.data.objects.new("STAGE4D_HARBOR_EVIDENCE_CAMERA", camera_data)
bpy.context.collection.objects.link(camera)
scene.camera = camera
camera["sourceOnly"] = True

for obj in root.children_recursive:
    if obj.type == "MESH":
        for polygon in obj.data.polygons:
            polygon.use_smooth = obj.name.startswith(("HARBOR_WATER", "FERRY_SCULPTED", "HARBOR_PLANTER", "MOORING_BOLLARD"))

bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE_BLEND))

renderable_meshes = [obj for obj in root.children_recursive if obj.type == "MESH" and not obj.hide_render]
triangles = sum(sum(max(0, len(poly.vertices) - 2) for poly in obj.data.polygons) for obj in renderable_meshes)
images = {
    node.image
    for mat in bpy.data.materials
    if mat.use_nodes and mat.node_tree
    for node in mat.node_tree.nodes
    if node.type == "TEX_IMAGE" and node.image
}
report = {
    "tool": "STAGE_4D_HARBOR_SOURCE_BUILD",
    "source": str(SOURCE_BLEND),
    "assetStatus": root["assetStatus"],
    "renderableMeshes": len(renderable_meshes),
    "triangles": triangles,
    "materials": len({material for obj in renderable_meshes for material in obj.data.materials if material}),
    "textures": len(images),
    "semanticNodes": [
        "DAY1_HARBOR_ROOT",
        "walkable_ground",
        "collision_static",
        "player_spawn",
        "camera_bounds",
        "navmesh",
        "interaction_harbor_imprint",
        "interaction_manhattan",
    ],
    "lockedPanoramaModified": False,
}
print(json.dumps(report, indent=2))
