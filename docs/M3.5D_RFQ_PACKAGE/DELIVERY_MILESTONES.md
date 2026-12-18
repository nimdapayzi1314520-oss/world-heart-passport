# M3.5D Commission Delivery Milestones

## M0 — Contract and source audit

Deliver the final asset list, third-party dependency register, licenses, production schedule and tool versions. No art production is accepted before licensing gaps are resolved.

Exit: provenance packet approved; scope and rights are unambiguous.

## M1 — Visual direction approval

Deliver character turnarounds/style frames and environment composition/lighting boards. These are visual-development materials, not formal runtime assets.

Exit: player, Davis and Times Square share one approved visual language; fictional signage direction approved.

## M2 — Production work-in-progress

Deliver rigged character WIPs and a spatial environment WIP with indicative materials. WIPs must remain labelled `WORK_IN_PROGRESS`; blockouts cannot become `FORMAL_ACCEPTED`.

Exit: proportions, scale, silhouette, eye-lines, street route, spawn, Davis encounter composition and camera space approved before final detail work.

## M3 — First formal candidates

Deliver editable sources, textures, animation sources and the three exact-path GLBs. Add complete records to `assets/3d/ASSET_PROVENANCE.json` with status `FORMAL_CANDIDATE`.

Exit: files are present and provenance-complete. Presence alone is not technical acceptance.

## M4 — Technical acceptance

Run `pnpm formal:check:production`, resolve all parser/contract findings and perform visual rig/deformation review.

Exit: skeletons, skinning, clips, materials, textures, semantics, scale, orientation, transforms and bounds pass. Any failure returns to M3.

## M5 — Runtime vertical-slice acceptance

Integrate into the existing `proxyRoot`/`formalRoot` architecture and execute the Day 1 path: startup → Midtown → movement → Davis → dialogue → save → reload.

Exit: collision, navigation, spawn, camera, animation transitions, Davis facing/interaction, save/load and measured desktop performance pass with no visible proxy in the formal slice.

## M6 — Final acceptance and archive

Record hashes, final licenses, source files, export notes, acceptance evidence and remaining non-blocking defects. Only after owner sign-off may each asset change from `FORMAL_CANDIDATE` to `FORMAL_ACCEPTED`.

Exit: M3.5E acceptance matrix has no P0/P1, locked media hashes remain unchanged and Production Visual PASS is supported by evidence.
