# Stage 4B Times Square Candidate Modification Log

Status: `FORMAL_CANDIDATE / NOT FORMAL_ACCEPTED`

## 2026-08-28 — original production build

- Authored a controlled Midtown-inspired street from reusable project modules.
- Added nine varied architectural masses with modeled windows, frames, cornices,
  storefronts, awnings and fictional billboard surfaces.
- Added street lamps, planters, benches, crosswalk, lane markings, bollards,
  traffic signals, fire hydrant, city-coordinate kiosk, subway entrance,
  newsstand/café frontage and two unbranded taxis.
- Added final project-authored texture files for all visible materials.
- Added `walkable_ground`, collision geometry, player spawn, Davis anchor,
  Davis interaction anchor, camera bounds and navigation-compatible helper mesh.
- Repaired evidence lighting, text orientation, taxi wheel transforms, camera
  obstruction and Davis staging visibility after rejecting the first renders.
- Exported a review-only GLB and passed clean Blender re-import.

## 2026-08-28 — Stage 4B refinement and static batching

- Increased façade depth and variation with window-light families, mullions,
  piers, bands, rooftop units, fire escapes and framed storefront glazing.
- Added a Heartline Hotel arrival frontage around the Davis encounter zone and
  improved the café interior, subway stair readability and fictional signage.
- Added road repairs, drains, sidewalk seams, street furniture, bike racks,
  poster case, café tables and vehicle detail without expanding DEV_PROXY.
- Expanded the project-authored packed texture family from 24 to 29 images.
- Preserved 399 editable renderable source meshes in the Blender source while
  exporting 136 spatial/material static batches for the review GLB.
- Preserved all required M3.5 semantic helpers as independently named nodes.
- Regenerated and manually reviewed ten evidence views after correcting subway
  occlusion, sign placement and camera-readability defects.
- Passed the Stage 4B offline art/budget gate and clean Blender re-import at
  133,800 visible triangles with zero validator errors.

## 2026-08-28 — Stage 5 helper repair and Babylon runtime acceptance

- Expanded the authored navigation helper from 11m to 17m so the existing
  `city_coordinate` route point is inside the candidate navigation footprint.
- Expanded `camera_bounds` to 48m × 16m × 64m so the complete navigation area
  plus the runtime's 14m maximum camera orbit remains enclosed.
- Re-exported the same authored environment and passed clean Blender re-import
  with 136 visible batches, 133,800 triangles, 38 materials and 29 resolved
  project-authored source images.
- Added a development-only Babylon review route with an isolated `reviewRoot`;
  `formalRoot` stayed disabled and the candidate retained
  `formalAssetReady=false` throughout the review.
- Grounded Player and Davis from the imported `walkable_ground`, bound the
  imported spawn/navigation/collision/camera/Davis semantics, and verified the
  canonical Davis encounter and 5/10 -> 6/10 checkpoint.
- Captured 180 desktop samples at 60 average FPS, 59.8 minimum FPS and 105
  maximum observed draw calls across the sustained route and Davis encounter,
  with zero warning/error in the fresh acceptance browser process.

## 2026-08-29 — formal-slot promotion and vertical-slice acceptance

- Promoted the exact reviewed candidate byte-for-byte to
  `assets/3d/scenes/times_square_day1.glb` and synchronized the same bytes to
  `client/public/assets/3d/scenes/times_square_day1.glb`.
- Preserved the immutable candidate source metadata (`FORMAL_CANDIDATE` and
  `formalAssetReady=false`) and recorded the accepted runtime classification
  separately in `M3.5_EVIDENCE/STAGE_5_FORMAL_PROMOTION`.
- Passed the production Blender contract validator, formal Babylon import and
  runtime spatial contract; the formal run enabled `formalRoot` only after
  semantic, ground, collision, navigation, camera, material and transform
  checks passed.
- Replayed the ordinary non-demo opening continuation through Harbor and
  Midtown, then verified formal Player/Davis dialogue and the 5/10 -> 6/10
  save checkpoint without changing locked cinematic hashes.

## Remaining release scope

- This closes the Times Square formal vertical-slice promotion gate only. It
  does not grant aggregate Day 1 release approval or overall Production Visual
  PASS; the wider Day 1 location, audio, playability and regression gates remain
  tracked in the master production ledger.
- The candidate file in this source directory remains immutable review evidence;
  future art changes must create a new candidate hash and repeat the promotion
  gate rather than editing the accepted runtime GLB in place.
