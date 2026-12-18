"""Render formal-character evidence. The temporary ground/light rig is never a game asset."""
import math
import os
import sys
import bpy
from mathutils import Vector


def argument(name):
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if name not in args:
        raise RuntimeError(f"Missing required argument: {name}")
    return args[args.index(name) + 1]


def optional_argument(name, default):
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    return args[args.index(name) + 1] if name in args else default


source = os.path.abspath(argument("--input"))
output = os.path.abspath(argument("--output"))
role = optional_argument("--role", "player").strip().lower()
if role not in {"player", "davis"}:
    raise RuntimeError(f"Unsupported formal character role: {role}")
stage = "STAGE_3" if role == "davis" else "STAGE_2"
required_actions = ["Idle", "Dialogue"] if role == "davis" else ["Idle", "Walk", "Run", "Interact", "Dialogue"]
if not os.path.isfile(source):
    raise RuntimeError(f"A real {role} GLB is required before rendering acceptance evidence")
os.makedirs(output, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=source)
root = (
    bpy.data.objects.get("M3_5_DAVIS_ROOT") or bpy.data.objects.get("DAVIS_ROOT")
    if role == "davis"
    else bpy.data.objects.get("M3_5_PLAYER_ROOT") or bpy.data.objects.get("PLAYER_ROOT")
)
hierarchy = [root, *root.children_recursive] if root else list(bpy.context.scene.objects)
meshes = [obj for obj in hierarchy if obj.type == "MESH"]
armature = next((obj for obj in hierarchy if obj.type == "ARMATURE"), None)
if not meshes or armature is None:
    raise RuntimeError("Candidate must contain mesh and armature")

corners = [obj.matrix_world @ Vector(corner) for obj in meshes for corner in obj.bound_box]
minimum = Vector((min(p.x for p in corners), min(p.y for p in corners), min(p.z for p in corners)))
maximum = Vector((max(p.x for p in corners), max(p.y for p in corners), max(p.z for p in corners)))
center = (minimum + maximum) * .5
height = maximum.z - minimum.z

bpy.ops.mesh.primitive_plane_add(size=8, location=(0, 0, 0))
ground = bpy.context.object
ground.name = f"{stage}_RENDER_ONLY_GROUND"
ground_mat = bpy.data.materials.new(f"{stage}_RENDER_ONLY_GROUND_MATERIAL")
ground_mat.diffuse_color = (.035, .045, .055, 1)
ground.data.materials.append(ground_mat)
bpy.ops.object.light_add(type="AREA", location=(-2.5, -3.8, 3.2))
bpy.context.object.data.energy = 500
bpy.context.object.data.shape = "DISK"
bpy.context.object.data.size = 4
bpy.ops.object.light_add(type="AREA", location=(2.8, -2.6, 2.4))
bpy.context.object.data.energy = 300
bpy.context.object.data.size = 3
bpy.ops.object.light_add(type="AREA", location=(0, 3.4, 2.8))
bpy.context.object.data.energy = 350
bpy.context.object.data.size = 3.5
bpy.ops.object.camera_add()
camera = bpy.context.object
bpy.context.scene.camera = camera

def aim(obj, point):
    obj.rotation_euler = ((point - obj.location).to_track_quat("-Z", "Y")).to_euler()

for light in (obj for obj in bpy.context.scene.objects if obj.type == "LIGHT"):
    aim(light, center)

scene = bpy.context.scene
scene.render.engine = "BLENDER_EEVEE"
scene.render.resolution_x = 900
scene.render.resolution_y = 1200
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
if scene.world is None:
    scene.world = bpy.data.worlds.new(f"{stage}_RENDER_WORLD")
scene.world.color = (.012, .018, .028)

views = {
    "01_front": (0, maximum.y + height * 1.55, center.z),
    "02_back": (0, minimum.y - height * 1.55, center.z),
    "03_left": (minimum.x - height * 1.55, center.y, center.z),
    "04_right": (maximum.x + height * 1.55, center.y, center.z),
    "05_three_quarter": (-height * 1.05, maximum.y + height * 1.2, center.z),
}
armature.data.pose_position = "REST"
if armature.animation_data:
    armature.animation_data.action = None
scene.frame_set(0)
for name, position in views.items():
    camera.location = position
    aim(camera, center)
    scene.render.filepath = os.path.join(output, f"{name}.png")
    bpy.ops.render.render(write_still=True)

for index, action_name in enumerate(required_actions, start=6):
    action = bpy.data.actions.get(action_name)
    if action is None:
        raise RuntimeError(f"Missing action for evidence render: {action_name}")
    armature.animation_data_create()
    armature.data.pose_position = "POSE"
    armature.animation_data.action = action
    scene.frame_set(round(sum(action.frame_range) / 2))
    camera.location = (-height * .9, maximum.y + height * 1.25, center.z)
    aim(camera, center)
    scene.render.filepath = os.path.join(output, f"{index:02d}_{action_name}.png")
    bpy.ops.render.render(write_still=True)

scene.frame_set(1)
runtime_index = 6 + len(required_actions)
scene.render.filepath = os.path.join(output, f"{runtime_index:02d}_runtime_test_environment.png")
bpy.ops.render.render(write_still=True)
print(f"{stage}_ACCEPTANCE_RENDERS: {output}")
