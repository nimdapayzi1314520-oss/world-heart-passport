# World Heart Passport — Visual Drift Audit

Revision: `M3.5B-REV2`
Audit date: 2026-08-30
Overall result: **ACTIVE DRIFT EXISTS; AGGREGATE VISUAL PASS BLOCKED**

This audit separates live production/runtime drift from archived reference
variation. It uses actual files, manifests, code paths and captured runtime
evidence. It does not treat DEV_PROXY geometry, a panorama or an old concept as
formal production art.

## Active drift and blockers

| Area | Classification | Evidence | Required resolution |
|---|---|---|---|
| Butler 3D identity | `ACTIVE_DRIFT / MISSING_FORMAL` | `assets/3d/characters/butler_rig.glb` is absent; the locked Butler identity exists only in `butler_intro_final.mp4`. | Produce and identity-accept a real Butler rig; do not generate a proxy and call it formal. |
| Player identity record | `ACTIVE_DRIFT / BLOCKED_REFERENCE_COMPARISON` | `player_rig.glb` is technically accepted; Stage 2 evidence exists under `M3.5_EVIDENCE/STAGE_2_PLAYER`, but no `DAY1_RELEASE_EVIDENCE/CANONICAL_IDENTITY/player_rig.json` exists. | Capture a REV2 comparison record against the approved traveler/avatar authority. |
| Davis identity record | `ACTIVE_DRIFT / BLOCKED_REFERENCE_COMPARISON` | `davis_rig.glb` is technically accepted; no REV2 identity evidence file exists. | Compare face, camera/tripod context, costume and deformation against the approved reference. |
| Times Square identity record | `ACTIVE_DRIFT / BLOCKED_REFERENCE_COMPARISON` | Formal scene and Stage 5 runtime evidence pass engineering gates, but no REV2 identity record exists. | Run the approved Midtown visual checklist and record the result. |
| Harbor identity record | `ACTIVE_DRIFT / BLOCKED_REFERENCE_COMPARISON` | Formal Harbor runtime is accepted; no REV2 identity record exists. | Run the locked-arrival continuity and maritime identity checklist. |
| Study environment | `CONTROLLED / PASS` | `DAY1_RELEASE_EVIDENCE/CANONICAL_IDENTITY/butler_study.json`; accepted GLB hash `cc37597adfb72bdaa824cdf459c90135365cab665df2908a1546c630d1e16b4f`. | Preserve exact bytes and re-run after any asset sync. |
| Study passport/globe | `CONTROLLED / PASS_EMBEDDED_ONLY` | `passport.json`, `globe.json`, Study validator and formal runtime screenshots; one passport and one Earth sphere. | Keep standalone prop slots blocked until real standalone GLBs arrive. |
| Hotel / NPC visual language | `ACTIVE_DRIFT / MISSING_FORMAL` | `heartline_lobby.glb`, `heartline_room.glb` and `npc_archetypes.glb` are absent from the release slot list. | Produce only against the REV2 identity contract. |
| Development fallback | `CONTROLLED_DEV_ONLY` | `proxyRoot` remains enabled only when a required formal load fails; normal Study evidence reports `formal=ON | review=OFF | proxy=OFF`. | Keep fallback atomic and excluded from production visual evidence. |

## Brand and singleton checks

| Check | Result | Evidence |
|---|---|---|
| Active Chinese title | `PASS` | Runtime HUD and `BrandIdentity.ts` use `世界心动护照`. |
| Active English title | `PASS` | `WORLD HEART PASSPORT` in `CANONICAL_BRAND_ASSETS.json` and active UI. |
| Forbidden title variant | `PASS — NOT FOUND IN ACTIVE TEXT/CODE` | Repository text inventory found no active `WORLD PASSPORT OF THE HEART`. |
| Canonical emblem | `PASS` | Master/runtime mirror are hash-locked to `a442f4434d6648226e3a2b2087ca085fad8f87c307cd5e53a094bc8cf59f4cff`. |
| Passport singleton | `PASS` for embedded Study | Passport contract and Study runtime report exactly one canonical passport/emblem. |
| Globe singleton | `PASS` for embedded Study | Globe contract and runtime report exactly one gameplay globe and one Earth sphere; only Earth rotates. |
| Legacy icon isolation | `PASS` | `butler_bust_passport_icon*.png` are explicitly `REFERENCE_LEGACY` and not used as the core emblem. |

## Archived reference variation

The following are retained for traceability only and are not active visual
authority:

- older Butler clothing/footwear variations and alternate face treatments;
- alternate passport covers, rainbow-heart/earth/landmark compositions and
  alternate title treatments from earlier concept or experimental material;
- `assets/ui/butler_bust_passport_icon.png` and
  `assets/ui/butler_bust_passport_icon_v2.png`;
- procedural player/Davis/crowd geometry and panorama-backed scene content when
  a formal slot is missing.

These references must not be deleted as a cleanup shortcut, but they also must
not be used to argue that an active formal slot is visually complete.

## Decision

The current drift is controlled and documented, not silently accepted. The next
production direction is **Heartline Lobby formal asset acquisition**, while the
Butler 3D identity and the missing hotel/NPC deliveries remain release blockers.
Do not start Day 2, rename a proxy, or claim aggregate `Production Visual PASS`
until the missing slots and all REV2 identity evidence have been cleared.
