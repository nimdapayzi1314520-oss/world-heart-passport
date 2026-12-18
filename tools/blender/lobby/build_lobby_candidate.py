"""Author the Stage 4F Heartline Hotel Lobby formal environment candidate.

This is an editable production-source builder, not a DEV_PROXY generator.  It
authors a complete double-height hotel reception in real geometry with a
project-owned PBR material family.  The byte-locked lobby image is used only as
an identity reference and is never imported, re-encoded, or used as walkable
geometry.  The output remains FORMAL_CANDIDATE until clean re-import,
fixed-view visual review, Babylon runtime, interaction, collision, camera,
save/flow and exact-hash promotion gates all pass.
"""
from __future__ import annotations

import hashlib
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
SOURCE_DIR = PROJECT_ROOT / "assets/3d/source/scenes/heartline_lobby"
TEXTURE_DIR = SOURCE_DIR / "textures"
SOURCE_BLEND = SOURCE_DIR / "heartline_lobby_source.blend"
LOCKED_REFERENCE = PROJECT_ROOT / "assets/environment/heartline_hotel_lobby_v1.png"
EXPECTED_REFERENCE_HASH = "2a21ee6cbdcc7e90e0b99a2bf341e9bba3df306b1f81545e9fc3905a23ecbe32"
TEXTURE_DIR.mkdir(parents=True, exist_ok=True)

if not LOCKED_REFERENCE.is_file():
    raise RuntimeError("Locked Heartline lobby identity reference is missing")
reference_hash = hashlib.sha256(LOCKED_REFERENCE.read_bytes()).hexdigest()
if reference_hash != EXPECTED_REFERENCE_HASH:
    raise RuntimeError(f"Locked Heartline lobby reference hash drifted: {reference_hash}")

random.seed(41206)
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
scene.view_settings.exposure = 0.84
if scene.world is None:
    scene.world = bpy.data.worlds.new("STAGE4F_HEARTLINE_LOBBY_WORLD")
scene.world.use_nodes = True
world_background = scene.world.node_tree.nodes.get("Background")
if world_background:
    world_background.inputs["Color"].default_value = (0.008, 0.014, 0.030, 1.0)
    world_background.inputs["Strength"].default_value = 0.28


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
            if pattern == "marble":
                vein = abs(math.sin(nx * 17.0 + ny * 9.0 + math.sin(ny * 21.0) * 1.4 + noise * 0.55))
                hairline = 0.72 if vein > 0.965 else 1.0
                cloud = 0.96 + 0.055 * math.sin(nx * 5.0 + ny * 7.0)
                value = (0.92 + noise * 0.025) * cloud * hairline
            elif pattern == "black_marble":
                vein = abs(math.sin(nx * 13.0 - ny * 16.0 + math.sin(nx * 18.0)))
                value = 0.82 + noise * 0.04 + (0.28 if vein > 0.955 else 0.0)
            elif pattern == "walnut":
                grain = math.sin((nx * 24.0 + math.sin(ny * 18.0) * 0.8 + noise * 0.45) * math.pi)
                pore = 0.86 if rng.random() < 0.012 else 1.0
                value = (0.80 + grain * 0.10 + noise * 0.030) * pore
            elif pattern == "brass":
                brushed = math.sin(nx * 170.0) * 0.020
                value = 0.91 + brushed + noise * 0.020
            elif pattern == "velvet":
                nap = math.sin(px * 0.67) * math.sin(py * 0.71)
                value = 0.84 + nap * 0.055 + noise * 0.030
            elif pattern == "leather":
                pebble = math.sin(nx * 121.0 + noise) * math.sin(ny * 113.0 - noise)
                value = 0.86 + pebble * 0.045 + noise * 0.035
            elif pattern == "plaster":
                value = 0.91 + noise * 0.045 + 0.018 * math.sin(nx * 31.0 + ny * 19.0)
            elif pattern == "glass":
                value = 0.74 + 0.13 * math.sin(nx * 5.0 + ny * 2.3) + noise * 0.018
                tint = (0.78, 0.90, 1.10)
            elif pattern == "rug":
                border = nx < 0.08 or nx > 0.92 or ny < 0.09 or ny > 0.91
                lattice = 0.90 + 0.055 * math.sin((nx + ny) * 54.0) * math.sin((nx - ny) * 47.0)
                value = (0.72 if border else lattice) + noise * 0.025
                tint = (1.08, 0.84 if border else 1.0, 0.56 if border else 0.88)
            elif pattern == "foliage":
                value = 0.72 + noise * 0.17 + 0.08 * math.sin(nx * 29.0 + ny * 23.0)
            elif pattern == "shade":
                pleat = 0.82 + 0.15 * abs(math.sin(nx * 31.0 * math.pi))
                value = pleat + noise * 0.014
            elif pattern == "city":
                col = int(nx * 22)
                row = int(ny * 18)
                lit = ((col * 17 + row * 13 + seed) % 7) < 3
                mullion = px % max(4, size // 22) in (0, 1) or py % max(4, size // 18) in (0, 1)
                value = 0.17 if mullion else (1.35 if lit else 0.34)
                tint = (1.18 if lit else 0.55, 0.83 if lit else 0.72, 0.45 if lit else 1.08)
            elif pattern == "art":
                fan = abs(math.sin(math.atan2(ny - 0.52, nx - 0.5) * 9.0))
                ring = 0.5 + 0.5 * math.cos(math.hypot(nx - 0.5, ny - 0.52) * 50.0)
                value = 0.72 + fan * 0.20 + ring * 0.08 + noise * 0.018
            elif pattern == "light":
                value = 0.92 + 0.08 * abs(math.sin(nx * 12.0 * math.pi)) + noise * 0.010
            elif pattern == "stone":
                aggregate = 0.88 + noise * 0.07
                speck = 1.15 if rng.random() < 0.010 else 1.0
                value = aggregate * speck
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
    if pattern == "glass":
        shader.inputs["Alpha"].default_value = 0.22
        transmission = shader.inputs.get("Transmission Weight") or shader.inputs.get("Transmission")
        if transmission:
            transmission.default_value = 0.26
        if hasattr(mat, "surface_render_method"):
            mat.surface_render_method = "DITHERED"
    if emission_strength > 0:
        emission_input = shader.inputs.get("Emission Color") or shader.inputs.get("Emission")
        if emission_input:
            mat.node_tree.links.new(texture.outputs["Color"], emission_input)
        strength_input = shader.inputs.get("Emission Strength")
        if strength_input:
            strength_input.default_value = emission_strength
    if pattern not in {"glass", "light", "city"}:
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.10 if pattern in {"marble", "black_marble", "brass"} else 0.16
        bump.inputs["Distance"].default_value = 0.030
        mat.node_tree.links.new(texture.outputs["Color"], bump.inputs["Height"])
        mat.node_tree.links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    mat.node_tree.links.new(shader.outputs["BSDF"], output.inputs["Surface"])
    mat["textureSource"] = "PROJECT_AUTHORED_ALGORITHMIC_TEXTURE"
    mat["formalStage"] = "STAGE_4F_HEARTLINE_LOBBY"
    return mat


MATS = {
    "marble": material("LOBBY_IVORY_MARBLE", (0.67, 0.57, 0.49), "marble", 601, 0.30, size=512),
    "black_marble": material("LOBBY_NOIR_MARBLE", (0.055, 0.046, 0.050), "black_marble", 602, 0.27, 0.08),
    "walnut": material("LOBBY_WALNUT", (0.24, 0.090, 0.045), "walnut", 603, 0.46, size=512),
    "walnut_dark": material("LOBBY_WALNUT_DARK", (0.075, 0.025, 0.020), "walnut", 604, 0.55),
    "brass": material("LOBBY_ANTIQUE_BRASS", (0.68, 0.38, 0.085), "brass", 605, 0.28, 0.82),
    "champagne": material("LOBBY_CHAMPAGNE_METAL", (0.47, 0.32, 0.19), "brass", 606, 0.23, 0.90),
    "navy": material("LOBBY_MIDNIGHT_VELVET", (0.018, 0.052, 0.13), "velvet", 607, 0.72),
    "blue": material("LOBBY_SAPPHIRE_VELVET", (0.025, 0.11, 0.24), "velvet", 608, 0.70),
    "leather": material("LOBBY_INK_LEATHER", (0.020, 0.030, 0.052), "leather", 609, 0.48),
    "plaster": material("LOBBY_WARM_PLASTER", (0.30, 0.235, 0.215), "plaster", 610, 0.80),
    "glass": material("LOBBY_NIGHT_GLASS", (0.025, 0.085, 0.16), "glass", 611, 0.16, 0.24),
    "rug": material("LOBBY_DECO_RUG", (0.035, 0.060, 0.14), "rug", 612, 0.86, size=512),
    "foliage": material("LOBBY_FOLIAGE", (0.025, 0.18, 0.090), "foliage", 613, 0.82),
    "shade": material("LOBBY_LINEN_SHADE", (0.72, 0.46, 0.22), "shade", 614, 0.64, 0.02, 1.4),
    "city": material("LOBBY_CITY_WINDOWS", (0.20, 0.31, 0.50), "city", 615, 0.32, 0.08, 2.0, size=512),
    "art": material("LOBBY_DECO_ART", (0.29, 0.16, 0.085), "art", 616, 0.44, 0.12),
    "light": material("LOBBY_WARM_LIGHT", (0.98, 0.58, 0.20), "light", 617, 0.34, 0.02, 5.2),
    "stone": material("LOBBY_DARK_STONE", (0.15, 0.13, 0.14), "stone", 618, 0.66),
}

root = bpy.data.objects.new("DAY1_HEARTLINE_LOBBY_ROOT", None)
bpy.context.collection.objects.link(root)
root.rotation_euler[2] = math.pi
root["assetStatus"] = "FORMAL_CANDIDATE"
root["formalAssetReady"] = False
root["candidateRole"] = "FORMAL_REVIEW_ONLY"
root["unitMeters"] = 1.0
root["authoredForward"] = "-Z_GLTF"
root["productionStage"] = "STAGE_4F_HEARTLINE_LOBBY_FORMAL"
root["identityAuthority"] = "M3.5B-REV2_COHERENT_HEARTLINE_HOTEL"
root["lockedVisualReference"] = "heartline_hotel_lobby_v1.png"
root["lockedVisualReferenceSha256"] = reference_hash
root["lockedReferenceEmbedded"] = False
root["bakedGameplayText"] = False


def assign_material(obj: bpy.types.Object, mat: bpy.types.Material) -> None:
    obj.data.materials.clear()
    obj.data.materials.append(mat)


def apply_bevel(obj: bpy.types.Object, width: float, segments: int = 2) -> None:
    if width <= 0:
        return
    modifier = obj.modifiers.new("Production edge", "BEVEL")
    modifier.width = width
    modifier.segments = segments
    modifier.limit_method = "ANGLE"
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=modifier.name)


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
    vertices: int = 32,
    parent: bpy.types.Object = root,
) -> bpy.types.Object:
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=game_local(*location))
    obj = bpy.context.object
    obj.name = name
    obj.parent = parent
    assign_material(obj, mat)
    apply_bevel(obj, min(radius * 0.10, 0.035), 2)
    obj["assetStatus"] = "FORMAL_CANDIDATE"
    return obj


def sphere(
    name: str,
    location: tuple[float, float, float],
    scale: tuple[float, float, float],
    mat: bpy.types.Material,
    parent: bpy.types.Object = root,
) -> bpy.types.Object:
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=1.0, location=game_local(*location))
    obj = bpy.context.object
    obj.name = name
    obj.parent = parent
    obj.scale = (scale[0], scale[2], scale[1])
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    assign_material(obj, mat)
    for polygon in obj.data.polygons:
        polygon.use_smooth = True
    obj["assetStatus"] = "FORMAL_CANDIDATE"
    return obj


def empty(name: str, location: tuple[float, float, float], parent: bpy.types.Object = root) -> bpy.types.Object:
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.location = game_local(*location)
    obj["semanticHelper"] = True
    return obj


def curve_tube(
    name: str,
    points: list[tuple[float, float, float]],
    radius: float,
    mat: bpy.types.Material,
    parent: bpy.types.Object = root,
) -> bpy.types.Object:
    curve_data = bpy.data.curves.new(f"{name}_CURVE", "CURVE")
    curve_data.dimensions = "3D"
    curve_data.bevel_depth = radius
    curve_data.bevel_resolution = 2
    curve_data.resolution_u = 10
    spline = curve_data.splines.new("BEZIER")
    spline.bezier_points.add(len(points) - 1)
    for point, coordinate in zip(spline.bezier_points, points):
        point.co = game_local(*coordinate)
        point.handle_left_type = "AUTO"
        point.handle_right_type = "AUTO"
    obj = bpy.data.objects.new(name, curve_data)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    assign_material(obj, mat)
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target="MESH")
    obj["assetStatus"] = "FORMAL_CANDIDATE"
    return obj


def lounge_chair(name: str, x: float, z: float, yaw: float) -> None:
    box(f"{name}_BASE", (x, 0.34, z), (1.24, 0.42, 1.12), MATS["navy"], 0.13, yaw)
    box(f"{name}_SEAT", (x, 0.65, z - 0.04), (1.05, 0.23, 0.86), MATS["blue"], 0.12, yaw)
    box(f"{name}_BACK", (x, 1.13, z + 0.41), (1.06, 0.86, 0.22), MATS["navy"], 0.11, yaw)
    for side in (-0.57, 0.57):
        box(f"{name}_ARM_{'L' if side < 0 else 'R'}", (x + side, 0.82, z), (0.16, 0.62, 0.92), MATS["navy"], 0.08, yaw)
    for dx in (-0.44, 0.44):
        cylinder(f"{name}_LEG_{dx:+.2f}", (x + dx, 0.16, z + 0.30), 0.035, 0.30, MATS["brass"], 16)


def sofa(name: str, x: float, z: float, width: float, yaw: float = 0.0) -> None:
    box(f"{name}_BASE", (x, 0.34, z), (width, 0.42, 1.08), MATS["navy"], 0.14, yaw)
    box(f"{name}_SEAT", (x, 0.68, z - 0.05), (width - 0.20, 0.28, 0.84), MATS["blue"], 0.13, yaw)
    box(f"{name}_BACK", (x, 1.17, z + 0.42), (width - 0.12, 0.92, 0.22), MATS["navy"], 0.11, yaw)
    for index, dx in enumerate((-width * 0.30, 0.0, width * 0.30)):
        box(f"{name}_CUSHION_{index}", (x + dx, 1.18, z + 0.28), (width * 0.24, 0.55, 0.18), MATS["blue"], 0.10, yaw)
    for side in (-width / 2 + 0.07, width / 2 - 0.07):
        box(f"{name}_ARM_{side:+.2f}", (x + side, 0.83, z), (0.18, 0.68, 0.94), MATS["navy"], 0.09, yaw)


def round_table(name: str, x: float, z: float, radius: float) -> None:
    cylinder(f"{name}_TOP", (x, 0.48, z), radius, 0.10, MATS["black_marble"], 48)
    cylinder(f"{name}_RIM", (x, 0.43, z), radius + 0.04, 0.055, MATS["brass"], 48)
    cylinder(f"{name}_STEM", (x, 0.25, z), 0.075, 0.42, MATS["brass"], 24)
    cylinder(f"{name}_FOOT", (x, 0.055, z), radius * 0.48, 0.08, MATS["black_marble"], 40)


def planter(name: str, x: float, z: float, height: float = 1.0, spread: float = 1.0) -> None:
    cylinder(f"{name}_POT", (x, height * 0.30, z), 0.46 * spread, height * 0.60, MATS["black_marble"], 40)
    cylinder(f"{name}_RIM", (x, height * 0.61, z), 0.51 * spread, 0.08, MATS["brass"], 40)
    cylinder(f"{name}_TRUNK", (x, height * 1.12, z), 0.07, height * 1.12, MATS["walnut"], 16)
    for index in range(12):
        angle = (index / 12.0) * math.tau
        ring = 0.26 + (index % 3) * 0.16
        sphere(
            f"{name}_LEAF_{index}",
            (x + math.cos(angle) * ring * spread, height * (1.30 + (index % 4) * 0.15), z + math.sin(angle) * ring * spread),
            (0.22 * spread, 0.60 * spread, 0.13 * spread),
            MATS["foliage"],
        )


def lamp(name: str, x: float, z: float, height: float = 1.2) -> None:
    cylinder(f"{name}_BASE", (x, 0.07, z), 0.19, 0.10, MATS["black_marble"], 32)
    cylinder(f"{name}_STEM", (x, height * 0.50, z), 0.025, height, MATS["brass"], 16)
    cylinder(f"{name}_SHADE", (x, height + 0.12, z), 0.23, 0.34, MATS["shade"], 32)
    cylinder(f"{name}_GLOW", (x, height + 0.11, z), 0.17, 0.26, MATS["light"], 24)


# Architectural shell and camera-safe entry gallery.
box("walkable_ground", (0.0, -0.075, 6.85), (24.0, 0.15, 30.3), MATS["marble"], 0.025)
box("HEARTLINE_LOBBY_DARK_PLINTH", (0.0, -0.16, 0.55), (24.4, 0.16, 17.6), MATS["black_marble"], 0.025)
box("HEARTLINE_MAIN_CEILING", (0.0, 7.55, 0.65), (23.9, 0.30, 17.0), MATS["plaster"], 0.04)
box("HEARTLINE_ENTRY_CEILING", (0.0, 4.35, 15.55), (23.9, 0.25, 12.8), MATS["plaster"], 0.04)
box("HEARTLINE_BACK_WALL", (0.0, 3.75, -7.80), (24.0, 7.5, 0.30), MATS["walnut_dark"], 0.03)
box("HEARTLINE_LEFT_WALL", (-11.85, 3.75, 6.85), (0.30, 7.5, 30.3), MATS["walnut_dark"], 0.03)
box("HEARTLINE_ENTRY_RIGHT_WALL", (11.85, 2.2, 15.55), (0.30, 4.4, 12.8), MATS["walnut_dark"], 0.03)

# Marble tile rhythm and brass inlays establish real floor scale.
for index, x in enumerate(range(-10, 11, 2)):
    box(f"LOBBY_FLOOR_INLAY_X_{index}", (float(x), 0.011, 2.2), (0.025, 0.018, 20.0), MATS["brass"], 0.006)
for index, z in enumerate((-6.0, -3.5, -1.0, 1.5, 4.0, 6.5, 9.0, 11.5)):
    box(f"LOBBY_FLOOR_INLAY_Z_{index}", (0.0, 0.012, z), (21.8, 0.018, 0.025), MATS["brass"], 0.006)
box("HEARTLINE_CENTRAL_RUNNER", (0.0, 0.035, 4.3), (3.8, 0.035, 7.3), MATS["rug"], 0.07)
box("HEARTLINE_LOUNGE_RUG", (7.35, 0.038, 3.55), (6.7, 0.035, 6.3), MATS["rug"], 0.08)

# Back wall deco paneling and full-height reception identity feature.
for index, x in enumerate((-10.2, -8.0, -5.8, -3.6, -1.4, 0.8, 3.0, 5.2, 7.4, 9.6)):
    box(f"BACK_WALL_PANEL_{index}", (x, 3.75, -7.58), (1.82, 6.70, 0.16), MATS["walnut"], 0.035)
    box(f"BACK_WALL_PANEL_TRIM_L_{index}", (x - 0.83, 3.75, -7.46), (0.035, 6.25, 0.04), MATS["brass"], 0.008)
    box(f"BACK_WALL_PANEL_TRIM_R_{index}", (x + 0.83, 3.75, -7.46), (0.035, 6.25, 0.04), MATS["brass"], 0.008)
    box(f"BACK_WALL_PANEL_TRIM_T_{index}", (x, 6.85, -7.46), (1.70, 0.035, 0.04), MATS["brass"], 0.008)

box("HEARTLINE_RECEPTION_ART_PANEL", (-3.65, 4.25, -7.30), (6.7, 5.4, 0.20), MATS["black_marble"], 0.055)
for index in range(17):
    angle = math.radians(-72 + index * 9)
    radius = 2.2
    end_x = -3.65 + math.sin(angle) * radius
    end_y = 3.22 + math.cos(angle) * radius
    curve_tube(
        f"HEARTLINE_ART_DECO_RAY_{index}",
        [(-3.65, 3.12, -7.14), (end_x, end_y, -7.12)],
        0.018,
        MATS["brass"],
    )
for radius_index, radius in enumerate((0.42, 0.72, 1.05)):
    bpy.ops.mesh.primitive_torus_add(major_radius=radius, minor_radius=0.025, major_segments=48, minor_segments=8, location=game_local(-3.65, 3.15, -7.10))
    torus = bpy.context.object
    torus.name = f"HEARTLINE_ART_DECO_ARC_{radius_index}"
    torus.parent = root
    torus.rotation_euler[0] = math.radians(90)
    assign_material(torus, MATS["brass"])
    torus["assetStatus"] = "FORMAL_CANDIDATE"

# Reception desk: sculpted stepped stone top, walnut body and independent task lights.
box("HEARTLINE_RECEPTION_DESK_BODY", (-3.05, 0.82, -2.40), (6.55, 1.38, 1.35), MATS["walnut"], 0.16)
box("HEARTLINE_RECEPTION_DESK_STONE_TOP", (-3.05, 1.48, -2.40), (6.82, 0.16, 1.55), MATS["black_marble"], 0.09)
box("HEARTLINE_RECEPTION_DESK_FOOT", (-3.05, 0.16, -2.40), (6.70, 0.16, 1.46), MATS["brass"], 0.05)
for index, x in enumerate((-5.30, -3.80, -2.30, -0.80)):
    box(f"RECEPTION_FRONT_PANEL_{index}", (x, 0.83, -1.71), (1.28, 0.94, 0.055), MATS["walnut_dark"], 0.035)
    box(f"RECEPTION_FRONT_INLAY_{index}", (x, 0.83, -1.67), (1.02, 0.62, 0.028), MATS["brass"], 0.012)
for index, x in enumerate((-4.55, -1.55)):
    cylinder(f"RECEPTION_LAMP_BASE_{index}", (x, 1.61, -2.30), 0.15, 0.06, MATS["black_marble"], 32)
    cylinder(f"RECEPTION_LAMP_STEM_{index}", (x, 1.98, -2.30), 0.025, 0.72, MATS["brass"], 16)
    cylinder(f"RECEPTION_LAMP_SHADE_{index}", (x, 2.34, -2.30), 0.21, 0.30, MATS["shade"], 32)
    cylinder(f"RECEPTION_LAMP_GLOW_{index}", (x, 2.34, -2.30), 0.15, 0.22, MATS["light"], 24)
for index, (x, z, mat_key) in enumerate(((-4.0, -2.10, "marble"), (-2.2, -2.20, "art"), (-1.55, -2.05, "marble"))):
    box(f"RECEPTION_DOCUMENT_{index}", (x, 1.59 + index * 0.004, z), (0.46, 0.018, 0.31), MATS[mat_key], 0.012, -12 + index * 9)

# Elevator core at the exact gameplay side of the back wall.
box("HEARTLINE_ELEVATOR_CORE", (7.20, 3.20, -7.28), (5.25, 6.15, 0.35), MATS["black_marble"], 0.055)
for elevator_index, elevator_x in enumerate((6.05, 8.35)):
    box(f"ELEVATOR_{elevator_index}_DOOR_L", (elevator_x - 0.51, 2.45, -7.03), (0.98, 4.50, 0.10), MATS["champagne"], 0.025)
    box(f"ELEVATOR_{elevator_index}_DOOR_R", (elevator_x + 0.51, 2.45, -7.03), (0.98, 4.50, 0.10), MATS["champagne"], 0.025)
    box(f"ELEVATOR_{elevator_index}_FRAME_TOP", (elevator_x, 4.76, -6.98), (2.25, 0.16, 0.17), MATS["brass"], 0.03)
    for side in (-1.08, 1.08):
        box(f"ELEVATOR_{elevator_index}_FRAME_{side:+.0f}", (elevator_x + side, 2.46, -6.98), (0.16, 4.74, 0.17), MATS["brass"], 0.03)
    box(f"ELEVATOR_{elevator_index}_INDICATOR", (elevator_x, 5.14, -6.94), (0.62, 0.25, 0.10), MATS["light"], 0.05)
    box(f"ELEVATOR_{elevator_index}_CALL_PANEL", (elevator_x + 1.32, 1.32, -6.91), (0.22, 0.64, 0.08), MATS["champagne"], 0.04)
    sphere(f"ELEVATOR_{elevator_index}_CALL_LIGHT", (elevator_x + 1.32, 1.42, -6.84), (0.055, 0.055, 0.025), MATS["light"])

# Left stair and mezzanine reproduce the same double-height property identity.
for index in range(14):
    z = -6.45 + index * 0.39
    y = 0.14 + index * 0.25
    box(f"MEZZANINE_STAIR_{index}", (-9.05, y, z), (2.55, 0.28, 0.43), MATS["marble"], 0.025)
    box(f"MEZZANINE_STAIR_NOSING_{index}", (-9.05, y + 0.15, z - 0.19), (2.62, 0.06, 0.06), MATS["brass"], 0.012)
box("MEZZANINE_LANDING", (-7.55, 4.18, -1.20), (7.4, 0.28, 2.25), MATS["black_marble"], 0.04)
for index, x in enumerate((-10.4, -9.2, -8.0, -6.8, -5.6, -4.4)):
    cylinder(f"MEZZANINE_RAIL_POST_{index}", (x, 4.78, -0.20), 0.035, 1.15, MATS["brass"], 16)
curve_tube("MEZZANINE_RAIL_TOP", [(-10.55, 5.34, -0.20), (-4.25, 5.34, -0.20)], 0.045, MATS["brass"])
for index in range(10):
    z = -6.25 + index * 0.48
    y = 0.70 + index * 0.25
    cylinder(f"STAIR_RAIL_POST_{index}", (-7.62, y, z), 0.032, 1.12, MATS["brass"], 16)
curve_tube("STAIR_RAIL_TOP", [(-7.62, 1.25, -6.35), (-7.62, 3.58, -1.90), (-7.62, 4.72, -0.25)], 0.045, MATS["brass"])

# Right night-window wall and a fully geometric skyline beyond it.
for index, z in enumerate((-5.0, -2.7, -0.4, 1.9, 4.2, 6.5)):
    box(f"HEARTLINE_WINDOW_GLASS_{index}", (11.72, 3.55, z), (0.10, 6.55, 2.12), MATS["glass"], 0.015)
    box(f"HEARTLINE_WINDOW_MULLION_{index}", (11.60, 3.55, z - 1.11), (0.18, 6.75, 0.12), MATS["brass"], 0.018)
box("HEARTLINE_WINDOW_HEADER", (11.58, 7.02, 0.75), (0.20, 0.18, 15.6), MATS["brass"], 0.025)
box("HEARTLINE_WINDOW_SILL", (11.58, 0.18, 0.75), (0.22, 0.22, 15.6), MATS["black_marble"], 0.03)
for index, (x, z, width, height, depth) in enumerate((
    (17.0, -2.0, 4.4, 18.0, 4.0), (22.5, 2.0, 5.0, 26.0, 4.8),
    (28.0, -4.0, 5.5, 21.0, 5.0), (19.5, 7.0, 3.7, 15.0, 3.7),
    (25.5, 8.0, 4.5, 19.0, 4.2),
)):
    box(f"HEARTLINE_CITY_TOWER_{index}", (x, height / 2 - 0.2, z), (width, height, depth), MATS["city"], 0.08)
    box(f"HEARTLINE_CITY_CROWN_{index}", (x, height + 0.28, z), (width * 0.72, 0.65, depth * 0.72), MATS["light"], 0.06)

# Lounge furniture, hospitality details and greenery.
sofa("WINDOW_LOUNGE_SOFA", 8.65, 4.75, 3.15, 0.0)
lounge_chair("WINDOW_LOUNGE_CHAIR_A", 5.75, 2.40, -24.0)
lounge_chair("WINDOW_LOUNGE_CHAIR_B", 5.75, 5.45, 18.0)
round_table("WINDOW_LOUNGE_TABLE", 7.05, 3.85, 0.72)
lamp("WINDOW_FLOOR_LAMP", 9.70, 2.10, 1.42)
sofa("LEFT_ENTRY_SOFA", -7.65, 5.45, 2.85, 0.0)
lounge_chair("LEFT_ENTRY_CHAIR", -5.45, 3.90, 20.0)
round_table("LEFT_ENTRY_TABLE", -6.50, 4.45, 0.60)
for index, (x, z, height, spread) in enumerate((
    (-10.1, 5.7, 1.05, 1.0), (10.25, 6.5, 1.20, 1.1),
    (9.85, -3.6, 0.92, 0.88), (-10.0, -0.8, 0.88, 0.82),
)):
    planter(f"LOBBY_PLANTER_{index}", x, z, height, spread)

# Entry gallery, columns, baggage table and wall lighting keep the orbit camera inside authored space.
for index, z in enumerate((10.2, 13.6, 17.0, 20.4)):
    for side in (-1, 1):
        x = side * 9.70
        box(f"ENTRY_COLUMN_{index}_{side}", (x, 2.12, z), (0.74, 4.24, 0.74), MATS["black_marble"], 0.07)
        box(f"ENTRY_COLUMN_CAP_{index}_{side}", (x, 4.20, z), (1.02, 0.18, 1.02), MATS["brass"], 0.045)
        box(f"ENTRY_COLUMN_BASE_{index}_{side}", (x, 0.16, z), (1.04, 0.20, 1.04), MATS["brass"], 0.045)
        box(f"ENTRY_SCONCE_BACK_{index}_{side}", (side * 11.62, 2.45, z), (0.08, 0.95, 0.36), MATS["black_marble"], 0.04)
        cylinder(f"ENTRY_SCONCE_GLOW_{index}_{side}", (side * 11.52, 2.45, z), 0.15, 0.72, MATS["light"], 28)
box("ENTRY_CONSOLE", (-7.30, 0.80, 13.45), (3.4, 1.32, 0.68), MATS["walnut"], 0.10)
box("ENTRY_CONSOLE_TOP", (-7.30, 1.46, 13.45), (3.58, 0.12, 0.78), MATS["black_marble"], 0.06)
for index, x in enumerate((-8.3, -7.3, -6.3)):
    box(f"ENTRY_LUGGAGE_{index}", (x, 0.54 + index * 0.08, 14.45 + index * 0.16), (0.72, 0.92, 0.42), MATS["leather"], 0.09, -8 + index * 7)
    curve_tube(f"ENTRY_LUGGAGE_HANDLE_{index}", [(x - 0.15, 1.05 + index * 0.08, 14.45), (x - 0.15, 1.34 + index * 0.08, 14.45), (x + 0.15, 1.34 + index * 0.08, 14.45), (x + 0.15, 1.05 + index * 0.08, 14.45)], 0.018, MATS["brass"])

# Two-tier chandelier family, each built from real frames, cables and lanterns.
for chandelier_index, (cx, cz, count, ring_radius, top_y) in enumerate(((0.0, 1.2, 10, 2.25, 7.35), (0.0, 12.2, 5, 1.05, 4.18))):
    cylinder(f"CHANDELIER_{chandelier_index}_CEILING_ROSE", (cx, top_y, cz), 0.28, 0.12, MATS["brass"], 40)
    for index in range(count):
        angle = math.tau * index / count
        radius = ring_radius * (0.58 if index % 3 == 0 else 1.0)
        x = cx + math.cos(angle) * radius
        z = cz + math.sin(angle) * radius
        drop = (0.78 + (index % 4) * 0.22) if chandelier_index == 0 else (0.28 + (index % 3) * 0.11)
        lantern_radius = 0.12 if chandelier_index == 0 else 0.085
        lantern_depth = 0.42 if chandelier_index == 0 else 0.28
        cylinder(f"CHANDELIER_{chandelier_index}_CABLE_{index}", (x, top_y - drop * 0.5, z), 0.012, drop, MATS["brass"], 12)
        cylinder(f"CHANDELIER_{chandelier_index}_FRAME_{index}", (x, top_y - drop - lantern_depth * 0.5, z), lantern_radius + 0.035, lantern_depth + 0.10, MATS["brass"], 28)
        cylinder(f"CHANDELIER_{chandelier_index}_LANTERN_{index}", (x, top_y - drop - lantern_depth * 0.5, z), lantern_radius, lantern_depth, MATS["light"], 28)

# Ceiling coffers, beams and a central art-deco medallion.
for index, x in enumerate((-9.5, -6.3, -3.15, 0.0, 3.15, 6.3, 9.5)):
    box(f"CEILING_BEAM_X_{index}", (x, 7.36, 0.65), (0.16, 0.28, 16.4), MATS["walnut_dark"], 0.03)
for index, z in enumerate((-6.5, -3.2, 0.1, 3.4, 6.7)):
    box(f"CEILING_BEAM_Z_{index}", (0.0, 7.35, z), (23.0, 0.28, 0.16), MATS["walnut_dark"], 0.03)
bpy.ops.mesh.primitive_torus_add(major_radius=2.45, minor_radius=0.06, major_segments=64, minor_segments=10, location=game_local(0.0, 7.25, 1.2))
medallion = bpy.context.object
medallion.name = "HEARTLINE_ATRIUM_MEDALLION"
medallion.parent = root
assign_material(medallion, MATS["brass"])
medallion["assetStatus"] = "FORMAL_CANDIDATE"

# Contract semantics and collision/navigation-compatible helper geometry.
collision_root = empty("collision_static", (0.0, 0.0, 0.0))
collision_specs = [
    ("collision_back_wall", (0.0, 3.75, -7.82), (24.0, 7.5, 0.34)),
    ("collision_left_wall", (-11.82, 3.75, 0.55), (0.36, 7.5, 17.6)),
    ("collision_right_window_wall", (11.82, 3.75, 0.55), (0.36, 7.5, 17.6)),
    ("collision_reception", (-3.05, 0.82, -2.40), (6.85, 1.64, 1.58)),
    ("collision_left_stair", (-9.05, 2.15, -3.70), (3.15, 4.30, 6.10)),
    ("collision_right_lounge", (7.45, 0.85, 4.05), (5.15, 1.70, 5.75)),
    ("collision_left_lounge", (-7.05, 0.82, 4.85), (4.50, 1.64, 3.75)),
    ("collision_rear_planter", (9.85, 0.95, -3.60), (1.45, 1.90, 1.45)),
]
for name, location, dimensions in collision_specs:
    helper = box(name, location, dimensions, MATS["stone"], parent=collision_root)
    helper.display_type = "WIRE"
    helper.hide_render = True
    helper["helperType"] = "collision"

navmesh = box("navmesh", (0.0, 0.025, 1.10), (19.6, 0.025, 15.2), MATS["marble"])
navmesh.display_type = "WIRE"
navmesh.hide_render = True
navmesh["helperType"] = "navigation"
camera_bounds = box("camera_bounds", (0.0, 6.50, 1.10), (48.0, 14.0, 43.2), MATS["stone"])
camera_bounds.display_type = "WIRE"
camera_bounds.hide_render = True
camera_bounds["helperType"] = "camera_bounds"
player_spawn = empty("player_spawn", (0.0, 0.08, 7.50))
player_spawn["deterministic"] = True
interaction_checkin = empty("interaction_checkin", (0.0, 0.08, 0.10))
interaction_checkin["radiusMeters"] = 2.8
interaction_elevator = empty("interaction_elevator", (7.20, 0.08, -5.60))
interaction_elevator["radiusMeters"] = 2.4


def aim_at(obj: bpy.types.Object, target: Vector) -> None:
    obj.rotation_euler = (target - obj.location).to_track_quat("-Z", "Y").to_euler()


# Source-only lighting; runtime lighting remains governed by the existing scene preset.
for index, (position, target, energy, size, color) in enumerate((
    ((-6.0, 6.4, 2.5), (-3.5, 1.2, -2.2), 980.0, 6.5, (1.0, 0.55, 0.28)),
    ((6.5, 6.2, 2.0), (7.2, 1.4, -4.8), 860.0, 5.5, (1.0, 0.48, 0.20)),
    ((0.0, 7.0, 7.5), (0.0, 0.5, 3.0), 720.0, 7.0, (1.0, 0.68, 0.40)),
    ((9.5, 5.0, 2.0), (6.8, 0.7, 4.0), 520.0, 4.0, (0.26, 0.40, 0.72)),
    ((0.0, 4.0, 15.8), (0.0, 1.1, 8.0), 680.0, 6.5, (1.0, 0.55, 0.27)),
)):
    data = bpy.data.lights.new(f"STAGE4F_LOBBY_AREA_{index}", "AREA")
    data.energy = energy
    data.shape = "DISK"
    data.size = size
    data.color = color
    light = bpy.data.objects.new(f"STAGE4F_LOBBY_AREA_{index}", data)
    bpy.context.collection.objects.link(light)
    light.location = game_world(*position)
    aim_at(light, game_world(*target))
    light["sourceOnly"] = True

camera_data = bpy.data.cameras.new("STAGE4F_LOBBY_EVIDENCE_CAMERA")
camera_data.lens = 34
camera_data.sensor_width = 36
camera = bpy.data.objects.new("STAGE4F_LOBBY_EVIDENCE_CAMERA", camera_data)
bpy.context.collection.objects.link(camera)
scene.camera = camera
camera["sourceOnly"] = True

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
    "tool": "STAGE_4F_HEARTLINE_LOBBY_SOURCE_BUILD",
    "source": str(SOURCE_BLEND),
    "assetStatus": root["assetStatus"],
    "formalAssetReady": root["formalAssetReady"],
    "renderableMeshes": len(renderable_meshes),
    "triangles": triangles,
    "materials": len({material for obj in renderable_meshes for material in obj.data.materials if material}),
    "textures": len(images),
    "semanticNodes": [
        "DAY1_HEARTLINE_LOBBY_ROOT", "walkable_ground", "collision_static",
        "player_spawn", "camera_bounds", "navmesh", "interaction_checkin",
        "interaction_elevator",
    ],
    "lockedReferenceSha256": reference_hash,
    "lockedReferenceEmbedded": False,
    "bakedGameplayText": False,
}
print(json.dumps(report, indent=2))
