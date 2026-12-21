"""Run the project's original Blender builders in a private scratch directory.

The two locked panoramas are absent in fed0a62. Leave them untouched and
omit their cycloramas here. finish_scenes.py builds independent 3D horizons.
"""
import argparse
import shutil
import sys
import tempfile
from pathlib import Path

import bpy
from midtown import add_midtown

SCENES = {
    "times_square_day1": ("world", "times_square"),
    "new_york_harbor_day1": ("harbor", "harbor"),
    "butler_study": ("study", "study"),
}


def build(repo: Path, dest: Path, scratch: Path, scene_id: str):
    folder, source = SCENES[scene_id]
    directory = repo / "tools/blender" / folder
    builder = directory / f"build_{source}_candidate.py"
    exporter = directory / f"export_{source}_candidate.py"
    code = builder.read_text().replace("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT")
    # Fix the inward-facing normals on the existing combined box strips.
    code = code.replace("for index in face) for face in base_faces",
                        "for index in reversed(face)) for face in base_faces")
    if source == "times_square":
        code = (code.replace("obj.data.bevel_resolution = 2",
                             "obj.data.bevel_resolution = 1\n    obj.data.resolution_u = 8")
                .replace('0.54, MATS["paint_ivory"]', '0.54, MATS["neon_blue"]')
                .replace('0.52, MATS["paint_ivory"]', '0.52, MATS["neon_gold"]')
                .replace('(0, 4.10, -13.66), 0.43, MATS["paint_ivory"]',
                         '(0, 4.0, -11.71), 0.48, MATS["neon_gold"]'))
    if source in ("harbor", "study"):
        first = code.index("if not LOCKED_PANORAMA.is_file():")
        last = code.index("def aim_at(" if source == "harbor" else "# Bespoke library", first)
        code = code[:first] + 'del root["lockedPanoramaDependency"]\n' + code[last:]
    if source == "harbor":
        code = code.replace('min_x, max_x = -26.0, 26.0', 'min_x, max_x = -62.0, 62.0')
        code = code.replace('min_z, max_z = -28.0, -5.2', 'min_z, max_z = -62.0, -5.2')
        code = code.replace('faces.append((a, a + 1, a + stride + 1, a + stride))',
                            'faces.append((a, a + stride, a + stride + 1, a + 1))')
    for relative in ["CANONICAL_BRAND_ASSETS.json", "assets/brand/world-heart-passport-emblem.svg"]:
        (scratch / relative).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(repo / relative, scratch / relative)

    sys.argv = [str(builder), "--", "--project-root", str(scratch)]
    state = {"__name__": "__main__"}
    exec(compile(code, str(builder), "exec"), state)
    if source == "times_square":
        add_midtown(state)
    # Blender exports a Bump node's scalar height texture as an RGB normal
    # map. Avoid reusing base colour as a tangent vector in GLTF.
    for mat in bpy.data.materials:
        if mat.use_nodes:
            for n in list(mat.node_tree.nodes):
                if n.type == "BUMP":
                    mat.node_tree.nodes.remove(n)
    # Project custom box strips and converted signage before batching.
    for obj in bpy.context.scene.objects:
        if obj.type != "MESH" or obj.data.uv_layers:
            continue
        mesh = obj.data
        uv = mesh.uv_layers.new(name="UVMap")
        for face in mesh.polygons:
            normal_axis = max(range(3), key=lambda i: abs(face.normal[i]))
            axes = [i for i in range(3) if i != normal_axis]
            points = [mesh.vertices[mesh.loops[k].vertex_index].co for k in face.loop_indices]
            low = [min(pt[i] for pt in points) for i in axes]
            for k, v in zip(face.loop_indices, points):
                uv.data[k].uv = tuple((v[i]-l)/max(2.5,max(p[i] for p in points)-l) for l,i in zip(low, axes))
    bpy.context.view_layer.update()
    sys.argv = [str(exporter), "--", "--output", str(dest / f"{scene_id}.glb")]
    # The exporters batch meshes from a set. Fix the active object and join
    # order across processes without changing the project's check thresholds.
    export_code = exporter.read_text().replace(
        "for obj in hierarchy if obj.type", "for obj in sorted(hierarchy, key=lambda o:o.name) if obj.type"
    )
    export_code = export_code.replace("export_yup=True,", "export_yup=True, export_image_format='JPEG', export_image_quality=90,")
    exec(compile(export_code, str(exporter), "exec"), {"__name__": "__main__"})


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("repo", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("scenes", nargs="*")
    args = parser.parse_args()
    for asset in args.scenes or SCENES:
        with tempfile.TemporaryDirectory(prefix="day1-build-") as tmp:
            build(args.repo.resolve(), args.output.resolve(), Path(tmp), asset)
