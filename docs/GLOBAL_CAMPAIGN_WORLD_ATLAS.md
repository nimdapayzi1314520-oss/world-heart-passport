# Global Campaign World Atlas — current build contract

## Intent

The production target is nine character routes across 30 campaign days, connected
through the ten restored cities and the shared Singapore hub. Build the world
layout first, then improve geometry, materials, lighting, characters and sound in
reviewable passes. This atlas is the routing index for that work; it does not
claim that 270 playable 3D levels have already been authored.

## Current runtime facts

- The Babylon runtime has a playable New York Day 1 slice with Davis.
- The older campaign layer already contains nine lead profiles, ten city records,
  a 30-day chapter calendar, restored timeline events, and eight post-lock route
  beats per lead. The source data lives under `client/src/v3/codex/`.
- `client/src/game/GlobalCampaignAtlas.ts` indexes these records into 270
  lead-day cells. Each cell keeps story coverage and Babylon scene readiness as
  separate fields.
- Only `davis_day_1` is marked `PLAYABLE_DAY1`. Other cells stay
  `NOT_IMPLEMENTED`, including restored story beats without a Babylon scene.
- From Day 18 onward the restored world timeline uses Singapore as the shared
  hub. Before then each lead's home city is the route location.
- Muse's submitted visual work remains candidate material until provenance,
  runtime, collision, navigation, camera and mobile performance gates pass.

## World sequence

1. **World footprint:** nine home cities + Singapore hub; route connections and
   all 270 lead-day slots are represented in the atlas.
2. **Playable backbone:** preserve the verified New York Day 1 route, then add
   one city/day slice at a time behind level-based loading and release gates.
3. **Graybox continuity:** establish city blocks, walkable routes, landmarks,
   encounter anchors, boundaries and camera-safe space before surface detail.
4. **Art integration:** apply Muse-approved visual references to each shared
   city kit; replace graybox sections incrementally with provenance-backed assets.
5. **Character and audio passes:** integrate each formal lead model, animation,
   ambience, footsteps, dialogue and music only after source/license review.
6. **Acceptance:** test movement, transitions, saves, asset unloading, touch
   landscape layout and desktop/mobile framing for every released slice.

## Status vocabulary

| State | Meaning |
|---|---|
| `RESTORED_CORE_EVENT` | Historical story timeline has a scene beat for this lead/day. |
| `SHARED_LOCK_CHOICE` | Day 21 is the shared route-selection point. |
| `RESTORED_ROUTE_BEAT` | Historical post-lock route text exists for this lead/day. |
| `RESTORED_FINAL_THEME` | Historical final theme exists for this lead. |
| `NO_AUTHORED_BEAT` | No lead-specific story beat is present in the restored source. |
| `PLAYABLE_DAY1` | An actual Babylon playable scene is currently registered and accepted for this slot. |
| `NOT_IMPLEMENTED` | No released Babylon scene exists for this lead/day cell. |

Do not convert a story beat, concept image, generated proxy or candidate GLB into
`PLAYABLE_DAY1`/runtime-ready status without the corresponding acceptance work.
