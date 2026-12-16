# Player Rig — M3.5 Production Specification

## Intent

Create an adult male base traveler for *World Heart Passport*: 70% semi-realistic and 30% stylized. The result must read naturally in a close dialogue camera and a third-person Midtown street view. Avoid chibi, exaggerated mobile proportions, anime-only anatomy, MetaHuman photorealism, Roblox-like construction, or genre-incompatible fantasy/cyberpunk design.

## Deliverable

- File: `assets/3d/characters/player_rig.glb`
- Root: `M3_5_PLAYER_ROOT` (accepted alias: `PLAYER_ROOT`)
- Unit: 1 world unit = 1 meter; up `+Y`; authored forward `-Z`; applied root scale 1,1,1.
- Target standing height: 1.75–1.85m, including footwear. The runtime permits a 0.8–4.0m bounding diagonal only as a malformed-export guard, not an art target.

## Customization readiness

Keep logical, replaceable mesh/material groups where feasible: `hair`, `top`, `bottom`, `shoes`, `skin`. Do not bake every appearance option into an inseparable single mesh. M3.5 only requires the male base; this structure protects future avatar customization without adding unsupported variants now.

## Rig

Use a conventional humanoid skeleton: hips, spine, chest, neck, head, left/right upper arms, lower arms, hands, upper legs, lower legs, feet. Finger bones are optional for M3.5 and preferred for future interaction quality. At least one skeleton and one skinned render mesh are mandatory.

## Required clips

Exact semantic clip names, case-insensitive only:

| Clip | Intent |
|---|---|
| `Idle` | subtle breathing/weight shift; no exaggerated loop |
| `Walk` | normal city stride, stable planted feet |
| `Run` | controlled urban run, not athletic sprint |
| `Interact` | neutral hand interaction usable for object or NPC context |
| `Dialogue` | restrained conversational body motion usable for all approved lines |

The runtime blends Idle↔Walk at 0.24s, Walk↔Run at 0.22s, movement→Dialogue at 0.30–0.32s, and Dialogue→Idle at 0.28s. `Interact` returns to Idle after its authored duration. Foot sliding and severe deformation are visual QA items; they cannot be auto-passed by import validation.

## Materials

Use final PBR-compatible materials with packed, GLB-resident textures. Every renderable mesh needs a material and at least one ready texture. No absolute image paths, missing textures, negative scale, or non-finite transforms.
