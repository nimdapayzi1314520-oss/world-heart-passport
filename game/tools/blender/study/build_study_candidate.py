"""Author the Stage 4E Butler Travel Study formal environment candidate.

This is an editable production-source builder, not a DEV_PROXY generator.  It
creates a complete playable interior, bespoke joinery, furniture, a unique
passport and a unique globe in real geometry.  The byte-locked dusk panorama is
used only as the distant view beyond the authored window wall.  The output
remains FORMAL_CANDIDATE until clean re-import, fixed-view visual review,
Babylon runtime, interaction, camera, save/flow and exact-hash promotion gates
all pass.
"""
from __future__ import annotations

import json
import hashlib
import math
import random
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

import bpy
from mathutils import Vector


def argument(name: str) -> str:
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    if name not in args:
        raise RuntimeError(f"Missing required argument: {name}")
    return args[args.index(name) + 1]


PROJECT_ROOT = Path(argument("--project-root")).resolve()
SOURCE_DIR = PROJECT_ROOT / "assets/3d/source/scenes/butler_study"
TEXTURE_DIR = SOURCE_DIR / "textures"
SOURCE_BLEND = SOURCE_DIR / "butler_study_source.blend"
LOCKED_PANORAMA = PROJECT_ROOT / "assets/environment/travel_study_dusk_v1.png"
CANONICAL_BRAND_MANIFEST = PROJECT_ROOT / "CANONICAL_BRAND_ASSETS.json"
CANONICAL_EMBLEM = PROJECT_ROOT / "assets/brand/world-heart-passport-emblem.svg"
TEXTURE_DIR.mkdir(parents=True, exist_ok=True)

brand_manifest = json.loads(CANONICAL_BRAND_MANIFEST.read_text(encoding="utf-8"))
canonical_emblem_hash = hashlib.sha256(CANONICAL_EMBLEM.read_bytes()).hexdigest()
if brand_manifest.get("canonicalTitleZh") != "世界心动护照" or brand_manifest.get("canonicalTitleEn") != "WORLD HEART PASSPORT":
    raise RuntimeError("Canonical product titles drifted before Study authoring")
if brand_manifest.get("hash") != canonical_emblem_hash:
    raise RuntimeError("Canonical emblem hash does not match CANONICAL_BRAND_ASSETS.json")

random.seed(41105)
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
scene.view_settings.exposure = 0.88
if scene.world is None:
    scene.world = bpy.data.worlds.new("STAGE4E_STUDY_WORLD")
scene.world.use_nodes = True
world_background = scene.world.node_tree.nodes.get("Background")
if world_background:
    world_background.inputs["Color"].default_value = (0.018, 0.025, 0.050, 1.0)
    world_background.inputs["Strength"].default_value = 0.40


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
    continent_blobs = [
        (0.17, 0.36, 0.12, 0.18), (0.25, 0.57, 0.08, 0.18),
        (0.49, 0.34, 0.13, 0.12), (0.56, 0.52, 0.11, 0.20),
        (0.70, 0.34, 0.18, 0.14), (0.82, 0.62, 0.08, 0.07),
    ]
    for py in range(size):
        for px in range(size):
            nx = px / max(1, size - 1)
            ny = py / max(1, size - 1)
            noise = rng.uniform(-1.0, 1.0)
            value = 1.0
            tint = (1.0, 1.0, 1.0)
            if pattern == "walnut":
                grain = math.sin((nx * 20.0 + math.sin(ny * 15.0) * 0.9 + noise * 0.5) * math.pi)
                pore = 0.93 if rng.random() < 0.018 else 1.0
                value = (0.78 + grain * 0.10 + noise * 0.035) * pore
            elif pattern == "parquet":
                board = 0.78 + 0.09 * math.sin((nx * 18.0 + (int(ny * 16) % 2) * 0.5) * math.pi)
                seam = 0.60 if px % max(8, size // 16) in (0, 1) or py % max(8, size // 16) in (0, 1) else 1.0
                value = (board + noise * 0.035) * seam
            elif pattern == "leather":
                pebble = math.sin(nx * 118.0 + noise) * math.sin(ny * 107.0 - noise)
                value = 0.87 + pebble * 0.045 + noise * 0.04
            elif pattern == "brass":
                brushed = math.sin(nx * 150.0) * 0.018
                value = 0.91 + brushed + noise * 0.025
            elif pattern == "plaster":
                value = 0.90 + noise * 0.045 + 0.015 * math.sin(nx * 27.0 + ny * 16.0)
            elif pattern == "rug":
                border = nx < 0.10 or nx > 0.90 or ny < 0.12 or ny > 0.88
                medallion = math.cos(math.hypot(nx - 0.5, ny - 0.5) * 48.0) * 0.05
                value = (0.72 if border else 0.92) + medallion + noise * 0.025
                tint = (1.05, 0.86 if border else 1.0, 0.72 if border else 0.94)
            elif pattern == "fabric":
                weave = math.sin(px * 0.82) * math.sin(py * 0.82)
                value = 0.88 + weave * 0.055 + noise * 0.025
            elif pattern == "paper":
                fiber = math.sin(nx * 49.0 + ny * 31.0) * 0.018
                value = 0.96 + fiber + noise * 0.018
            elif pattern == "bookcloth":
                weave = math.sin(px * 0.46) * 0.035 + math.sin(py * 0.61) * 0.025
                value = 0.86 + weave + noise * 0.03
            elif pattern == "glass":
                value = 0.83 + 0.08 * math.sin(nx * 6.0 + ny * 3.0) + noise * 0.018
            elif pattern == "shade":
                pleat = 0.83 + 0.12 * abs(math.sin(nx * 34.0 * math.pi))
                value = pleat + noise * 0.018
            elif pattern == "foliage":
                value = 0.76 + noise * 0.15 + 0.07 * math.sin(nx * 24.0 + ny * 29.0)
            elif pattern == "globe":
                land = False
                for cx, cy, rx, ry in continent_blobs:
                    wobble_x = cx + 0.018 * math.sin(ny * 31.0 + cx * 9.0)
                    wobble_y = cy + 0.015 * math.sin(nx * 27.0 + cy * 11.0)
                    if ((nx - wobble_x) / rx) ** 2 + ((ny - wobble_y) / ry) ** 2 < 1.0:
                        land = True
                        break
                grid = px % max(8, size // 18) in (0, 1) or py % max(8, size // 12) in (0, 1)
                if land:
                    tint = (1.42, 1.04, 0.55)
                    value = 0.82 + noise * 0.045
                else:
                    tint = (0.50, 0.82, 1.20)
                    value = 0.76 + noise * 0.035
                if grid:
                    value *= 0.68
            elif pattern == "black":
                value = 0.76 + noise * 0.055
            elif pattern == "goldprint":
                stripe = 0.86 if ((px + py * 2) // max(8, size // 10)) % 2 else 1.04
                value = stripe + noise * 0.015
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
        shader.inputs["Alpha"].default_value = 0.16
        transmission = shader.inputs.get("Transmission Weight") or shader.inputs.get("Transmission")
        if transmission:
            transmission.default_value = 0.32
        # Blender 4.2+ exports the resulting alpha mode through the surface
        # render method.  Keep the pane physically present but let the locked
        # exterior layer remain visible through it.
        if hasattr(mat, "surface_render_method"):
            mat.surface_render_method = "DITHERED"
    if emission_strength > 0:
        emission_input = shader.inputs.get("Emission Color") or shader.inputs.get("Emission")
        if emission_input:
            mat.node_tree.links.new(texture.outputs["Color"], emission_input)
        strength_input = shader.inputs.get("Emission Strength")
        if strength_input:
            strength_input.default_value = emission_strength
    if pattern not in {"glass", "shade", "goldprint"}:
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.10 if pattern in {"paper", "globe"} else 0.16
        bump.inputs["Distance"].default_value = 0.035
        mat.node_tree.links.new(texture.outputs["Color"], bump.inputs["Height"])
        mat.node_tree.links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    mat.node_tree.links.new(shader.outputs["BSDF"], output.inputs["Surface"])
    mat["textureSource"] = "PROJECT_AUTHORED_ALGORITHMIC_TEXTURE"
    mat["formalStage"] = "STAGE_4E_BUTLER_STUDY"
    return mat


MATS = {
    "walnut": material("STUDY_WALNUT", (0.25, 0.105, 0.052), "walnut", 501, 0.53, size=512),
    "walnut_dark": material("STUDY_WALNUT_DARK", (0.095, 0.038, 0.027), "walnut", 502, 0.60),
    "floor": material("STUDY_PARQUET", (0.31, 0.13, 0.065), "parquet", 503, 0.62, size=512),
    "navy": material("STUDY_NAVY_LEATHER", (0.025, 0.075, 0.14), "leather", 504, 0.47),
    "burgundy": material("STUDY_BURGUNDY_LEATHER", (0.22, 0.035, 0.055), "leather", 505, 0.44),
    "brass": material("STUDY_ANTIQUE_BRASS", (0.63, 0.34, 0.085), "brass", 506, 0.29, 0.78),
    "brass_glow": material("STUDY_LAMP_GLOW", (0.98, 0.62, 0.22), "shade", 507, 0.38, 0.03, 3.4),
    "plaster": material("STUDY_WARM_PLASTER", (0.31, 0.25, 0.23), "plaster", 508, 0.82),
    "rug": material("STUDY_WOVEN_RUG", (0.24, 0.13, 0.14), "rug", 509, 0.88, size=512),
    "fabric": material("STUDY_MIDNIGHT_FABRIC", (0.035, 0.08, 0.13), "fabric", 510, 0.82),
    "paper": material("STUDY_IVORY_PAPER", (0.78, 0.68, 0.50), "paper", 511, 0.78),
    "book_blue": material("STUDY_BOOK_BLUE", (0.035, 0.12, 0.22), "bookcloth", 512, 0.73),
    "book_red": material("STUDY_BOOK_RED", (0.29, 0.045, 0.055), "bookcloth", 513, 0.72),
    "book_green": material("STUDY_BOOK_GREEN", (0.045, 0.17, 0.12), "bookcloth", 514, 0.74),
    "glass": material("STUDY_COOL_GLASS", (0.045, 0.12, 0.22), "glass", 515, 0.18, 0.20),
    "shade": material("STUDY_LINEN_SHADE", (0.78, 0.55, 0.31), "shade", 516, 0.68, 0.0, 1.15),
    "foliage": material("STUDY_FOLIAGE", (0.035, 0.19, 0.10), "foliage", 517, 0.83),
    "globe": material("STUDY_GLOBE_CARTOGRAPHY", (0.20, 0.33, 0.48), "globe", 518, 0.58, size=512),
    "black": material("STUDY_BLACKENED_STEEL", (0.020, 0.025, 0.033), "black", 519, 0.42, 0.60),
    "goldprint": material("STUDY_GOLD_PRINT", (0.82, 0.48, 0.11), "goldprint", 520, 0.35, 0.35, 0.55),
}


root = bpy.data.objects.new("DAY1_STUDY_ROOT", None)
bpy.context.collection.objects.link(root)
root.rotation_euler[2] = math.pi
root["assetStatus"] = "FORMAL_CANDIDATE"
root["formalAssetReady"] = False
root["unitMeters"] = 1.0
root["authoredForward"] = "-Z_GLTF"
root["productionStage"] = "STAGE_4E_BUTLER_STUDY_FORMAL"
root["lockedPanoramaDependency"] = "travel_study_dusk_v1.png"
root["uniquePassportCount"] = 1
root["uniqueGlobeCount"] = 1
root["canonicalBrandId"] = brand_manifest["canonicalId"]
root["canonicalBrandRevision"] = brand_manifest["authority"]
root["canonicalEmblemSha256"] = canonical_emblem_hash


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
    ensure_uv(obj)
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
    ensure_uv(obj)
    obj["assetStatus"] = "FORMAL_CANDIDATE"
    return obj


def sphere(
    name: str,
    location: tuple[float, float, float],
    scale: tuple[float, float, float],
    mat: bpy.types.Material,
    segments: int = 48,
    rings: int = 24,
    parent: bpy.types.Object = root,
) -> bpy.types.Object:
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, radius=1.0, location=game_local(*location))
    obj = bpy.context.object
    obj.name = name
    obj.parent = parent
    obj.scale = (scale[0], scale[2], scale[1])
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    assign_material(obj, mat)
    ensure_uv(obj)
    obj["assetStatus"] = "FORMAL_CANDIDATE"
    for polygon in obj.data.polygons:
        polygon.use_smooth = True
    return obj


def torus(
    name: str,
    location: tuple[float, float, float],
    major_radius: float,
    minor_radius: float,
    mat: bpy.types.Material,
    rotation: tuple[float, float, float] = (0.0, 0.0, 0.0),
    parent: bpy.types.Object = root,
) -> bpy.types.Object:
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major_radius,
        minor_radius=minor_radius,
        major_segments=64,
        minor_segments=12,
        location=game_local(*location),
        rotation=rotation,
    )
    obj = bpy.context.object
    obj.name = name
    obj.parent = parent
    assign_material(obj, mat)
    ensure_uv(obj)
    obj["assetStatus"] = "FORMAL_CANDIDATE"
    for polygon in obj.data.polygons:
        polygon.use_smooth = True
    return obj


def cone(
    name: str,
    location: tuple[float, float, float],
    radius1: float,
    radius2: float,
    depth: float,
    mat: bpy.types.Material,
    vertices: int = 48,
    parent: bpy.types.Object = root,
) -> bpy.types.Object:
    bpy.ops.mesh.primitive_cone_add(vertices=vertices, radius1=radius1, radius2=radius2, depth=depth, location=game_local(*location))
    obj = bpy.context.object
    obj.name = name
    obj.parent = parent
    assign_material(obj, mat)
    apply_bevel(obj, 0.018, 2)
    ensure_uv(obj)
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
    font_path: Path | None = None,
    flat_decal: bool = False,
) -> bpy.types.Object:
    bpy.ops.object.text_add(location=game_local(*location))
    obj = bpy.context.object
    obj.name = name
    obj.data.body = value
    obj.data.align_x = "CENTER"
    obj.data.align_y = "CENTER"
    obj.data.size = size
    obj.data.resolution_u = 1 if flat_decal else 8
    obj.data.extrude = 0.0008 if flat_decal else 0.012
    obj.data.bevel_depth = 0.0 if flat_decal else 0.0035
    obj.data.bevel_resolution = 0 if flat_decal else 2
    if font_path:
        if not font_path.is_file():
            raise RuntimeError(f"Required authored text font is missing: {font_path}")
        obj.data.font = bpy.data.fonts.load(str(font_path), check_existing=True)
    rotations = {
        "south": (math.radians(90), 0, 0),
        "north": (math.radians(90), 0, math.pi),
        "east": (math.radians(90), 0, math.radians(-90)),
        "west": (math.radians(90), 0, math.radians(90)),
        "up": (0, 0, 0),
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


def canonical_emblem_mesh(
    name: str,
    location: tuple[float, float, float],
    target_width: float,
) -> bpy.types.Object:
    """Import the hash-locked SVG and preserve its authored stroke geometry."""
    svg_root = ET.parse(CANONICAL_EMBLEM).getroot()
    svg_strokes = [
        float(element.attrib["stroke-width"])
        for element in svg_root.iter()
        if element.tag.rsplit("}", 1)[-1] in {"circle", "ellipse", "path"}
        and "stroke-width" in element.attrib
    ]
    before = set(bpy.data.objects)
    bpy.ops.import_curve.svg(filepath=str(CANONICAL_EMBLEM))
    imported = [obj for obj in bpy.data.objects if obj not in before and obj.type == "CURVE"]
    if not imported:
        raise RuntimeError("Canonical SVG produced no curve geometry")
    if len(imported) != len(svg_strokes):
        raise RuntimeError(
            f"Canonical SVG stroke/import count mismatch: {len(svg_strokes)} != {len(imported)}"
        )

    # Blender's SVG importer treats stroke-only 2D curves as filled faces.  Turn
    # each imported centerline into a narrow 3D stroke before joining meshes so
    # the canonical seal remains line art instead of becoming a solid coin.
    imported_width = max(imported[0].dimensions.x, imported[0].dimensions.y)
    svg_unit_scale = imported_width / 216.0  # first element is the r=108 seal
    converted: list[bpy.types.Object] = []
    for obj, stroke_width in zip(imported, svg_strokes, strict=True):
        obj.data.dimensions = "3D"
        obj.data.resolution_u = 4
        obj.data.bevel_depth = stroke_width * svg_unit_scale * 0.5
        obj.data.bevel_resolution = 1
        assign_material(obj, MATS["goldprint"])
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.convert(target="MESH")
        converted.append(obj)

    bpy.ops.object.select_all(action="DESELECT")
    for obj in converted:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = converted[0]
    bpy.ops.object.join()
    emblem = bpy.context.object
    emblem.name = name
    bpy.ops.object.origin_set(type="ORIGIN_GEOMETRY", center="BOUNDS")
    width = max(emblem.dimensions.x, emblem.dimensions.y)
    if not 0.0001 < width < 1.0:
        raise RuntimeError(f"Canonical SVG has an unsafe imported width: {width}")
    emblem.scale = (target_width / width,) * 3
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    emblem.location = game_local(*location)
    emblem.parent = root
    ensure_uv(emblem)
    emblem["assetStatus"] = "FORMAL_CANDIDATE"
    emblem["canonicalBrandId"] = brand_manifest["canonicalId"]
    emblem["canonicalSourcePath"] = brand_manifest["sourcePath"]
    emblem["canonicalSourceSha256"] = canonical_emblem_hash
    return emblem


def arch_curve(name: str, x: float, y: float, z: float, radius: float, mat: bpy.types.Material) -> bpy.types.Object:
    curve_data = bpy.data.curves.new(f"{name}_CURVE", "CURVE")
    curve_data.dimensions = "3D"
    curve_data.bevel_depth = 0.055
    curve_data.bevel_resolution = 2
    spline = curve_data.splines.new("POLY")
    segments = 32
    spline.points.add(segments)
    for index, point in enumerate(spline.points):
        angle = math.pi * index / segments
        coordinate = game_local(x + math.cos(angle) * radius, y + math.sin(angle) * radius, z)
        point.co = (*coordinate, 1.0)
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


def lamp(name: str, x: float, z: float, height: float = 1.55) -> None:
    cylinder(f"{name}_BASE", (x, height - 1.35, z), 0.27, 0.09, MATS["brass"], 36)
    cylinder(f"{name}_STEM", (x, height - 0.78, z), 0.055, 1.08, MATS["brass"], 28)
    sphere(f"{name}_BODY", (x, height - 0.65, z), (0.20, 0.33, 0.20), MATS["navy"], 32, 16)
    cone(f"{name}_SHADE", (x, height, z), 0.48, 0.27, 0.56, MATS["shade"])
    cylinder(f"{name}_GLOW", (x, height - 0.08, z), 0.16, 0.28, MATS["brass_glow"], 24)


def wall_panels(prefix: str, axis: str, fixed: float, centers: list[float], z_or_x: float) -> None:
    specs = []
    for center in centers:
        if axis == "x":
            specs.extend([
                ((center, 1.25, fixed), (1.75, 0.07, 0.07)),
                ((center, 3.55, fixed), (1.75, 0.07, 0.07)),
                ((center - 0.88, 2.40, fixed), (0.07, 2.37, 0.07)),
                ((center + 0.88, 2.40, fixed), (0.07, 2.37, 0.07)),
            ])
        else:
            specs.extend([
                ((fixed, 1.25, center), (0.07, 0.07, 1.75)),
                ((fixed, 3.55, center), (0.07, 0.07, 1.75)),
                ((fixed, 2.40, center - 0.88), (0.07, 2.37, 0.07)),
                ((fixed, 2.40, center + 0.88), (0.07, 2.37, 0.07)),
            ])
    combined_boxes(prefix, specs, MATS["walnut_dark"])


def side_bookcase(name: str, side: int, z: float, width: float = 3.2) -> None:
    """Floor-to-ceiling joinery mounted flush to an east/west side wall."""
    x = side * 8.67
    face_x = side * 8.39
    box(f"{name}_BACK", (x, 2.65, z), (0.18, 5.10, width), MATS["walnut_dark"], 0.025)
    box(f"{name}_CROWN", (side * 8.55, 5.18, z), (0.42, 0.22, width + 0.30), MATS["walnut"], 0.06)
    box(f"{name}_PLINTH", (side * 8.54, 0.20, z), (0.48, 0.40, width + 0.20), MATS["walnut"], 0.05)
    uprights = []
    for offset in (-width / 2 + 0.10, 0.0, width / 2 - 0.10):
        uprights.append(((face_x, 2.65, z + offset), (0.28, 4.85, 0.16)))
    combined_boxes(f"{name}_UPRIGHTS", uprights, MATS["walnut"])
    shelves = [((face_x, y, z), (0.44, 0.11, width)) for y in (0.70, 1.60, 2.50, 3.40, 4.30)]
    combined_boxes(f"{name}_SHELVES", shelves, MATS["walnut"])
    book_specs: dict[str, list[tuple[tuple[float, float, float], tuple[float, float, float]]]] = {"book_blue": [], "book_red": [], "book_green": []}
    rng = random.Random(int((x + 20) * 113 + (z + 20) * 79))
    for shelf_index, shelf_y in enumerate((0.77, 1.67, 2.57, 3.47, 4.37)):
        cursor = -width / 2 + 0.24
        while cursor < width / 2 - 0.25:
            book_width = rng.uniform(0.08, 0.16)
            book_height = rng.uniform(0.50, 0.72)
            key = ("book_blue", "book_red", "book_green")[(shelf_index + int(cursor * 10)) % 3]
            book_specs[key].append(((side * 8.24, shelf_y + book_height / 2, z + cursor), (0.25, book_height, book_width)))
            cursor += book_width + rng.uniform(0.015, 0.040)
    for key, specs in book_specs.items():
        combined_boxes(f"{name}_{key.upper()}", specs, MATS[key])


def tufted_chair(name: str, x: float, z: float, yaw: float = 0.0) -> None:
    box(f"{name}_SEAT", (x, 0.62, z), (1.15, 0.25, 1.05), MATS["burgundy"], 0.15, yaw)
    box(f"{name}_BACK", (x, 1.46, z + 0.43), (1.22, 1.55, 0.24), MATS["burgundy"], 0.17, yaw)
    for side in (-1, 1):
        box(f"{name}_ARM_{side}", (x + side * 0.62, 0.92, z), (0.16, 0.50, 1.08), MATS["walnut"], 0.08, yaw)
    for dx in (-0.43, 0.43):
        for dz in (-0.35, 0.35):
            cylinder(f"{name}_LEG_{dx}_{dz}", (x + dx, 0.25, z + dz), 0.055, 0.50, MATS["walnut"], 18)
    for row, y in enumerate((1.12, 1.48, 1.83)):
        for col, dx in enumerate((-0.33, 0.0, 0.33)):
            sphere(f"{name}_TUFT_{row}_{col}", (x + dx, y, z + 0.555), (0.035, 0.035, 0.035), MATS["brass"], 16, 8)


def sofa(name: str, x: float, z: float) -> None:
    box(f"{name}_BASE", (x, 0.42, z), (3.20, 0.45, 1.20), MATS["walnut"], 0.12)
    box(f"{name}_SEAT", (x, 0.73, z - 0.08), (2.95, 0.30, 1.05), MATS["fabric"], 0.18)
    box(f"{name}_BACK", (x, 1.42, z + 0.48), (3.15, 1.32, 0.28), MATS["fabric"], 0.18)
    for side in (-1, 1):
        box(f"{name}_ARM_{side}", (x + side * 1.58, 0.95, z), (0.25, 0.70, 1.25), MATS["walnut"], 0.10)
    for index, dx in enumerate((-0.95, 0.0, 0.95)):
        box(f"{name}_CUSHION_{index}", (x + dx, 1.22, z + 0.27), (0.83, 0.55, 0.18), MATS["fabric"], 0.10)


# Architectural shell: a camera-safe south gallery extends behind the player,
# keeping the default indoor orbit within authored geometry instead of looking
# through a wall.
box("walkable_ground", (0.0, -0.075, 3.70), (18.0, 0.15, 18.6), MATS["floor"], 0.025)
box("STUDY_RUG", (0.0, 0.012, 1.20), (8.6, 0.025, 8.8), MATS["rug"], 0.05)
combined_boxes("STUDY_RUG_BRASS_INLAY", [
    ((0.0, 0.031, -3.08), (8.22, 0.012, 0.035)),
    ((0.0, 0.031, 5.48), (8.22, 0.012, 0.035)),
    ((-4.10, 0.031, 1.20), (0.035, 0.012, 8.55)),
    ((4.10, 0.031, 1.20), (0.035, 0.012, 8.55)),
], MATS["brass"])

# Side and south walls, dado, crown and panel molding.
box("STUDY_WEST_WALL", (-9.12, 2.85, 3.70), (0.24, 5.70, 18.60), MATS["plaster"], 0.035)
box("STUDY_EAST_WALL", (9.12, 2.85, 3.70), (0.24, 5.70, 18.60), MATS["plaster"], 0.035)
box("STUDY_SOUTH_WALL", (0.0, 2.85, 13.02), (18.0, 5.70, 0.24), MATS["plaster"], 0.035)
box("STUDY_CEILING", (0.0, 5.72, 3.70), (18.0, 0.20, 18.60), MATS["walnut_dark"], 0.04)
for side in (-1, 1):
    box(f"STUDY_SIDE_DADO_{side}", (side * 8.96, 0.82, 3.70), (0.12, 1.64, 18.10), MATS["walnut"], 0.025)
    box(f"STUDY_SIDE_CROWN_{side}", (side * 8.93, 5.35, 3.70), (0.18, 0.34, 18.20), MATS["walnut"], 0.06)
box("STUDY_SOUTH_DADO", (0.0, 0.82, 12.88), (17.75, 1.64, 0.12), MATS["walnut"], 0.025)
box("STUDY_SOUTH_CROWN", (0.0, 5.35, 12.86), (17.8, 0.34, 0.18), MATS["walnut"], 0.06)
wall_panels("STUDY_WEST_PANEL_MOLDING", "z", -8.83, [-2.7, -0.3, 2.1, 4.5, 6.9, 9.3, 11.5], 0.0)
wall_panels("STUDY_EAST_PANEL_MOLDING", "z", 8.83, [-2.7, -0.3, 2.1, 4.5, 6.9, 9.3, 11.5], 0.0)
wall_panels("STUDY_SOUTH_PANEL_MOLDING", "x", 12.75, [-7.3, -4.9, -2.5, 2.5, 4.9, 7.3], 0.0)

# Coffered ceiling geometry.
combined_boxes("STUDY_CEILING_LONG_BEAMS", [((x, 5.56, 3.70), (0.20, 0.26, 18.0)) for x in (-6.0, -3.0, 0.0, 3.0, 6.0)], MATS["walnut"])
combined_boxes("STUDY_CEILING_CROSS_BEAMS", [((0.0, 5.55, z), (17.7, 0.28, 0.22)) for z in (-3.5, -0.1, 3.3, 6.7, 10.1)], MATS["walnut"])
for x in (-6.0, 0.0, 6.0):
    for z in (-1.8, 5.0, 10.8):
        cylinder(f"STUDY_CEILING_ROSETTE_{x}_{z}", (x, 5.39, z), 0.26, 0.09, MATS["brass"], 36)

# North window wall with three real arched openings. The locked panorama is a
# distant exterior layer only and remains byte-identical on disk.
box("STUDY_NORTH_SILL", (0.0, 0.52, -5.55), (18.0, 1.04, 0.34), MATS["walnut"], 0.04)
box("STUDY_NORTH_HEADER", (0.0, 5.12, -5.55), (18.0, 1.18, 0.34), MATS["walnut_dark"], 0.05)
for x in (-7.3, -2.25, 2.25, 7.3):
    box(f"STUDY_NORTH_PIER_{x}", (x, 2.80, -5.55), (1.25, 4.05, 0.34), MATS["walnut"], 0.05)
for index, x in enumerate((-4.75, 0.0, 4.75)):
    box(f"STUDY_WINDOW_GLASS_{index}", (x, 2.60, -5.69), (3.45, 3.70, 0.055), MATS["glass"], 0.0)
    combined_boxes(f"STUDY_WINDOW_MULLIONS_{index}", [
        ((x, 2.55, -5.80), (0.07, 3.55, 0.08)),
        ((x - 0.86, 2.55, -5.80), (0.055, 3.55, 0.08)),
        ((x + 0.86, 2.55, -5.80), (0.055, 3.55, 0.08)),
        ((x, 1.95, -5.80), (3.28, 0.06, 0.08)),
        ((x, 3.25, -5.80), (3.28, 0.06, 0.08)),
    ], MATS["black"])
    arch_curve(f"STUDY_WINDOW_ARCH_{index}", x, 3.55, -5.80, 1.66, MATS["brass"])
    # Layered curtain panels give real parallax around each opening.
    for side in (-1, 1):
        curtain_x = x + side * 1.86
        folds = [((curtain_x + side * offset, 2.75, -5.18), (0.11, 4.35, 0.36)) for offset in (0.0, 0.14, 0.28, 0.42)]
        combined_boxes(f"STUDY_CURTAIN_{index}_{side}", folds, MATS["fabric"])
        cylinder(f"STUDY_CURTAIN_TIE_{index}_{side}", (curtain_x + side * 0.18, 2.40, -5.02), 0.10, 0.30, MATS["brass"], 20)

if not LOCKED_PANORAMA.is_file():
    raise RuntimeError(f"Locked study panorama missing: {LOCKED_PANORAMA}")
panorama_image = bpy.data.images.load(str(LOCKED_PANORAMA), check_existing=True)
panorama_mat = bpy.data.materials.new("STUDY_LOCKED_DUSK_VIEW_MATERIAL")
panorama_mat.use_nodes = True
nodes = panorama_mat.node_tree.nodes
nodes.clear()
panorama_output = nodes.new("ShaderNodeOutputMaterial")
panorama_shader = nodes.new("ShaderNodeBsdfPrincipled")
panorama_texture = nodes.new("ShaderNodeTexImage")
panorama_texture.image = panorama_image
panorama_shader.inputs["Roughness"].default_value = 0.96
panorama_mat.node_tree.links.new(panorama_texture.outputs["Color"], panorama_shader.inputs["Base Color"])
panorama_emission = panorama_shader.inputs.get("Emission Color") or panorama_shader.inputs.get("Emission")
if panorama_emission:
    panorama_mat.node_tree.links.new(panorama_texture.outputs["Color"], panorama_emission)
panorama_strength = panorama_shader.inputs.get("Emission Strength")
if panorama_strength:
    panorama_strength.default_value = 0.48
panorama_mat.node_tree.links.new(panorama_shader.outputs["BSDF"], panorama_output.inputs["Surface"])
panorama_mat["lockedFormalDependency"] = True
sky_vertices = [(-10.0, 0.25, -6.35), (10.0, 0.25, -6.35), (10.0, 6.10, -6.35), (-10.0, 6.10, -6.35)]
skyline = mesh_object("STUDY_LOCKED_DUSK_EXTERIOR", sky_vertices, [(0, 1, 2, 3)], panorama_mat)
while skyline.data.uv_layers:
    skyline.data.uv_layers.remove(skyline.data.uv_layers[0])
uv_layer = skyline.data.uv_layers.new(name="STUDY_DUSK_VIEW_UV")
uv_by_vertex = {0: (0.18, 0.18), 1: (0.82, 0.18), 2: (0.82, 0.91), 3: (0.18, 0.91)}
for polygon in skyline.data.polygons:
    for loop_index in polygon.loop_indices:
        vertex_index = skyline.data.loops[loop_index].vertex_index
        uv_layer.data[loop_index].uv = uv_by_vertex[vertex_index]
skyline["lockedFormalDependency"] = True
skyline["sourceHashAuthority"] = "ASSET_REGISTRY.travelStudyPanorama.sha256"

# Bespoke library joinery and hundreds of individually authored book volumes.
for index, (side, z) in enumerate(((-1, -2.80), (-1, 1.25), (-1, 5.30), (1, -2.80), (1, 1.25), (1, 5.30))):
    side_bookcase(f"STUDY_BOOKCASE_{index}", side, z, 3.25)

# South gallery doors and console composition.
box("STUDY_ENTRY_DOOR_LEFT", (-1.28, 2.35, 12.58), (2.20, 4.42, 0.20), MATS["walnut_dark"], 0.08)
box("STUDY_ENTRY_DOOR_RIGHT", (1.28, 2.35, 12.58), (2.20, 4.42, 0.20), MATS["walnut_dark"], 0.08)
combined_boxes("STUDY_ENTRY_DOOR_PANELS", [
    ((x, y, 12.44), (1.62, 1.25, 0.06)) for x in (-1.28, 1.28) for y in (1.20, 2.85)
], MATS["walnut"])
for x in (-0.25, 0.25):
    sphere(f"STUDY_ENTRY_HANDLE_{x}", (x, 2.10, 12.31), (0.075, 0.075, 0.075), MATS["brass"], 20, 10)
# A bespoke room-title transom gives the return wall a deliberate identity in
# the playable orbit.  This is authored geometry and typography inside the
# formal environment, not a UI label or development proxy.
box("STUDY_ENTRY_TITLE_TRANSOM", (0.0, 4.88, 12.44), (5.45, 0.62, 0.09), MATS["walnut_dark"], 0.075)
combined_boxes("STUDY_ENTRY_TITLE_INLAY", [
    ((0.0, 5.155, 12.385), (5.02, 0.035, 0.025)),
    ((0.0, 4.605, 12.385), (5.02, 0.035, 0.025)),
    ((-2.49, 4.88, 12.385), (0.035, 0.55, 0.025)),
    ((2.49, 4.88, 12.385), (0.035, 0.55, 0.025)),
], MATS["brass"])
text_mesh("STUDY_ENTRY_TITLE", "THE TRAVEL STUDY", (0.0, 4.885, 12.37), 0.265, MATS["goldprint"], "south")
box("STUDY_SOUTH_CONSOLE", (-5.6, 0.94, 12.25), (3.15, 1.65, 0.62), MATS["walnut"], 0.10)
combined_boxes("STUDY_SOUTH_CONSOLE_DRAWERS", [((-6.25 + index * 0.65, 1.18, 11.91), (0.54, 0.36, 0.06)) for index in range(3)], MATS["walnut_dark"])
for x in (-6.25, -5.60, -4.95):
    sphere(f"STUDY_CONSOLE_HANDLE_{x}", (x, 1.18, 11.86), (0.045, 0.045, 0.045), MATS["brass"], 16, 8)
lamp("STUDY_SOUTH_LAMP", -5.6, 11.75, 2.35)

# Central command desk, carved facade, chair and final interaction props.
box("STUDY_DESK_TOP", (0.0, 1.02, -1.75), (5.25, 0.23, 1.82), MATS["walnut"], 0.13)
box("STUDY_DESK_BLOTTER", (0.0, 1.15, -1.52), (2.55, 0.035, 0.96), MATS["navy"], 0.05)
for side in (-1, 1):
    box(f"STUDY_DESK_PEDESTAL_{side}", (side * 1.72, 0.53, -1.75), (1.15, 0.93, 1.45), MATS["walnut_dark"], 0.08)
    for row, y in enumerate((0.36, 0.68, 0.91)):
        box(f"STUDY_DESK_DRAWER_{side}_{row}", (side * 1.72, y, -0.995), (0.89, 0.22, 0.06), MATS["walnut"], 0.035)
        sphere(f"STUDY_DESK_PULL_{side}_{row}", (side * 1.72, y, -0.94), (0.04, 0.04, 0.04), MATS["brass"], 16, 8)
box("STUDY_DESK_MODESTY", (0.0, 0.57, -2.51), (2.25, 0.78, 0.12), MATS["walnut"], 0.05)
combined_boxes("STUDY_DESK_INLAY", [
    ((0.0, 0.58, -2.445), (1.72, 0.045, 0.04)),
    ((0.0, 0.85, -2.445), (1.72, 0.045, 0.04)),
    ((-0.86, 0.715, -2.445), (0.04, 0.31, 0.04)),
    ((0.86, 0.715, -2.445), (0.04, 0.31, 0.04)),
], MATS["brass"])
tufted_chair("STUDY_DESK_CHAIR", 0.0, -3.48)
lamp("STUDY_DESK_LAMP", -1.72, -1.68, 2.28)
box("STUDY_LETTER_BOX", (1.55, 1.30, -1.93), (0.82, 0.34, 0.48), MATS["walnut_dark"], 0.06)
combined_boxes("STUDY_LETTER_BOX_DIVIDERS", [((1.55 + dx, 1.48, -1.93), (0.035, 0.35, 0.46)) for dx in (-0.24, 0.0, 0.24)], MATS["brass"])

# The one canonical passport: premium vertical proportion, layered leather
# covers, page block, spine and vector-derived canonical brand geometry. It is
# part of the formal scene candidate, not a proxy or an AI-rasterized logo.
box("STUDY_CANONICAL_PASSPORT_PAGE_BLOCK", (0.22, 1.205, -1.10), (0.56, 0.055, 0.82), MATS["paper"], 0.035, -4.0)
box("STUDY_CANONICAL_PASSPORT_BOTTOM_COVER", (0.22, 1.180, -1.10), (0.62, 0.035, 0.88), MATS["navy"], 0.045, -4.0)
box("STUDY_CANONICAL_PASSPORT_TOP_COVER", (0.22, 1.250, -1.10), (0.62, 0.035, 0.88), MATS["navy"], 0.045, -4.0)
box("STUDY_CANONICAL_PASSPORT_SPINE", (-0.085, 1.220, -1.12), (0.055, 0.105, 0.84), MATS["navy"], 0.025, -4.0)
combined_boxes("STUDY_CANONICAL_PASSPORT_GOLD_FRAME", [
    ((0.22, 1.272, -0.705), (0.50, 0.012, 0.022)),
    ((0.22, 1.272, -1.495), (0.50, 0.012, 0.022)),
    ((-0.020, 1.272, -1.10), (0.022, 0.012, 0.78)),
    ((0.460, 1.272, -1.10), (0.022, 0.012, 0.78)),
], MATS["goldprint"])
canonical_emblem_mesh("STUDY_CANONICAL_PASSPORT_EMBLEM", (0.22, 1.283, -1.18), 0.29)
text_mesh("STUDY_CANONICAL_PASSPORT_TITLE_ZH", "世界心动护照", (0.22, 1.285, -0.91), 0.068, MATS["goldprint"], "up", Path("/System/Library/Fonts/STHeiti Medium.ttc"), True)
text_mesh("STUDY_CANONICAL_PASSPORT_TITLE_EN", "WORLD HEART\nPASSPORT", (0.22, 1.285, -0.79), 0.052, MATS["goldprint"], "up", Path("/System/Library/Fonts/Supplemental/Arial.ttf"), True)

# The one canonical globe and its dedicated brass/wood stand.
cylinder("STUDY_GLOBE_TABLE_TOP", (4.20, 0.78, -1.48), 0.86, 0.16, MATS["walnut"], 64)
cylinder("STUDY_GLOBE_TABLE_COLUMN", (4.20, 0.40, -1.48), 0.15, 0.74, MATS["walnut_dark"], 32)
cylinder("STUDY_GLOBE_TABLE_BASE", (4.20, 0.11, -1.48), 0.62, 0.16, MATS["brass"], 48)
sphere("STUDY_CANONICAL_GLOBE", (4.20, 1.80, -1.48), (0.78, 0.78, 0.78), MATS["globe"], 64, 32)
torus("STUDY_CANONICAL_GLOBE_MERIDIAN", (4.20, 1.80, -1.48), 0.84, 0.035, MATS["brass"], (math.radians(90), 0, math.radians(18)))
torus("STUDY_CANONICAL_GLOBE_EQUATOR", (4.20, 1.80, -1.48), 0.80, 0.018, MATS["goldprint"], (0, 0, 0))
cylinder("STUDY_CANONICAL_GLOBE_AXIS", (4.20, 1.80, -1.48), 0.035, 1.98, MATS["brass"], 20)
for y in (0.93, 2.67):
    sphere(f"STUDY_GLOBE_FINIAL_{y}", (4.20, y, -1.48), (0.07, 0.07, 0.07), MATS["brass"], 20, 10)

# Lounge and foreground depth behind the spawn route.
sofa("STUDY_WEST_SOFA", -4.85, 5.55)
box("STUDY_LOUNGE_TABLE", (-1.95, 0.48, 5.50), (2.15, 0.18, 1.20), MATS["walnut"], 0.12)
for x in (-2.72, -1.18):
    for z in (5.10, 5.90):
        cylinder(f"STUDY_LOUNGE_TABLE_LEG_{x}_{z}", (x, 0.22, z), 0.055, 0.44, MATS["brass"], 18)
tufted_chair("STUDY_EAST_READING_CHAIR", 5.10, 5.45, 180.0)
lamp("STUDY_READING_LAMP", 6.35, 5.85, 2.32)
box("STUDY_READING_SIDE_TABLE", (6.35, 0.62, 4.55), (0.86, 0.14, 0.86), MATS["walnut"], 0.10)
cylinder("STUDY_READING_SIDE_BASE", (6.35, 0.30, 4.55), 0.30, 0.55, MATS["brass"], 32)

# Plant, frames, archive boxes and desk stationery add close-range production
# detail without importing any third-party asset pack.
cylinder("STUDY_PLANTER", (-5.85, 0.38, -3.95), 0.50, 0.72, MATS["brass"], 40)
for index, (dx, dy, dz, scale) in enumerate((
    (-0.28, 1.05, 0.02, (0.42, 0.78, 0.24)),
    (0.20, 1.18, 0.05, (0.38, 0.92, 0.22)),
    (-0.02, 1.42, -0.04, (0.48, 0.70, 0.28)),
    (0.36, 1.02, -0.08, (0.32, 0.62, 0.20)),
)):
    sphere(f"STUDY_PLANT_LEAF_{index}", (-5.85 + dx, dy, -3.95 + dz), scale, MATS["foliage"], 24, 12)
for index, (x, y, z, facing) in enumerate(((-8.78, 3.65, 8.7, "east"), (8.78, 3.65, 8.8, "west"), (-6.7, 3.65, 12.72, "north"), (6.7, 3.65, 12.72, "north"))):
    box(f"STUDY_ART_FRAME_{index}", (x, y, z), (0.10 if facing in {"east", "west"} else 1.45, 1.75, 1.45 if facing in {"east", "west"} else 0.10), MATS["brass"], 0.04)
    box(f"STUDY_ART_PANEL_{index}", (x + (0.04 if facing == "east" else -0.04 if facing == "west" else 0.0), y, z - (0.04 if facing == "north" else 0.0)), (0.05 if facing in {"east", "west"} else 1.15, 1.44, 1.15 if facing in {"east", "west"} else 0.05), MATS["navy"], 0.02)
for index, (x, z) in enumerate(((-6.9, 8.0), (-5.8, 8.0), (5.9, 8.0), (7.0, 8.0))):
    box(f"STUDY_ARCHIVE_BOX_{index}", (x, 0.32, z), (0.86, 0.58, 0.62), MATS["walnut_dark"], 0.05)
    box(f"STUDY_ARCHIVE_LABEL_{index}", (x, 0.38, z - 0.335), (0.42, 0.18, 0.025), MATS["paper"], 0.02)
for index, (x, z, mat_key) in enumerate(((-0.75, -1.15, "paper"), (-0.92, -1.28, "book_blue"), (0.85, -1.65, "paper"))):
    box(f"STUDY_DESK_DOCUMENT_{index}", (x, 1.19 + index * 0.008, z), (0.54, 0.018, 0.38), MATS[mat_key], 0.018, (-12 + index * 13))
cylinder("STUDY_PEN_CUP", (1.18, 1.34, -1.18), 0.11, 0.28, MATS["brass"], 24)
for index, dx in enumerate((-0.05, 0.0, 0.05)):
    cylinder(f"STUDY_PEN_{index}", (1.18 + dx, 1.57, -1.18), 0.012, 0.42, MATS["black"], 12)

# Contract semantics and collision/navigation-compatible helper geometry.
collision_root = empty("collision_static", (0.0, 0.0, 0.0))
collision_specs = [
    ("collision_desk", (0.0, 1.05, -1.75), (5.45, 2.10, 2.05)),
    ("collision_globe_table", (4.20, 0.82, -1.48), (1.82, 1.64, 1.82)),
    ("collision_west_lounge", (-4.85, 0.82, 5.55), (3.55, 1.64, 1.75)),
    ("collision_east_reading", (5.10, 0.82, 5.45), (1.55, 1.64, 1.55)),
    ("collision_west_joinery", (-8.45, 2.50, 2.0), (1.10, 5.00, 14.2)),
    ("collision_east_joinery", (8.45, 2.50, 2.0), (1.10, 5.00, 14.2)),
    ("collision_north_wall", (0.0, 2.50, -5.55), (18.0, 5.0, 0.38)),
    ("collision_south_wall", (0.0, 2.50, 13.02), (18.0, 5.0, 0.38)),
]
for name, location, dimensions in collision_specs:
    helper = box(name, location, dimensions, MATS["black"], parent=collision_root)
    helper.display_type = "WIRE"
    helper.hide_render = True
    helper["helperType"] = "collision"

navmesh = box("navmesh", (0.0, 0.025, 1.42), (14.4, 0.025, 12.45), MATS["floor"])
navmesh.display_type = "WIRE"
navmesh.hide_render = True
navmesh["helperType"] = "navigation"
camera_bounds = box("camera_bounds", (0.0, 5.0, 3.70), (22.0, 11.0, 23.0), MATS["black"])
camera_bounds.display_type = "WIRE"
camera_bounds.hide_render = True
camera_bounds["helperType"] = "camera_bounds"
player_spawn = empty("player_spawn", (0.0, 0.08, 4.70))
player_spawn["deterministic"] = True
interaction_passport = empty("interaction_passport", (0.20, 0.08, -0.32))
interaction_passport["radiusMeters"] = 2.1
interaction_globe = empty("interaction_globe", (3.25, 0.08, 0.15))
interaction_globe["radiusMeters"] = 2.4


def aim_at(obj: bpy.types.Object, target: Vector) -> None:
    obj.rotation_euler = (target - obj.location).to_track_quat("-Z", "Y").to_euler()


# Source-only lighting rigs are excluded from GLB. Runtime PBR uses the shared
# Babylon light rig; these lights exist solely for fixed-view art review.
for index, (position, target, energy, size, color) in enumerate([
    ((0.0, 5.25, 3.4), (0.0, 0.8, -0.5), 920.0, 6.0, (1.0, 0.55, 0.27)),
    ((-7.2, 4.2, 5.0), (-3.5, 1.0, 3.0), 620.0, 4.0, (1.0, 0.43, 0.20)),
    ((7.0, 4.1, 2.0), (3.5, 1.2, -0.5), 650.0, 4.0, (1.0, 0.48, 0.22)),
    ((0.0, 4.0, -6.5), (0.0, 2.0, -1.5), 760.0, 6.0, (0.24, 0.40, 0.84)),
    ((0.0, 4.5, 11.5), (0.0, 1.2, 4.7), 480.0, 4.0, (0.60, 0.36, 0.22)),
    ((0.0, 4.4, 9.2), (0.0, 2.1, 12.6), 720.0, 4.5, (1.0, 0.52, 0.25)),
]):
    data = bpy.data.lights.new(f"STAGE4E_STUDY_AREA_{index}", "AREA")
    data.energy = energy
    data.shape = "DISK"
    data.size = size
    data.color = color
    light = bpy.data.objects.new(f"STAGE4E_STUDY_AREA_{index}", data)
    bpy.context.collection.objects.link(light)
    light.location = game_world(*position)
    aim_at(light, game_world(*target))
    light["sourceOnly"] = True

camera_data = bpy.data.cameras.new("STAGE4E_STUDY_EVIDENCE_CAMERA")
camera_data.lens = 34
camera_data.sensor_width = 36
camera = bpy.data.objects.new("STAGE4E_STUDY_EVIDENCE_CAMERA", camera_data)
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
    "tool": "STAGE_4E_BUTLER_STUDY_SOURCE_BUILD",
    "source": str(SOURCE_BLEND),
    "assetStatus": root["assetStatus"],
    "renderableMeshes": len(renderable_meshes),
    "triangles": triangles,
    "materials": len({material for obj in renderable_meshes for material in obj.data.materials if material}),
    "textures": len(images),
    "semanticNodes": [
        "DAY1_STUDY_ROOT", "walkable_ground", "collision_static", "player_spawn",
        "camera_bounds", "navmesh", "interaction_passport", "interaction_globe",
    ],
    "uniquePassportCount": 1,
    "uniqueGlobeCount": 1,
    "lockedPanoramaModified": False,
}
print(json.dumps(report, indent=2))
