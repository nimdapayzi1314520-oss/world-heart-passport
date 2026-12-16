# Formal scene runtime exports

This directory accepts validated runtime scene GLBs only. Source files and license records belong under `../source/`; every runtime export requires provenance and begins as `FORMAL_CANDIDATE`.

Accepted formal runtime slots:

- `times_square_day1.glb` — `FORMAL_ACCEPTED`; exact Stage 5 promotion hash is
  recorded in `../ASSET_PROVENANCE.json`.
- `new_york_harbor_day1.glb` — `FORMAL_ACCEPTED`; exact Stage 4D promotion hash
  and runtime evidence are recorded in `../ASSET_PROVENANCE.json` and
  `../../../DAY1_RELEASE_EVIDENCE/STAGE_4C_HARBOR/FORMAL_RUNTIME_ACCEPTANCE.json`.
- `butler_study.glb` — `FORMAL_ACCEPTED`; exact Stage 4E promotion hash and
  post-promotion formal runtime evidence are recorded in
  `../ASSET_PROVENANCE.json` and
  `../../../DAY1_RELEASE_EVIDENCE/STAGE_4C_BUTLER_STUDY/FORMAL_RUNTIME_ACCEPTANCE.json`.

Day 1 release slots awaiting real delivery:

- `heartline_lobby.glb` — `MISSING_FORMAL`
- `heartline_room.glb` — `MISSING_FORMAL`
- `../characters/npc_archetypes.glb` — `MISSING_FORMAL` (shared Day 1 character
  slot; its contract lives outside this scene directory).

Their hierarchy and runtime requirements are defined in
`../../DAY1_RELEASE_ASSET_CONTRACT.json`. A merely present file is not publicized
or activated until provenance and matching runtime evidence pass.

The Study formal environment contains the accepted embedded passport and globe;
standalone prop slots remain missing. Panorama images and programmatic geometry
are not formal scene GLBs.
