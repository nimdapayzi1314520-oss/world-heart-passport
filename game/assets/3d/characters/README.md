# Formal character runtime exports

This directory accepts validated runtime character GLBs only. A delivered file begins as `FORMAL_CANDIDATE`, must have a complete record in `../ASSET_PROVENANCE.json`, and may become `FORMAL_ACCEPTED` only after the production validator and runtime acceptance matrix pass.

Accepted M3.5 vertical-slice slots:

- `player_rig.glb` — `FORMAL_ACCEPTED`
- `davis_rig.glb` — `FORMAL_ACCEPTED`

Day 1 release slot awaiting real delivery:

- `npc_archetypes.glb` — `MISSING_FORMAL`; must include accepted `Idle` and
  `Walk` clips plus matching provenance/runtime evidence.

Do not place procedural humanoids, primitives, unknown-license downloads or DEV_PROXY assets here.
