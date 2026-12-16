"""Print hidden object references and hierarchy from a player source blend."""
import json
import bpy
from mathutils import Vector

references = []
seen = set()


def scan(tree, label):
    if tree is None or id(tree) in seen:
        return
    seen.add(id(tree))
    for node in tree.nodes:
        if hasattr(node, "object") and node.object:
            references.append([label, node.name, node.type, node.object.name])
        if node.type == "GROUP" and node.node_tree:
            scan(node.node_tree, f"{label}/{node.name}")


for material in bpy.data.materials:
    scan(material.node_tree, material.name)

scene_objects = set(bpy.context.scene.objects)
mesh_stats = []
for obj in bpy.context.scene.objects:
    if obj.type != "MESH":
        continue
    points = [obj.matrix_world @ Vector(corner) for corner in obj.bound_box]
    mesh_stats.append({
        "name": obj.name,
        "bounds": {
            "min": [min(point[index] for point in points) for index in range(3)],
            "max": [max(point[index] for point in points) for index in range(3)],
        },
        "vertices": len(obj.data.vertices),
        "polygons": len(obj.data.polygons),
        "materials": [material.name if material else None for material in obj.data.materials],
        "modifiers": [{
            "name": modifier.name,
            "type": modifier.type,
            "object": getattr(modifier, "object", None).name if getattr(modifier, "object", None) else None,
            "vertexGroup": getattr(modifier, "vertex_group", None),
            "invert": getattr(modifier, "invert_vertex_group", None),
            "showRender": modifier.show_render,
        } for modifier in obj.modifiers],
        "parent": obj.parent.name if obj.parent else None,
    })
print("PLAYER_SOURCE_INSPECT=" + json.dumps({
    "objects": [[obj.name, obj.type, obj.users, obj in scene_objects] for obj in bpy.data.objects],
    "objectReferences": references,
    "materials": [[material.name, material.users] for material in bpy.data.materials],
    "meshes": mesh_stats,
    "actions": [{
        "name": action.name,
        "frameRange": list(action.frame_range),
        "slots": [{"identifier": slot.identifier, "targetIdType": slot.target_id_type, "name": slot.name_display} for slot in action.slots],
    } for action in bpy.data.actions],
    "activeActions": [{
        "object": obj.name,
        "action": obj.animation_data.action.name if obj.animation_data and obj.animation_data.action else None,
        "slot": obj.animation_data.action_slot.identifier if obj.animation_data and obj.animation_data.action_slot else None,
    } for obj in bpy.context.scene.objects if obj.animation_data],
}, indent=2))
