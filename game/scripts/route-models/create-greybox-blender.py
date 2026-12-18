"""Build editable Blender scenes from the first-party nine-route greybox export."""
import argparse
import json
import sys
from pathlib import Path
import bpy
from mathutils import Vector

parser = argparse.ArgumentParser()
parser.add_argument("source", type=Path)
parser.add_argument("destination", type=Path)
parser.add_argument("--glb-dir", type=Path)
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
data = json.loads(args.source.read_text(encoding="utf-8"))
assert data["schema"] == "whp.greybox-models.v1" and len(data["venues"]) == 9
args.destination.parent.mkdir(parents=True, exist_ok=True)
if args.glb_dir:
    args.glb_dir.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
default = bpy.context.scene
scenes = []
for venue in data["venues"]:
    lead = venue["leadId"]
    scene = bpy.data.scenes.new(f"{lead} - greybox")
    scenes.append(scene)
    scene["status"] = "Development greybox only. Not formal art."
    scene["title"] = venue["title"]
    scene["city"] = venue["city"]
    scene["collision_bounds"] = json.dumps(venue["bounds"])
    scene["collision_obstacles"] = json.dumps(venue["obstacles"])
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    meshes = bpy.data.collections.new("Editable venue geometry")
    checkpoints = bpy.data.collections.new("Route checkpoints and spawn")
    rig = bpy.data.collections.new("Optional Blender preview rig")
    for collection in [meshes, checkpoints, rig]:
        scene.collection.children.link(collection)
    for element in venue["meshes"]:
        mesh = bpy.data.meshes.new(element["name"])
        mesh.from_pydata(element["vertices"], [], element["faces"])
        mesh.validate()
        mesh.update()
        obj = bpy.data.objects.new(element["name"], mesh)
        meshes.objects.link(obj)
        value = element["material"]
        mat = bpy.data.materials.get(value["id"])
        if mat is None:
            mat = bpy.data.materials.new(value["id"])
            mat.diffuse_color = (*value["color"], 1)
            mat.use_nodes = True
            bsdf = mat.node_tree.nodes.get("Principled BSDF")
            bsdf.inputs["Base Color"].default_value = mat.diffuse_color
            bsdf.inputs["Roughness"].default_value = .73
            bsdf.inputs["Emission Color"].default_value = (*value["emission"], 1)
            bsdf.inputs["Emission Strength"].default_value = 1
        obj.data.materials.append(mat)
    spawn = bpy.data.objects.new("Player Spawn", None)
    spawn.empty_display_size = .32
    spawn.location = (venue["spawn"]["x"], -venue["spawn"]["z"], 0)
    checkpoints.objects.link(spawn)
    for item in venue["checkpoints"]:
        o = bpy.data.objects.new(item["id"], None)
        o.empty_display_type = "CIRCLE"
        o.empty_display_size = .33
        o.location = (item["x"], -item["z"], .05)
        o["checkpoint_id"] = item["id"]
        o["checkpoint_title"] = item["title"]
        o["checkpoint_detail"] = item["detail"]
        checkpoints.objects.link(o)
    world = bpy.data.worlds.new(lead + " ambient")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes.get("Background").inputs["Color"].default_value = (.16,.18,.23,1)
    world.node_tree.nodes.get("Background").inputs["Strength"].default_value = .55
    for name, position, power, size in [
        ("Key", (1,-5,7), 1800, 7), ("Fill", (-5,3,5), 1000, 6)
    ]:
        lighting = bpy.data.lights.new(name, "AREA")
        lighting.energy, lighting.shape, lighting.size = power, "DISK", size
        o = bpy.data.objects.new(name, lighting)
        o.location = position
        o.rotation_euler = (-o.location).to_track_quat("-Z", "Y").to_euler()
        rig.objects.link(o)
    cam = bpy.data.cameras.new("Overview")
    cam.type = "ORTHO"
    cam.ortho_scale = 16
    camera = bpy.data.objects.new("Overview", cam)
    camera.location = (7,-11,8)
    camera.rotation_euler = (Vector((0,0,.65))-camera.location).to_track_quat("-Z","Y").to_euler()
    rig.objects.link(camera)
    scene.camera = camera
    scene.render.resolution_x = 1024
    scene.render.resolution_y = 768
    if args.glb_dir:
        bpy.context.window.scene = scene
        for obj in [*meshes.objects, *checkpoints.objects]:
            obj.select_set(True)
        bpy.ops.export_scene.gltf(filepath=str((args.glb_dir / f"route-{lead}-greybox.glb").resolve()),
                                 export_format="GLB", use_selection=True, export_extras=True)
        for obj in [*meshes.objects, *checkpoints.objects]:
            obj.select_set(False)
bpy.context.window.scene = scenes[0]
bpy.data.scenes.remove(default)
bpy.ops.wm.save_as_mainfile(filepath=str(args.destination.resolve()), compress=True)
print(f"Verified export: {len(scenes)} editable Blender scenes")
