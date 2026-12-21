"""Produce standalone Babylon LH scene candidates from the Blender exports."""
import argparse
import json
import math
import random
import struct
from pathlib import Path

import numpy as np
from east_river import add_bridge

PRIMARY = {
    "new_york_harbor_day1": "interaction_harbor_imprint",
    "times_square_day1": "interaction_davis",
    "butler_study": "interaction_passport",
}


class Scene:
    def __init__(self, path):
        buf = path.read_bytes()
        magic, version, length, size, kind = struct.unpack_from("<4sIII4s", buf)
        assert (magic, version, length, kind) == (b"glTF", 2, len(buf), b"JSON")
        self.doc = json.loads(buf[20:20+size])
        self.bin = bytearray(buf[28+size:])
        self.nodes = self.doc["nodes"]
        self.root = self.nodes[self.doc["scenes"][0]["nodes"][0]]
        assert self.root["extras"]["formalAssetReady"] == False
        self.name = path.stem

    def save(self, path):
        self.doc["buffers"][0]["byteLength"] = len(self.bin)
        body = json.dumps(self.doc, separators=(",", ":"), allow_nan=False).encode()
        body += b" " * (-len(body) % 4)
        head = struct.pack("<4sIII4s", b"glTF", 2, 28+len(body)+len(self.bin), len(body), b"JSON")
        path.write_bytes(head + body + struct.pack("<I4s", len(self.bin), b"BIN\x00") + self.bin)

    def add(self, key, value):
        self.doc[key].append(value)
        return len(self.doc[key]) - 1

    def attr(self, values, *, index=False, normalized=False, bounds=False):
        count, width = values.shape
        view = self.add("bufferViews", {
            "buffer": 0, "byteOffset": len(self.bin), "byteLength": values.nbytes,
            "target": 34963 if index else 34962,
        })
        self.bin.extend(values.tobytes())
        self.bin.extend(b"\x00" * (-len(self.bin) % 4))
        a = {"bufferView": view, "count": count, "type": "SCALAR" if index else f"VEC{width}",
             "componentType": {"B": 5121, "H": 5123, "f": 5126}[values.dtype.char]}
        if bounds:
            a.update(min=values.min(axis=0).tolist(), max=values.max(axis=0).tolist())
        if normalized:
            a["normalized"] = True
        return self.add("accessors", a)

    def aliases(self):
        root = self.root
        root["extras"].update({
            "coordinateVariant": "X-premirrored for Babylon AUTO left-handed import",
            "candidateRole": "REVIEW_ONLY", "formalAssetReady": False,
            "primaryInteraction": PRIMARY[self.name],
        })
        by_name = {n["name"]: i for i, n in enumerate(self.nodes)}
        for alias, existing in [("WALKABLE", "walkable_ground"), ("COLLISION_ROOT", "collision_static")]:
            old = by_name[existing]
            wrapper = self.add("nodes", {"name": alias, "children": [old]})
            children = root["children"]
            children[children.index(old)] = wrapper
        self.nodes[by_name["player_spawn"]]["name"] = "PLAYER_SPAWN"
        target = self.nodes[by_name[PRIMARY[self.name]]]
        target.setdefault("children", []).append(self.add("nodes", {
            "name": "INTERACTION_ANCHOR",
            "extras": {"interaction": target["name"], "radiusMeters": target["extras"]["radiusMeters"]},
        }))
        invisible = self.add("materials", {
            "name": "Non-rendering spatial helpers", "alphaMode": "MASK", "alphaCutoff": 0.5,
            "pbrMetallicRoughness": {"baseColorFactor": [0, 0, 0, 0], "metallicFactor": 0},
        })
        for node in self.nodes:
            if "mesh" in node and node.get("extras", {}).get("helperType"):
                for prim in self.doc["meshes"][node["mesh"]]["primitives"]:
                    prim["material"] = invisible
                    prim["attributes"].pop("TEXCOORD_0", None)

    def reflect(self):
        # Conjugate all local TRS transforms by S=diag(-1,1,1), then
        # reflect each shared accessor once. The semantic root stays unit scale.
        for n in self.nodes:
            assert "matrix" not in n
            if "translation" in n:
                n["translation"][0] *= -1
            if "rotation" in n:
                x, y, z, w = n["rotation"]
                n["rotation"] = [x, -y, -z, w]
        seen = set()
        for mesh in self.doc["meshes"]:
            for p in mesh["primitives"]:
                assert p.get("mode", 4) == 4
                for name, idx in [("INDEX", p["indices"]), *p["attributes"].items()]:
                    if idx in seen or name not in ("INDEX", "POSITION", "NORMAL", "TANGENT"):
                        continue
                    seen.add(idx)
                    a = self.doc["accessors"][idx]
                    bv = self.doc["bufferViews"][a["bufferView"]]
                    assert "byteStride" not in bv and "sparse" not in a
                    width = {"SCALAR": 1, "VEC3": 3, "VEC4": 4}[a["type"]]
                    dtype = {5121: "u1", 5123: "<u2", 5125: "<u4", 5126: "<f4"}[a["componentType"]]
                    data = np.frombuffer(self.bin, dtype, a["count"]*width,
                                         bv.get("byteOffset", 0)+a.get("byteOffset", 0))
                    if name == "INDEX":
                        tri = data.reshape(-1, 3)
                        tri[:, [1, 2]] = tri[:, [2, 1]]
                    else:
                        data[::width] *= -1
                        if name == "TANGENT":
                            data[3::width] *= -1
                        if "min" in a:
                            a["min"][0], a["max"][0] = -a["max"][0], -a["min"][0]

    def horizon(self):
        if self.name == "times_square_day1":
            return
        study = self.name == "butler_study"
        verts, colors, faces = [], [], []
        rng = random.Random(4817 if study else 4816)

        def strip(points, tones):
            start = len(verts)
            verts.extend(points)
            colors.extend(tones)
            for i in range(1, len(points)-1):
                faces.extend((start, start+i, start+i+1))

        def panel(x1, x2, y1, y2, z, low, high=None):
            high = high or low
            strip([(x1,y1,z), (x2,y1,z), (x2,y2,z), (x1,y2,z)], [low,low,high,high])

        # Two banks of individually setback towers in atmospheric perspective.
        # Study windows frame a closer, cooler skyline. Harbor has rippling glare.
        radius = 22 if study else 81
        span = 18 if study else 84
        swatches = [(-2, "ffd594"), (2, "ffae76"), (6, "e67468"),
                    (10, "72587b"), (18, "293456"), (24, "151f3b")] if study else [
            (-3, "ffc585"), (6, "ffdf91"), (14, "ff9768"), (24, "ac687d"),
            (42, "475786"), (72, "1a3058")]
        for (y, lo), (yy, hi) in zip(swatches, swatches[1:]):
            for i in range(48):
                a, b = (i-24)*math.pi/24, (i-23)*math.pi/24
                x1, z1 = radius*math.sin(a), -radius*math.cos(a)
                x2, z2 = radius*math.sin(b), -radius*math.cos(b)
                strip([(x1,y,z1), (x2,y,z2), (x2,yy,z2), (x1,yy,z1)], [lo,lo,hi,hi])
        scale = .235 if study else 1
        sun = (-14 if study else 19)*scale
        sy, sr = (15 if study else 13)*scale, 3.1*scale
        disc = [(sun+math.cos(a)*sr, sy+math.sin(a)*sr, -radius*.93)
                for a in [i*math.pi/32 for i in range(64)]]
        strip(disc, ["fff8cf"]*len(disc))
        for i in range(68):
            x, y = rng.uniform(-55,55)*scale, rng.uniform(13,35)*scale
            d = rng.uniform(.8,6.5)*scale
            strip([(x-d,y,-radius*.86), (x,y+.19*scale,-radius*.86),
                   (x+d,y-.07*scale,-radius*.86)], ["ffce96","ffbb88","f99d7e"])
        for layer in range(2):
            x = -span
            while x < span:
                w = rng.uniform(1.3,4.2)*scale
                z = -radius*(.64-.18*layer) + rng.uniform(-.7,.7)*scale
                h = rng.uniform(3.0, 12.5 if not layer else 6.8)*scale
                if abs(x/scale-4)<2:
                    h *= 1.65
                shade = rng.choice(["855465","704962","ad6871"] if not layer else
                                   ["2d3351","373856","403658","343c5c"])
                edge = "bf7375" if not layer else "704d68"
                roof = h
                for j in range(1 + int(rng.random()<.48) + int(h>9*scale)):
                    k = j*.16*w
                    panel(x+k, x+w-k, -.8 if not j else h-.2*scale, roof, z, shade)
                    panel(x+w-k-w*.135, x+w-k, -.8 if not j else h-.2*scale, roof, z+.01, edge)
                    if roof > 10*scale:
                        panel(x+w*.46, x+w*.49, roof-.08*scale, roof+1.35*scale, z, shade)
                    h, roof = roof, roof+w*.35
                for _ in range(rng.randint(5,15)):
                    xx = x + rng.uniform(.12,.78)*w
                    yy = rng.uniform(.07,.7)*h
                    panel(xx,xx+.093*w,yy,yy+.07*scale,z+.033, rng.choice(["ffd99f","dd957a","f8b385"]))
                x += w + .03*scale
        if not study:
            add_bridge(strip)
            for _ in range(285):
                z = -rng.uniform(7.0,35.5)
                x = (9-z)*.24 + rng.gauss(0,2)
                d = rng.uniform(.04,.7)
                strip([(x-d,-.275,z), (x+d,-.275,z), (x,-.275,z+.15)],
                      ["df9367","e7a673","ffda83"])
        # Existing game-world -> semantic-root-local map is a Y half-turn.
        pos = np.array(verts, dtype="<f4") * np.array([-1,1,-1], dtype="<f4")
        rgb = np.array([list(bytes.fromhex(c)) for c in colors], dtype=float)/255
        color = np.round(np.where(rgb<=.04045, rgb/12.92, ((rgb+.055)/1.055)**2.4)*255).astype("u1")
        rgba = np.column_stack([color, np.full(len(verts),255,dtype="u1")])
        assert len(verts)<65535
        idx = np.array(faces, dtype="<u2").reshape(-1,1)
        if "KHR_materials_unlit" not in self.doc.setdefault("extensionsUsed", []):
            self.doc["extensionsUsed"].append("KHR_materials_unlit")
        # Grain from the project-authored ivory paper/paint material softens
        # interpolation bands and keeps the skyline fully texture-backed.
        name = "STUDY_IVORY_PAPER" if study else "HARBOR_FERRY_IVORY"
        ivory = next(m for m in self.doc["materials"] if m.get("name") == name)
        grain = ivory["pbrMetallicRoughness"]["baseColorTexture"]
        uv = pos[:, :2] / (3.1 if study else 10.7)
        mat = self.add("materials", {
            "name": "Dusk | atmospheric perspective", "doubleSided": True,
            "extensions": {"KHR_materials_unlit": {}},
            "pbrMetallicRoughness": {"metallicFactor": 0, "baseColorTexture": grain},
        })
        prim = {"attributes": {"POSITION": self.attr(pos,bounds=True), "COLOR_0": self.attr(rgba,normalized=True), "TEXCOORD_0": self.attr(uv)},
                "indices": self.attr(idx,index=True), "material": mat}
        mesh = self.add("meshes", {"name": "Distant architecture", "primitives": [prim]})
        self.root["children"].append(self.add("nodes", {"name": "DAY1_DUSK_SKYLINE", "mesh": mesh}))
        self.root["extras"]["visibleTriangles"] += len(faces)//3
        self.root["extras"]["batchedRenderableMeshes"] += 1
        self.root["extras"]["desktopDrawCallProxy"] += 1
        self.root["extras"]["horizon"] = "Original vertex-colour skyline; no locked panorama"


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("raw", type=Path)
    parser.add_argument("dest", type=Path)
    args = parser.parse_args()
    args.dest.mkdir(exist_ok=True, parents=True)
    for file in sorted(args.raw.glob("*.glb")):
        scene = Scene(file)
        scene.aliases()
        scene.horizon()
        scene.reflect()
        scene.save(args.dest / f"{file.stem}_lh.glb")
