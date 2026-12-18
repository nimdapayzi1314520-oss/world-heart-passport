"""List disconnected geometry components in the formal outfit source."""
import json

import bpy
from mathutils import Vector


obj = bpy.data.objects["PLAYER_TRAVEL_OUTFIT"]
mesh = obj.data
adjacency = [set() for _ in mesh.vertices]
for edge in mesh.edges:
    a, b = edge.vertices
    adjacency[a].add(b)
    adjacency[b].add(a)
remaining = set(range(len(mesh.vertices)))
components = []
while remaining:
    seed = remaining.pop()
    stack = [seed]
    indices = [seed]
    while stack:
        current = stack.pop()
        for neighbor in adjacency[current]:
            if neighbor in remaining:
                remaining.remove(neighbor)
                stack.append(neighbor)
                indices.append(neighbor)
    points = [mesh.vertices[index].co for index in indices]
    components.append({
        "vertices": len(indices),
        "min": [min(point[axis] for point in points) for axis in range(3)],
        "max": [max(point[axis] for point in points) for axis in range(3)],
        "center": [sum(point[axis] for point in points) / len(points) for axis in range(3)],
    })
print("OUTFIT_COMPONENTS=" + json.dumps(sorted(components, key=lambda item: item["vertices"], reverse=True), indent=2))
