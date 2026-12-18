# Times Square Day 1 Source Intake

Expected source delivery: an editable Blender scene, licensed/original texture and signage sources, collision/navigation helper meshes and a signed/recorded provenance entry.

Required export: a review candidate resolving every M3.5 semantic node, followed
by a separate byte-identity promotion into `assets/3d/scenes/times_square_day1.glb`.
See `docs/assets/TIMES_SQUARE_DAY1_PRODUCTION_SPEC.md` before export.

## Stage 4B current intake

- Editable source: `times_square_day1_source.blend`
- Review-only export: `times_square_day1_candidate.glb`
- Textures: `textures/`
- Provenance: `TIMES_SQUARE_CANDIDATE_PROVENANCE/`
- Evidence: `M3.5_EVIDENCE/STAGE_4B_TIMES_SQUARE_REFINEMENT` and
  `M3.5_EVIDENCE/STAGE_5_TIMES_SQUARE_RUNTIME`
- Candidate status: `FORMAL_CANDIDATE / STAGE5_RUNTIME_ACCEPTED / IMMUTABLE_REVIEW_EVIDENCE`
- Formal slot status: `FORMAL_ACCEPTED / STAGE5_FORMAL_PROMOTION_ACCEPTED`
- Formal runtime evidence: `M3.5_EVIDENCE/STAGE_5_FORMAL_PROMOTION`

The review GLB deliberately remains in the source intake directory as immutable
candidate evidence. Its exact bytes were promoted to the runtime formal slot
only after the separate promotion review was executed and recorded; future
changes must create a new candidate hash and repeat that gate.
