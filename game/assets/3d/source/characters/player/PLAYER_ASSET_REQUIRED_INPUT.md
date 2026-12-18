# Stage 2 — Single required external input

Stage 2 asset acquisition is paused because no art-directed, licensed character source with all required actions is available locally. Downloading MakeHuman itself would only provide a generic base and cannot satisfy the visual gate.

Provide exactly one file at:

`assets/3d/source/characters/player/player_source.blend`

The `.blend` must contain:

- one adult male character already brought beyond a raw MakeHuman/Mixamo default;
- packed or embedded source textures, maximum 2K per map;
- navy travel jacket, light neutral inner top, charcoal trousers, white sneakers and brown cross-body travel/camera strap;
- a genuine humanoid armature and skinned meshes;
- semantic object `M3_5_PLAYER_ROOT` (or `PLAYER_ROOT`), meters, +Y up, visual forward -Z, scale 1;
- feet grounded at Y=0 and an adult height of 1.5–2.2m;
- five Blender Actions named exactly `Idle`, `Walk`, `Run`, `Interact`, `Dialogue`;
- Walk and Run made in-place; Interact is a one-shot; other clips loop cleanly;
- no cameras, lights, temporary primitives, proxy objects or copyrighted logos;
- all external data packed through Blender’s **File → External Data → Pack Resources**.

Alongside the file, the owner must provide the real source URL/download record and license facts. Codex will calculate both SHA-256 values; do not invent them. MakeHuman core/exported assets are suitable when they are actually the source because the project states they are CC0, but separately downloaded community assets must retain their own CC0/CC-BY terms.

After this one file is supplied, run:

```bash
BLENDER_EXECUTABLE=/absolute/path/to/blender \
  "$BLENDER_EXECUTABLE" \
  --background assets/3d/source/characters/player/player_source.blend \
  --python tools/blender/player/export_player_glb.py -- \
  --output assets/3d/characters/player_rig.glb
```

The export is only a `FORMAL_CANDIDATE` until provenance, Blender clean re-import, runtime integration and visual renders all pass.
