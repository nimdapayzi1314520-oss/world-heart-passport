"""Author the Stage 4B original New York world-kit / Times Square candidate.

This is a production source builder, not a proxy generator.  It creates an
editable Blender scene with reusable architectural modules, fictional signage,
street furniture, final textured PBR materials, and the semantic helpers needed
by the M3.5 runtime contract.  The output remains FORMAL_CANDIDATE until visual,
gameplay, collision, navigation, camera, and performance acceptance are complete.
"""
from __future__ import annotations

import json
import math
import os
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
SOURCE_DIR = PROJECT_ROOT / "assets/3d/source/scenes/times_square_day1"
TEXTURE_DIR = SOURCE_DIR / "textures"
SOURCE_BLEND = SOURCE_DIR / "times_square_day1_source.blend"
TEXTURE_DIR.mkdir(parents=True, exist_ok=True)

random.seed(35104)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.unit_settings.scale_length = 1.0
scene.render.engine = "BLENDER_EEVEE"
scene.render.resolution_x = 1280
scene.render.resolution_y = 720
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.film_transparent = False
scene.render.image_settings.color_mode = "RGBA"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = 1.05
if scene.world is None:
    scene.world = bpy.data.worlds.new("STAGE4_NIGHT_WORLD")
scene.world.color = (0.006, 0.012, 0.026)
scene.world.use_nodes = True
world_background = scene.world.node_tree.nodes.get("Background")
if world_background:
    world_background.inputs["Color"].default_value = (0.012, 0.028, 0.065, 1.0)
    world_background.inputs["Strength"].default_value = 0.34


def game_local(x: float, y: float, z: float) -> tuple[float, float, float]:
    """Game x/y/z to local Blender x/y/z under the 180-degree semantic root."""
    return (-x, z, y)


def game_world(x: float, y: float, z: float) -> Vector:
    """Game x/y/z to rendered Blender world coordinates."""
    return Vector((x, -z, y))


def srgb_channel(value: float) -> float:
    return value / 12.92 if value <= 0.04045 else ((value + 0.055) / 1.055) ** 2.4


def make_texture(name: str, base: tuple[float, float, float], pattern: str, seed: int, size: int = 256) -> bpy.types.Image:
    path = TEXTURE_DIR / f"{name.lower()}.png"
    rng = random.Random(seed)
    pixels: list[float] = []
    for py in range(size):
        for px in range(size):
            nx = px / max(1, size - 1)
            ny = py / max(1, size - 1)
            noise = rng.uniform(-1.0, 1.0)
            value = 1.0
            if pattern == "asphalt":
                value = 0.82 + noise * 0.12
                if rng.random() < 0.006:
                    value += 0.25
            elif pattern == "concrete":
                value = 0.91 + noise * 0.055
                if px % 64 in (0, 1) or py % 64 in (0, 1):
                    value *= 0.72
            elif pattern == "brick":
                row = py // 18
                shifted = (px + (row % 2) * 24) % 48
                mortar = py % 18 < 2 or shifted < 2
                value = 0.36 if mortar else 0.88 + noise * 0.06
            elif pattern == "glass":
                band = 0.82 + 0.14 * math.sin((nx * 5.0 + ny * 1.7) * math.pi)
                value = band + noise * 0.025
            elif pattern == "metal":
                value = 0.90 + noise * 0.035 + 0.035 * math.sin(nx * 36.0)
            elif pattern == "wood":
                value = 0.85 + 0.08 * math.sin((nx * 15.0 + noise) * math.pi)
            elif pattern == "fabric":
                value = 0.88 + 0.035 * math.sin(px * 0.8) * math.sin(py * 0.8) + noise * 0.025
            elif pattern == "foliage":
                value = 0.78 + noise * 0.16 + 0.08 * math.sin(nx * 31.0 + ny * 17.0)
            elif pattern == "paint":
                value = 0.93 + noise * 0.025
            elif pattern == "billboard":
                diagonal = ((px + py * 2) // max(8, size // 7)) % 2
                value = (0.83 if diagonal else 1.05) + noise * 0.015
            rgb = [max(0.0, min(1.0, component * value)) for component in base]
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
    mat.node_tree.links.new(shader.outputs["BSDF"], output.inputs["Surface"])
    mat["textureSource"] = "PROJECT_AUTHORED_GENERATIVE_TEXTURE"
    if pattern not in {"glass", "paint", "billboard"}:
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.16
        bump.inputs["Distance"].default_value = 0.07
        mat.node_tree.links.new(texture.outputs["Color"], bump.inputs["Height"])
        mat.node_tree.links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    mat["formalStage"] = "STAGE_4B"
    return mat


MATS = {
    "asphalt": material("NY_ASPHALT", (0.055, 0.068, 0.082), "asphalt", 10, 0.92),
    "sidewalk": material("NY_SIDEWALK_STONE", (0.31, 0.33, 0.34), "concrete", 11, 0.86),
    "curb": material("NY_CURB", (0.43, 0.44, 0.43), "concrete", 12, 0.82),
    "brick_navy": material("NY_BRICK_NAVY", (0.075, 0.105, 0.15), "brick", 13, 0.76),
    "brick_burgundy": material("NY_BRICK_BURGUNDY", (0.22, 0.055, 0.055), "brick", 14, 0.78),
    "stone": material("NY_ARCHITECTURAL_STONE", (0.28, 0.28, 0.27), "concrete", 15, 0.72),
    "stone_warm": material("NY_WARM_STONE", (0.41, 0.32, 0.23), "concrete", 16, 0.68),
    "glass_blue": material("NY_GLASS_BLUE", (0.045, 0.13, 0.20), "glass", 17, 0.28, 0.18),
    "glass_gold": material("NY_GLASS_GOLD", (0.42, 0.25, 0.085), "glass", 18, 0.32, 0.12, 0.55),
    "glass_smoke": material("NY_GLASS_SMOKE", (0.018, 0.032, 0.052), "glass", 34, 0.24, 0.22),
    "interior_warm": material("NY_INTERIOR_WARM", (0.66, 0.24, 0.055), "glass", 35, 0.36, 0.04, 0.78),
    "interior_cool": material("NY_INTERIOR_COOL", (0.08, 0.26, 0.42), "glass", 36, 0.32, 0.08, 0.72),
    "metal": material("NY_GRAPHITE_METAL", (0.045, 0.052, 0.065), "metal", 19, 0.34, 0.72),
    "brass": material("NY_WARM_BRASS", (0.48, 0.28, 0.085), "metal", 20, 0.30, 0.76),
    "wood": material("NY_WALNUT", (0.22, 0.075, 0.035), "wood", 21, 0.63),
    "paint_ivory": material("NY_PAINT_IVORY", (0.72, 0.68, 0.57), "paint", 22, 0.58),
    "paint_burgundy": material("NY_PAINT_BURGUNDY", (0.34, 0.035, 0.065), "paint", 23, 0.51),
    "taxi": material("NY_TAXI_AMBER", (0.82, 0.43, 0.035), "paint", 24, 0.32, 0.12),
    "rubber": material("NY_RUBBER", (0.018, 0.021, 0.025), "fabric", 25, 0.91),
    "foliage": material("NY_PLANT_FOLIAGE", (0.055, 0.18, 0.095), "foliage", 26, 0.84),
    "neon_gold": material("NY_NEON_GOLD", (0.92, 0.48, 0.10), "paint", 27, 0.34, 0.05, 4.5),
    "neon_rose": material("NY_NEON_ROSE", (0.78, 0.07, 0.24), "paint", 28, 0.32, 0.03, 4.0),
    "neon_blue": material("NY_NEON_BLUE", (0.07, 0.35, 0.66), "paint", 29, 0.31, 0.05, 4.2),
    "billboard_teal": material("NY_BILLBOARD_TEAL", (0.025, 0.30, 0.32), "billboard", 30, 0.42, 0.02, 1.5, 512),
    "billboard_wine": material("NY_BILLBOARD_WINE", (0.36, 0.025, 0.085), "billboard", 31, 0.42, 0.02, 1.4, 512),
    "billboard_navy": material("NY_BILLBOARD_NAVY", (0.025, 0.07, 0.20), "billboard", 32, 0.42, 0.02, 1.3, 512),
    "crosswalk": material("NY_CROSSWALK", (0.63, 0.62, 0.55), "paint", 33, 0.74),
    "tile": material("NY_SUBWAY_TILE", (0.48, 0.51, 0.50), "concrete", 37, 0.58),
    "pavement_dark": material("NY_PAVEMENT_DARK", (0.11, 0.12, 0.13), "concrete", 38, 0.88),
}


root = bpy.data.objects.new("M3_5_TIMES_SQUARE_ROOT", None)
bpy.context.collection.objects.link(root)
root.rotation_euler[2] = math.pi
root["assetStatus"] = "FORMAL_CANDIDATE"
root["formalAssetReady"] = False
root["unitMeters"] = 1.0
root["authoredForward"] = "-Z_GLTF"
root["productionStage"] = "STAGE_4B_WORLD_KIT"


def assign_material(obj: bpy.types.Object, mat: bpy.types.Material) -> None:
    obj.data.materials.clear()
    obj.data.materials.append(mat)


def box(
    name: str,
    location: tuple[float, float, float],
    dimensions: tuple[float, float, float],
    mat: bpy.types.Material,
    bevel: float = 0.0,
    parent: bpy.types.Object = root,
) -> bpy.types.Object:
    bpy.ops.mesh.primitive_cube_add(location=game_local(*location))
    obj = bpy.context.object
    obj.name = name
    obj.parent = parent
    obj.dimensions = (dimensions[0], dimensions[2], dimensions[1])
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    assign_material(obj, mat)
    if bevel > 0:
        modifier = obj.modifiers.new("Architectural edge", "BEVEL")
        modifier.width = bevel
        modifier.segments = 3
        modifier.limit_method = "ANGLE"
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=modifier.name)
    obj["assetStatus"] = "FORMAL_CANDIDATE"
    return obj


def cylinder(
    name: str,
    location: tuple[float, float, float],
    radius: float,
    depth: float,
    mat: bpy.types.Material,
    vertices: int = 20,
    rotation: tuple[float, float, float] = (0.0, 0.0, 0.0),
    parent: bpy.types.Object = root,
) -> bpy.types.Object:
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=game_local(*location), rotation=rotation)
    obj = bpy.context.object
    obj.name = name
    obj.parent = parent
    assign_material(obj, mat)
    obj["assetStatus"] = "FORMAL_CANDIDATE"
    return obj


def sphere(name: str, location: tuple[float, float, float], scale: tuple[float, float, float], mat: bpy.types.Material) -> bpy.types.Object:
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1.0, location=game_local(*location))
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


def combined_boxes(name: str, boxes: list[tuple[tuple[float, float, float], tuple[float, float, float]]], mat: bpy.types.Material) -> bpy.types.Object:
    vertices: list[tuple[float, float, float]] = []
    faces: list[tuple[int, int, int, int]] = []
    base_faces = ((0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (4, 0, 3, 7))
    for location, dimensions in boxes:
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
    obj.parent = root
    assign_material(obj, mat)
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
    obj.data.extrude = 0.025
    obj.data.bevel_depth = 0.006
    obj.data.bevel_resolution = 2
    if facing == "south":
        obj.rotation_euler = (math.radians(90), 0, math.pi)
    elif facing == "north":
        # The semantic root already contributes a 180-degree Z rotation.
        # Keep the glyph's vertical axis upright while reversing its surface
        # normal, so north-facing copy is not read from the mirrored back face.
        obj.rotation_euler = (math.radians(90), 0, 0)
    elif facing == "east":
        obj.rotation_euler = (math.radians(90), 0, math.radians(-90))
    else:
        obj.rotation_euler = (math.radians(90), 0, math.radians(90))
    obj.parent = root
    assign_material(obj, mat)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    obj["assetStatus"] = "FORMAL_CANDIDATE"
    return obj


def facade_windows_x(name: str, x: float, z: float, width: float, depth: float, height: float, side: int, glass: bpy.types.Material) -> None:
    surface_x = x + side * (width / 2 + 0.035)
    panes = {"base": [], "warm": [], "cool": [], "smoke": []}
    frames = []
    columns = max(2, int(depth // 2.15))
    floors = max(3, int((height - 4.2) // 2.35))
    step_z = depth / columns
    variation_seed = sum(ord(char) for char in name)
    for column in range(columns):
        pz = z - depth / 2 + step_z * (column + 0.5)
        for floor in range(floors):
            py = 4.35 + floor * 2.25
            if py + 1.25 >= height:
                continue
            pane_w = step_z * 0.63
            variation = (variation_seed + column * 7 + floor * 3) % 13
            pane_set = "warm" if variation in (0, 6) else "cool" if variation == 3 else "smoke" if variation in (5, 9, 12) else "base"
            panes[pane_set].append(((surface_x, py, pz), (0.07, 1.28, pane_w)))
            frames.extend([
                ((surface_x + side * 0.035, py + 0.72, pz), (0.09, 0.08, pane_w + 0.15)),
                ((surface_x + side * 0.035, py - 0.72, pz), (0.09, 0.08, pane_w + 0.15)),
                ((surface_x + side * 0.035, py, pz - pane_w / 2 - 0.055), (0.09, 1.52, 0.07)),
                ((surface_x + side * 0.035, py, pz + pane_w / 2 + 0.055), (0.09, 1.52, 0.07)),
                ((surface_x + side * 0.045, py, pz), (0.08, 1.42, 0.045)),
                ((surface_x + side * 0.045, py, pz), (0.08, 0.045, pane_w)),
            ])
    pane_materials = {
        "base": glass,
        "warm": MATS["interior_warm"],
        "cool": MATS["interior_cool"],
        "smoke": MATS["glass_smoke"],
    }
    for tone, tone_panes in panes.items():
        if tone_panes:
            combined_boxes(f"{name}_WINDOW_GLASS_{tone.upper()}", tone_panes, pane_materials[tone])
    combined_boxes(f"{name}_WINDOW_FRAMES", frames, MATS["metal"])


def facade_windows_z(name: str, x: float, z: float, width: float, depth: float, height: float, front: int, glass: bpy.types.Material) -> None:
    surface_z = z + front * (depth / 2 + 0.035)
    panes = {"base": [], "warm": [], "cool": [], "smoke": []}
    frames = []
    columns = max(3, int(width // 2.25))
    floors = max(3, int((height - 4.2) // 2.35))
    step_x = width / columns
    variation_seed = sum(ord(char) for char in name)
    for column in range(columns):
        px = x - width / 2 + step_x * (column + 0.5)
        for floor in range(floors):
            py = 4.35 + floor * 2.25
            if py + 1.25 >= height:
                continue
            pane_w = step_x * 0.64
            variation = (variation_seed + column * 5 + floor * 3) % 13
            pane_set = "warm" if variation in (0, 7) else "cool" if variation == 4 else "smoke" if variation in (2, 9, 12) else "base"
            panes[pane_set].append(((px, py, surface_z), (pane_w, 1.28, 0.07)))
            frames.extend([
                ((px, py + 0.72, surface_z + front * 0.035), (pane_w + 0.15, 0.08, 0.09)),
                ((px, py - 0.72, surface_z + front * 0.035), (pane_w + 0.15, 0.08, 0.09)),
                ((px - pane_w / 2 - 0.055, py, surface_z + front * 0.035), (0.07, 1.52, 0.09)),
                ((px + pane_w / 2 + 0.055, py, surface_z + front * 0.035), (0.07, 1.52, 0.09)),
                ((px, py, surface_z + front * 0.045), (0.045, 1.42, 0.08)),
                ((px, py, surface_z + front * 0.045), (pane_w, 0.045, 0.08)),
            ])
    pane_materials = {
        "base": glass,
        "warm": MATS["interior_warm"],
        "cool": MATS["interior_cool"],
        "smoke": MATS["glass_smoke"],
    }
    for tone, tone_panes in panes.items():
        if tone_panes:
            combined_boxes(f"{name}_WINDOW_GLASS_{tone.upper()}", tone_panes, pane_materials[tone])
    combined_boxes(f"{name}_WINDOW_FRAMES", frames, MATS["metal"])


def facade_fire_escape(name: str, surface_x: float, side: int, z: float, depth: float, height: float) -> None:
    platforms = []
    rails = []
    levels = [level for level in (8.4, 14.0, 19.6, 25.2) if level < height - 3.0]
    escape_z = z + depth * 0.18
    for level_index, level in enumerate(levels):
        platform_z = escape_z + (0.28 if level_index % 2 else -0.28)
        platforms.append(((surface_x + side * 0.43, level, platform_z), (0.78, 0.12, 2.55)))
        for post_z in (-1.08, -0.36, 0.36, 1.08):
            rails.append(((surface_x + side * 0.82, level + 0.62, platform_z + post_z), (0.07, 1.18, 0.07)))
        rails.extend([
            ((surface_x + side * 0.82, level + 1.18, platform_z), (0.07, 0.07, 2.30)),
            ((surface_x + side * 0.82, level + 0.64, platform_z), (0.07, 0.06, 2.30)),
        ])
        if level_index:
            ladder_mid = (levels[level_index - 1] + level) / 2
            ladder_height = level - levels[level_index - 1]
            for ladder_z in (-0.48, 0.48):
                rails.append(((surface_x + side * 0.84, ladder_mid, platform_z + ladder_z), (0.06, ladder_height, 0.06)))
            for rung_index in range(1, 10):
                rung_y = levels[level_index - 1] + ladder_height * rung_index / 10
                rails.append(((surface_x + side * 0.85, rung_y, platform_z), (0.06, 0.05, 1.02)))
    if platforms:
        combined_boxes(f"{name}_FIRE_ESCAPE_PLATFORMS", platforms, MATS["pavement_dark"])
        combined_boxes(f"{name}_FIRE_ESCAPE_RAILS", rails, MATS["metal"])


def side_building(name: str, x: float, z: float, width: float, depth: float, height: float, shell: bpy.types.Material, glass: bpy.types.Material, accent: bpy.types.Material) -> None:
    side = 1 if x < 0 else -1
    box(f"{name}_MASS", (x, height / 2, z), (width, height, depth), shell, 0.14)
    box(f"{name}_PLINTH", (x + side * 0.16, 1.55, z), (width + 0.18, 3.1, depth + 0.15), MATS["stone"], 0.08)
    box(f"{name}_CORNICE", (x + side * 0.13, height - 0.65, z), (width + 0.25, 0.34, depth + 0.28), accent, 0.04)
    box(f"{name}_ROOFTOP", (x, height + 1.0, z + depth * 0.08), (width * 0.58, 2.0, depth * 0.55), MATS["metal"], 0.12)
    facade_windows_x(name, x, z, width, depth, height, side, glass)
    surface_x = x + side * (width / 2 + 0.11)
    facade_bands = [
        ((surface_x + side * 0.07, band_y, z), (0.16, 0.16, depth + 0.24))
        for band_y in range(4, int(height - 2), 7)
    ]
    facade_piers = [
        ((surface_x + side * 0.08, (height + 3.5) / 2, z - depth / 2 + depth * (index + 1) / 5), (0.18, height - 3.5, 0.16))
        for index in range(4)
    ]
    combined_boxes(f"{name}_FACADE_BANDS", facade_bands, MATS["stone_warm"])
    combined_boxes(f"{name}_FACADE_PIERS", facade_piers, MATS["metal"])
    storefronts = max(2, int(depth // 3.0))
    storefront_frames = []
    for index in range(storefronts):
        pz = z - depth / 2 + depth * (index + 0.5) / storefronts
        bay_width = depth / storefronts * 0.72
        box(f"{name}_STOREFRONT_{index:02d}", (surface_x, 1.5, pz), (0.18, 2.35, depth / storefronts * 0.72), glass, 0.035)
        box(f"{name}_AWNING_{index:02d}", (surface_x + side * 0.24, 2.68, pz), (0.62, 0.12, depth / storefronts * 0.78), accent, 0.025)
        storefront_frames.extend([
            ((surface_x + side * 0.12, 0.35, pz), (0.22, 0.10, bay_width + 0.12)),
            ((surface_x + side * 0.12, 2.62, pz), (0.22, 0.10, bay_width + 0.12)),
            ((surface_x + side * 0.12, 1.5, pz - bay_width / 2), (0.22, 2.35, 0.08)),
            ((surface_x + side * 0.12, 1.5, pz + bay_width / 2), (0.22, 2.35, 0.08)),
            ((surface_x + side * 0.14, 1.5, pz), (0.22, 2.24, 0.065)),
        ])
    combined_boxes(f"{name}_STOREFRONT_FRAMES", storefront_frames, MATS["brass"])
    blade_y = min(height - 4.0, 7.4)
    blade_z = z - depth * 0.27
    box(f"{name}_VERTICAL_BLADE_FRAME", (surface_x + side * 0.24, blade_y, blade_z), (0.42, 3.35, 1.16), MATS["metal"], 0.06)
    box(f"{name}_VERTICAL_BLADE_INLAY", (surface_x + side * 0.46, blade_y, blade_z), (0.08, 2.86, 0.82), accent, 0.035)
    combined_boxes(f"{name}_VERTICAL_BLADE_GRAPHIC", [
        ((surface_x + side * 0.51, blade_y + 0.65, blade_z), (0.055, 0.10, 0.52)),
        ((surface_x + side * 0.51, blade_y, blade_z), (0.055, 0.10, 0.52)),
        ((surface_x + side * 0.51, blade_y - 0.65, blade_z), (0.055, 0.10, 0.52)),
    ], MATS["paint_ivory"])
    for rooftop_index, offset in enumerate((-0.24, 0.24)):
        box(f"{name}_ROOF_UNIT_{rooftop_index}", (x + offset * width, height + 2.15, z + depth * 0.08), (width * 0.20, 0.62, depth * 0.20), MATS["pavement_dark"], 0.06)
    if any(token in name for token in ("HOTEL", "GALLERY", "LOFT")):
        facade_fire_escape(name, surface_x, side, z, depth, height)


def north_building(name: str, x: float, z: float, width: float, depth: float, height: float, shell: bpy.types.Material, glass: bpy.types.Material, accent: bpy.types.Material) -> None:
    front = 1
    box(f"{name}_MASS", (x, height / 2, z), (width, height, depth), shell, 0.16)
    box(f"{name}_PLINTH", (x, 1.6, z + depth / 2 + 0.12), (width + 0.2, 3.2, 0.35), MATS["stone_warm"], 0.08)
    box(f"{name}_CROWN", (x, height - 0.8, z), (width + 0.35, 0.45, depth + 0.25), accent, 0.05)
    facade_windows_z(name, x, z, width, depth, height, front, glass)
    surface_z = z + depth / 2 + 0.12
    facade_bands = [
        ((x, band_y, surface_z), (width + 0.20, 0.16, 0.18))
        for band_y in range(4, int(height - 2), 7)
    ]
    facade_piers = [
        ((x - width / 2 + width * (index + 1) / 5, (height + 3.5) / 2, surface_z + 0.02), (0.16, height - 3.5, 0.20))
        for index in range(4)
    ]
    combined_boxes(f"{name}_FACADE_BANDS", facade_bands, MATS["stone_warm"])
    combined_boxes(f"{name}_FACADE_PIERS", facade_piers, MATS["metal"])
    box(f"{name}_ENTRY_GLASS", (x, 1.75, z + depth / 2 + 0.23), (3.4, 2.8, 0.18), MATS["interior_warm"], 0.04)
    combined_boxes(f"{name}_ENTRY_FRAME", [
        ((x, 3.20, z + depth / 2 + 0.34), (3.85, 0.14, 0.22)),
        ((x - 1.82, 1.75, z + depth / 2 + 0.34), (0.14, 3.0, 0.22)),
        ((x + 1.82, 1.75, z + depth / 2 + 0.34), (0.14, 3.0, 0.22)),
        ((x, 1.75, z + depth / 2 + 0.35), (0.10, 2.75, 0.24)),
    ], MATS["brass"])
    box(f"{name}_ROOF_SETBACK", (x, height + 1.15, z), (width * 0.58, 2.3, depth * 0.62), MATS["pavement_dark"], 0.12)


# Walkable authored surface and streetscape layering.
box("walkable_ground", (0, -0.08, 3), (50, 0.16, 46), MATS["sidewalk"])
box("NY_STREET_ASPHALT", (0, 0.015, 2.5), (11.6, 0.055, 45), MATS["asphalt"])
box("NY_WEST_SIDEWALK", (-10.5, 0.07, 3), (9.2, 0.14, 45), MATS["sidewalk"])
box("NY_EAST_SIDEWALK", (10.5, 0.07, 3), (9.2, 0.14, 45), MATS["sidewalk"])
box("NY_NORTH_PLAZA", (0, 0.075, -8.5), (12.0, 0.15, 8.0), MATS["stone_warm"])
box("NY_WEST_CURB", (-5.95, 0.16, 3), (0.32, 0.32, 45), MATS["curb"], 0.03)
box("NY_EAST_CURB", (5.95, 0.16, 3), (0.32, 0.32, 45), MATS["curb"], 0.03)

crosswalk_boxes = []
for index in range(-6, 7):
    crosswalk_boxes.append(((index * 0.82, 0.075, 7.0), (0.54, 0.035, 4.8)))
combined_boxes("NY_FORMAL_CROSSWALK", crosswalk_boxes, MATS["crosswalk"])
combined_boxes("NY_LANE_MARKINGS", [((-2.7, 0.055, z), (0.12, 0.02, 2.2)) for z in range(-15, 23, 4)] + [((2.7, 0.055, z), (0.12, 0.02, 2.2)) for z in range(-15, 23, 4)], MATS["crosswalk"])
sidewalk_joints = []
for joint_z in range(-16, 24, 4):
    sidewalk_joints.extend([
        ((-10.5, 0.148, joint_z), (8.8, 0.012, 0.045)),
        ((10.5, 0.148, joint_z), (8.8, 0.012, 0.045)),
    ])
for joint_x in (-4.0, 0.0, 4.0):
    sidewalk_joints.append(((joint_x, 0.158, -8.5), (0.045, 0.014, 7.8)))
combined_boxes("NY_SIDEWALK_JOINTS", sidewalk_joints, MATS["pavement_dark"])
combined_boxes("NY_ROAD_REPAIR_INLAYS", [
    ((-2.15, 0.052, -1.0), (1.45, 0.016, 4.8)),
    ((2.35, 0.052, 15.8), (1.10, 0.016, 3.6)),
    ((0.35, 0.052, -12.8), (2.0, 0.016, 1.3)),
], MATS["pavement_dark"])
combined_boxes("NY_CURB_DRAINS", [
    ((-5.72, 0.20, -2.0), (0.36, 0.04, 1.15)),
    ((5.72, 0.20, 11.0), (0.36, 0.04, 1.15)),
], MATS["metal"])

# Reusable architectural family.
side_building("NY_WEST_ATELIER", -18.0, -8.5, 10.0, 10.5, 29.0, MATS["brick_navy"], MATS["glass_gold"], MATS["brass"])
side_building("NY_WEST_HOTEL", -18.8, 3.0, 8.4, 11.5, 38.0, MATS["brick_burgundy"], MATS["glass_blue"], MATS["neon_gold"])
side_building("NY_WEST_MIDRISE", -18.2, 15.0, 9.8, 10.2, 25.0, MATS["stone"], MATS["glass_blue"], MATS["paint_burgundy"])
side_building("NY_EAST_GALLERY", 18.0, -8.0, 10.2, 11.0, 33.0, MATS["stone_warm"], MATS["glass_blue"], MATS["neon_rose"])
side_building("NY_EAST_TOWER", 18.9, 4.0, 8.1, 11.8, 42.0, MATS["brick_navy"], MATS["glass_gold"], MATS["neon_blue"])
side_building("NY_EAST_LOFT", 18.1, 16.0, 9.8, 9.8, 27.0, MATS["brick_burgundy"], MATS["glass_blue"], MATS["brass"])
north_building("NY_NORTH_HEARTLINE", 0.0, -18.0, 17.0, 7.2, 35.0, MATS["brick_navy"], MATS["glass_gold"], MATS["neon_gold"])
north_building("NY_NORTH_WEST", -13.5, -19.0, 9.5, 7.0, 29.0, MATS["stone"], MATS["glass_blue"], MATS["paint_burgundy"])
north_building("NY_NORTH_EAST", 13.5, -19.0, 9.5, 7.0, 31.0, MATS["brick_burgundy"], MATS["glass_blue"], MATS["neon_blue"])

# Hero fictional billboards and layered signage.
box("NY_HERO_BILLBOARD_BACK", (0, 18.5, -14.25), (13.6, 8.0, 0.28), MATS["billboard_wine"], 0.08)
box("NY_HERO_BILLBOARD_INSET", (0, 18.5, -14.05), (12.5, 6.9, 0.10), MATS["billboard_navy"], 0.04)
text_mesh("NY_HERO_TEXT_HEARTLINE", "HEARTLINE", (0, 20.0, -13.94), 1.35, MATS["neon_gold"], "south")
text_mesh("NY_HERO_TEXT_ARRIVE", "ARRIVE CURIOUS", (0, 17.3, -13.93), 0.54, MATS["paint_ivory"], "south")
box("NY_EAST_BILLBOARD", (12.9, 13.0, -13.85), (7.2, 5.0, 0.22), MATS["billboard_teal"], 0.06)
text_mesh("NY_EAST_TEXT", "CITY / 01", (12.9, 13.2, -13.70), 0.72, MATS["neon_gold"], "south")
box("NY_WEST_BILLBOARD", (-12.9, 13.5, -13.85), (7.2, 5.5, 0.22), MATS["billboard_wine"], 0.06)
text_mesh("NY_WEST_TEXT", "MIDTOWN NIGHTS", (-12.9, 13.6, -13.70), 0.52, MATS["paint_ivory"], "south")

# Heartline Hotel arrival frontage gives the Davis encounter a purposeful
# architectural backdrop without obstructing the canonical staging anchors.
box("NY_HEARTLINE_LOBBY_GLOW", (0, 1.72, -13.94), (6.7, 2.95, 0.10), MATS["interior_warm"], 0.035)
combined_boxes("NY_HEARTLINE_LOBBY_FRAME", [
    ((0, 3.25, -13.78), (7.15, 0.16, 0.20)),
    ((-3.48, 1.72, -13.78), (0.16, 3.1, 0.20)),
    ((3.48, 1.72, -13.78), (0.16, 3.1, 0.20)),
    ((-1.18, 1.72, -13.77), (0.12, 2.9, 0.22)),
    ((1.18, 1.72, -13.77), (0.12, 2.9, 0.22)),
], MATS["brass"])
box("NY_HEARTLINE_MARQUEE", (0, 3.42, -12.86), (7.4, 0.24, 2.12), MATS["paint_burgundy"], 0.08)
box("NY_HEARTLINE_MARQUEE_INLAY", (0, 3.28, -12.72), (6.65, 0.10, 1.72), MATS["brass"], 0.04)
text_mesh("NY_HEARTLINE_HOTEL_TEXT", "HEARTLINE HOTEL", (0, 4.10, -13.66), 0.43, MATS["paint_ivory"], "south")
for column_x in (-3.25, 3.25):
    cylinder(f"NY_HEARTLINE_COLUMN_{column_x}", (column_x, 1.68, -12.70), 0.13, 3.25, MATS["brass"], 20)
for sconce_x in (-4.3, 4.3):
    box(f"NY_HEARTLINE_SCONCE_BASE_{sconce_x}", (sconce_x, 2.45, -13.70), (0.22, 0.72, 0.18), MATS["metal"], 0.04)
    sphere(f"NY_HEARTLINE_SCONCE_LIGHT_{sconce_x}", (sconce_x, 2.45, -13.55), (0.16, 0.28, 0.12), MATS["neon_gold"])


def lamp(name: str, x: float, z: float) -> None:
    cylinder(f"{name}_POLE", (x, 2.2, z), 0.095, 4.4, MATS["metal"], 16)
    box(f"{name}_ARM", (x + (0.32 if x < 0 else -0.32), 4.25, z), (0.72, 0.09, 0.09), MATS["metal"], 0.025)
    sphere(f"{name}_LAMP", (x + (0.64 if x < 0 else -0.64), 4.16, z), (0.19, 0.16, 0.19), MATS["neon_gold"])


for index, z in enumerate((-11.0, -4.0, 4.0, 12.0, 19.0)):
    lamp(f"NY_WEST_LAMP_{index:02d}", -7.3, z)
    lamp(f"NY_EAST_LAMP_{index:02d}", 7.3, z)


def planter(name: str, x: float, z: float) -> None:
    box(f"{name}_BASE", (x, 0.42, z), (1.25, 0.72, 1.25), MATS["stone_warm"], 0.10)
    sphere(f"{name}_PLANT_A", (x - 0.24, 1.15, z), (0.54, 0.82, 0.54), MATS["foliage"])
    sphere(f"{name}_PLANT_B", (x + 0.28, 1.05, z + 0.15), (0.50, 0.67, 0.50), MATS["foliage"])


for index, (x, z) in enumerate(((-7.8, -8.0), (7.8, -8.0), (-7.8, 8.7), (7.8, 13.0), (-8.0, 17.0))):
    planter(f"NY_PLANTER_{index:02d}", x, z)


def bench(name: str, x: float, z: float, yaw: float = 0.0) -> None:
    parent = empty(name, (x, 0, z))
    parent.rotation_euler[2] = yaw
    for index, height in enumerate((0.55, 0.78, 1.01)):
        child = box(f"{name}_SLAT_{index}", (x, height, z), (2.2, 0.14, 0.18), MATS["wood"], 0.025)
        child.parent = parent
        child.location = game_local(0, height, 0)
    for offset in (-0.78, 0.78):
        child = box(f"{name}_LEG_{offset}", (x + offset, 0.32, z), (0.12, 0.64, 0.55), MATS["metal"], 0.02)
        child.parent = parent
        child.location = game_local(offset, 0.32, 0)


bench("NY_BENCH_WEST", -9.4, -5.2)
bench("NY_BENCH_EAST", 9.3, 5.0)

# Formal city-coordinate kiosk used by the existing Day 1 interaction.
box("NY_CITY_COORDINATE_KIOSK_BODY", (7.2, 1.18, 9.0), (1.05, 2.20, 0.52), MATS["metal"], 0.09)
box("NY_CITY_COORDINATE_KIOSK_SCREEN", (7.2, 1.42, 8.70), (0.76, 1.18, 0.055), MATS["billboard_teal"], 0.025)
text_mesh("NY_CITY_COORDINATE_LABEL", "CITY 01", (7.2, 1.68, 8.64), 0.18, MATS["neon_gold"], "north")
box("NY_CITY_COORDINATE_SHELF", (7.2, 0.72, 8.61), (0.88, 0.08, 0.52), MATS["brass"], 0.025)

# Subway transition module.
box("NY_SUBWAY_STAIR_VOID", (9.8, -0.05, -2.2), (4.4, 0.06, 6.0), MATS["asphalt"], 0.08)
box("NY_SUBWAY_WEST_CHEEK", (7.92, 0.58, -2.2), (0.28, 1.08, 6.15), MATS["tile"], 0.04)
box("NY_SUBWAY_EAST_CHEEK", (11.68, 0.58, -2.2), (0.28, 1.08, 6.15), MATS["tile"], 0.04)
combined_boxes("NY_SUBWAY_TILE_CAPS", [
    ((7.92, 1.15, -2.2), (0.36, 0.11, 6.22)),
    ((11.68, 1.15, -2.2), (0.36, 0.11, 6.22)),
], MATS["brass"])
for step in range(8):
    box(f"NY_SUBWAY_STEP_{step:02d}", (9.8, 0.25 - step * 0.025, -0.1 - step * 0.44), (3.1, 0.10, 0.44), MATS["stone"], 0.02)
combined_boxes("NY_SUBWAY_STEP_NOSINGS", [
    ((9.8, 0.305 - step * 0.025, 0.10 - step * 0.44), (2.92, 0.035, 0.075))
    for step in range(8)
], MATS["brass"])
for side in (-1, 1):
    x = 9.8 + side * 1.72
    cylinder(f"NY_SUBWAY_RAIL_{side}_A", (x, 1.05, -2.2), 0.045, 5.6, MATS["brass"], 14, (math.radians(90), 0, 0))
    for z in (-4.5, -2.2, 0.1):
        cylinder(f"NY_SUBWAY_POST_{side}_{z}", (x, 0.78, z), 0.055, 1.45, MATS["brass"], 14)
box("NY_SUBWAY_SIGN", (12.75, 2.25, 0.45), (3.2, 0.82, 0.18), MATS["billboard_navy"], 0.08)
text_mesh("NY_SUBWAY_TEXT", "MIDTOWN LINE", (12.75, 2.28, 0.56), 0.31, MATS["paint_ivory"], "south")
for support_x in (11.55, 13.95):
    cylinder(f"NY_SUBWAY_SIGN_SUPPORT_{support_x}", (support_x, 1.45, 0.42), 0.055, 1.45, MATS["metal"], 16)
box("NY_SUBWAY_ENTRY_LIGHT", (9.8, 1.30, -4.72), (2.7, 0.10, 0.16), MATS["neon_gold"], 0.025)


def taxi(name: str, x: float, z: float, yaw: float) -> None:
    # Keep final export transforms explicit. Earlier hierarchy experiments made
    # wheel offsets inherit the semantic-root rotation twice after glTF export.
    box(f"{name}_LOWER", (x, 0.48, z), (1.85, 0.52, 4.15), MATS["taxi"], 0.18)
    box(f"{name}_HOOD", (x, 0.75, z - 1.36), (1.72, 0.24, 1.18), MATS["taxi"], 0.14)
    box(f"{name}_CABIN", (x, 1.12, z + 0.15), (1.58, 0.72, 1.85), MATS["glass_blue"], 0.22)
    box(f"{name}_ROOF", (x, 1.49, z + 0.15), (1.48, 0.12, 1.76), MATS["taxi"], 0.09)
    box(f"{name}_ROOF_LIGHT", (x, 1.68, z + 0.10), (0.58, 0.20, 0.38), MATS["neon_gold"], 0.07)
    box(f"{name}_FRONT_BUMPER", (x, 0.38, z - 2.10), (1.78, 0.15, 0.16), MATS["metal"], 0.04)
    box(f"{name}_REAR_BUMPER", (x, 0.38, z + 2.10), (1.78, 0.15, 0.16), MATS["metal"], 0.04)
    for light_x in (-0.55, 0.55):
        box(f"{name}_HEADLIGHT_{light_x}", (x + light_x, 0.68, z - 2.09), (0.34, 0.20, 0.08), MATS["paint_ivory"], 0.035)
        box(f"{name}_TAILLIGHT_{light_x}", (x + light_x, 0.66, z + 2.09), (0.30, 0.18, 0.08), MATS["neon_rose"], 0.035)
    combined_boxes(f"{name}_BODY_SEAMS", [
        ((x - 0.935, 0.82, z + 0.15), (0.035, 0.055, 1.72)),
        ((x + 0.935, 0.82, z + 0.15), (0.035, 0.055, 1.72)),
        ((x, 1.13, z - 0.82), (1.44, 0.045, 0.035)),
        ((x, 1.13, z + 1.02), (1.44, 0.045, 0.035)),
    ], MATS["metal"])
    for wheel_x in (-0.94, 0.94):
        for wheel_z in (-1.30, 1.30):
            cylinder(f"{name}_WHEEL_{wheel_x}_{wheel_z}", (x + wheel_x, 0.43, z + wheel_z), 0.38, 0.26, MATS["rubber"], 24, (0, math.radians(90), 0))
            cylinder(f"{name}_HUB_{wheel_x}_{wheel_z}", (x + wheel_x + (0.145 if wheel_x > 0 else -0.145), 0.43, z + wheel_z), 0.19, 0.05, MATS["brass"], 20, (0, math.radians(90), 0))


taxi("NY_TAXI_FORMAL_WEST", -4.65, 1.8, math.radians(2.0))
taxi("NY_TAXI_FORMAL_EAST", 4.65, 13.0, math.radians(178.0))

# Newsstand / café frontage modules.
box("NY_NEWSSTAND_BODY", (-9.4, 1.25, 12.5), (3.5, 2.4, 2.3), MATS["wood"], 0.10)
box("NY_NEWSSTAND_ROOF", (-9.4, 2.56, 12.5), (3.9, 0.20, 2.7), MATS["paint_burgundy"], 0.08)
box("NY_NEWSSTAND_FRONT", (-9.4, 1.45, 11.30), (2.8, 1.35, 0.08), MATS["billboard_navy"], 0.03)
text_mesh("NY_NEWSSTAND_TEXT", "CITY NOTES", (-9.4, 2.12, 11.23), 0.34, MATS["neon_gold"], "south")
box("NY_CAFE_INTERIOR_SHADOW", (-12.91, 1.55, -1.0), (0.08, 2.58, 5.18), MATS["glass_smoke"], 0.02)
combined_boxes("NY_CAFE_FRONT_GLAZING", [
    ((-12.73, 1.86, -2.75), (0.18, 1.82, 1.42)),
    ((-12.73, 1.86, -1.05), (0.18, 1.82, 1.42)),
    ((-12.73, 1.86, 0.65), (0.18, 1.82, 1.42)),
], MATS["interior_warm"])
box("NY_CAFE_CANOPY", (-12.45, 3.05, -1.0), (0.95, 0.14, 5.6), MATS["paint_burgundy"], 0.04)
combined_boxes("NY_CAFE_FRONT_FRAME", [
    ((-12.60, 0.20, -1.0), (0.22, 0.12, 5.45)),
    ((-12.60, 2.90, -1.0), (0.22, 0.12, 5.45)),
    ((-12.60, 1.55, -3.62), (0.22, 2.75, 0.10)),
    ((-12.60, 1.55, 1.62), (0.22, 2.75, 0.10)),
    ((-12.59, 1.55, -1.90), (0.24, 2.68, 0.10)),
    ((-12.59, 1.55, -0.18), (0.24, 2.68, 0.10)),
], MATS["brass"])
combined_boxes("NY_CAFE_LOWER_PANELS", [
    ((-12.54, 0.55, -2.75), (0.12, 0.74, 1.48)),
    ((-12.54, 0.55, -1.05), (0.12, 0.74, 1.48)),
    ((-12.54, 0.55, 0.65), (0.12, 0.74, 1.48)),
], MATS["wood"])
combined_boxes("NY_CAFE_INTERIOR_SHELVES", [
    ((-12.48, 1.30, -2.75), (0.10, 0.07, 1.08)),
    ((-12.48, 1.30, -1.05), (0.10, 0.07, 1.08)),
    ((-12.48, 1.30, 0.65), (0.10, 0.07, 1.08)),
    ((-12.48, 1.92, -2.75), (0.10, 0.07, 1.08)),
    ((-12.48, 1.92, -1.05), (0.10, 0.07, 1.08)),
    ((-12.48, 1.92, 0.65), (0.10, 0.07, 1.08)),
], MATS["wood"])
for pendant_index, pendant_z in enumerate((-2.75, -1.05, 0.65)):
    cylinder(f"NY_CAFE_PENDANT_STEM_{pendant_index}", (-12.46, 2.38, pendant_z), 0.025, 0.52, MATS["metal"], 12)
    sphere(f"NY_CAFE_PENDANT_LIGHT_{pendant_index}", (-12.44, 2.12, pendant_z), (0.11, 0.14, 0.11), MATS["neon_gold"])


def street_bin(name: str, x: float, z: float) -> None:
    cylinder(f"{name}_BODY", (x, 0.52, z), 0.34, 0.92, MATS["metal"], 20)
    cylinder(f"{name}_RIM", (x, 1.00, z), 0.38, 0.09, MATS["brass"], 20)
    box(f"{name}_BADGE", (x, 0.62, z - 0.34), (0.26, 0.38, 0.035), MATS["paint_ivory"], 0.025)


for index, (x, z) in enumerate(((-8.4, 1.2), (8.6, 6.0), (-8.5, 15.2))):
    street_bin(f"NY_STREET_BIN_{index:02d}", x, z)


def cafe_table(name: str, x: float, z: float) -> None:
    cylinder(f"{name}_TOP", (x, 0.92, z), 0.46, 0.09, MATS["wood"], 28)
    cylinder(f"{name}_PEDESTAL", (x, 0.46, z), 0.075, 0.84, MATS["brass"], 18)
    cylinder(f"{name}_BASE", (x, 0.08, z), 0.28, 0.08, MATS["metal"], 24)


for table_index, table_z in enumerate((-2.4, -0.5, 1.4)):
    cafe_table(f"NY_CAFE_TABLE_{table_index:02d}", -9.25, table_z)

combined_boxes("NY_BIKE_RACKS", [
    ((8.9, 0.58, 14.5), (0.10, 1.05, 1.20)),
    ((9.7, 0.58, 14.5), (0.10, 1.05, 1.20)),
    ((10.5, 0.58, 14.5), (0.10, 1.05, 1.20)),
    ((9.7, 1.08, 14.5), (1.70, 0.08, 1.20)),
], MATS["metal"])
box("NY_POSTER_CASE", (8.75, 1.18, -9.6), (1.05, 2.12, 0.20), MATS["billboard_wine"], 0.07)
box("NY_POSTER_CASE_FRAME", (8.75, 1.18, -9.46), (1.22, 2.30, 0.08), MATS["brass"], 0.05)
box("NY_POSTER_CASE_ART", (8.75, 1.18, -9.40), (0.90, 1.82, 0.04), MATS["billboard_teal"], 0.02)

# Traffic signals, bollards, and fire hydrants establish street scale.
for index, (x, z) in enumerate(((-6.5, 5.0), (6.5, 5.0), (-6.5, 9.0), (6.5, 9.0))):
    cylinder(f"NY_SIGNAL_{index}_POST", (x, 1.75, z), 0.075, 3.5, MATS["metal"], 16)
    box(f"NY_SIGNAL_{index}_HEAD", (x, 3.35, z), (0.42, 0.92, 0.42), MATS["metal"], 0.06)
    sphere(f"NY_SIGNAL_{index}_LIGHT", (x, 3.48, z - 0.22), (0.11, 0.11, 0.07), MATS["neon_rose"] if index % 2 else MATS["neon_gold"])
for index, x in enumerate((-4.9, -3.6, -2.3, 2.3, 3.6, 4.9)):
    cylinder(f"NY_PLAZA_BOLLARD_{index:02d}", (x, 0.48, -10.8), 0.105, 0.92, MATS["brass"], 18)
cylinder("NY_HYDRANT_WEST_BODY", (-7.8, 0.42, 3.5), 0.20, 0.68, MATS["paint_burgundy"], 20)
cylinder("NY_HYDRANT_WEST_CAP", (-7.8, 0.82, 3.5), 0.27, 0.16, MATS["brass"], 20)

# Contract semantics and collision/navigation-compatible helper geometry.
collision_root = empty("collision_static", (0, 0, 0))
collision_specs = [
    ("collision_west_buildings", (-18.2, 12.0, 3.0), (10.8, 24.0, 45.0)),
    ("collision_east_buildings", (18.2, 12.0, 3.0), (10.8, 24.0, 45.0)),
    ("collision_north_buildings", (0.0, 12.0, -18.0), (28.0, 24.0, 7.5)),
    ("collision_subway_opening", (9.8, 0.5, -2.2), (4.8, 1.0, 6.4)),
]
for name, location, dimensions in collision_specs:
    helper_obj = box(name, location, dimensions, MATS["metal"], 0.0, collision_root)
    helper_obj.display_type = "WIRE"
    helper_obj.hide_render = True
    helper_obj["helperType"] = "collision"

# The walkable strip must include the authored City 01 kiosk at x=7.2 while
# remaining inside the major east/west building collision volumes.
navmesh = box("navmesh", (0, 0.025, 3.0), (17.0, 0.025, 31.0), MATS["sidewalk"])
navmesh.display_type = "WIRE"
navmesh.hide_render = True
navmesh["helperType"] = "navigation"
# Cover the complete navigation footprint plus the existing 14m orbit-camera
# radius.  The Stage 4A bounds only enclosed the player target, allowing the
# actual camera eye to leave the intended play space at spawn.
camera_bounds = box("camera_bounds", (0, 8.0, 3.0), (48.0, 16.0, 64.0), MATS["metal"])
camera_bounds.display_type = "WIRE"
camera_bounds.hide_render = True
camera_bounds["helperType"] = "camera_bounds"
player_spawn = empty("player_spawn", (0, 0.08, 16.0))
player_spawn["deterministic"] = True
davis_anchor = empty("davis_anchor", (-1.5, 0.08, -7.2))
interaction_davis = empty("interaction_davis", (-1.5, 0.08, -4.8))
interaction_davis["radiusMeters"] = 2.9
cylinder("NY_DAVIS_FILMING_RING", (-1.5, 0.185, -7.2), 0.86, 0.035, MATS["brass"], 40)
cylinder("NY_DAVIS_FILMING_INLAY", (-1.5, 0.205, -7.2), 0.61, 0.038, MATS["brick_navy"], 40)

# Source-only evidence lighting and cameras are not parented to the formal root.
def aim_at(obj: bpy.types.Object, target: Vector) -> None:
    obj.rotation_euler = (target - obj.location).to_track_quat("-Z", "Y").to_euler()


def area_light(name: str, location: tuple[float, float, float], target: tuple[float, float, float], energy: float, color: tuple[float, float, float], size: float) -> None:
    data = bpy.data.lights.new(name, "AREA")
    data.energy = energy
    data.color = color
    data.shape = "DISK"
    data.size = size
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.location = game_world(*location)
    aim_at(obj, game_world(*target))
    obj["sourceOnly"] = True


area_light("STAGE4_KEY", (0, 24, 10), (0, 0, 1), 3600, (1.0, 0.67, 0.43), 11)
area_light("STAGE4_FILL", (-18, 15, 2), (0, 3, 2), 2800, (0.30, 0.49, 0.80), 9)
area_light("STAGE4_RIM", (18, 17, -9), (0, 5, -5), 3200, (0.68, 0.30, 0.43), 8)
area_light("STAGE4_STREET", (0, 11, -10), (0, 0, -4), 2500, (0.95, 0.68, 0.38), 7)

sun_data = bpy.data.lights.new("STAGE4_MOON_KEY", "SUN")
sun_data.energy = 1.15
sun_data.color = (0.32, 0.48, 0.78)
sun_data.angle = math.radians(18)
sun_object = bpy.data.objects.new("STAGE4_MOON_KEY", sun_data)
bpy.context.collection.objects.link(sun_object)
sun_object.rotation_euler = (math.radians(28), math.radians(-18), math.radians(-32))
sun_object["sourceOnly"] = True

for index, (x, z, energy, color) in enumerate((
    (-5.0, 8.0, 720.0, (1.0, 0.48, 0.25)),
    (5.0, 1.0, 620.0, (0.30, 0.48, 1.0)),
    (0.0, -8.0, 760.0, (1.0, 0.32, 0.28)),
)):
    data = bpy.data.lights.new(f"STAGE4_PRACTICAL_{index}", "POINT")
    data.energy = energy
    data.color = color
    data.shadow_soft_size = 4.0
    obj = bpy.data.objects.new(f"STAGE4_PRACTICAL_{index}", data)
    bpy.context.collection.objects.link(obj)
    obj.location = game_world(x, 5.5, z)
    obj["sourceOnly"] = True

camera_data = bpy.data.cameras.new("STAGE4_EVIDENCE_CAMERA")
camera_data.lens = 35
camera_data.sensor_width = 36
camera = bpy.data.objects.new("STAGE4_EVIDENCE_CAMERA", camera_data)
bpy.context.collection.objects.link(camera)
scene.camera = camera
camera["sourceOnly"] = True

for obj in root.children_recursive:
    if obj.type == "MESH":
        for polygon in obj.data.polygons:
            polygon.use_smooth = False

bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE_BLEND))

renderable_meshes = [obj for obj in root.children_recursive if obj.type == "MESH" and not obj.hide_render]
triangles = sum(sum(max(0, len(poly.vertices) - 2) for poly in obj.data.polygons) for obj in renderable_meshes)
images = {node.image for mat in bpy.data.materials if mat.use_nodes and mat.node_tree for node in mat.node_tree.nodes if node.type == "TEX_IMAGE" and node.image}
report = {
    "tool": "STAGE_4B_TIMES_SQUARE_SOURCE_BUILD",
    "source": str(SOURCE_BLEND),
    "assetStatus": root["assetStatus"],
    "renderableMeshes": len(renderable_meshes),
    "triangles": triangles,
    "materials": len(bpy.data.materials),
    "textures": len(images),
    "semanticNodes": ["M3_5_TIMES_SQUARE_ROOT", "walkable_ground", "collision_static", "player_spawn", "davis_anchor", "camera_bounds", "interaction_davis", "navmesh"],
}
print(json.dumps(report, indent=2))
