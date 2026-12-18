# Times Square Day 1 — M3.5 Production Specification

## Scope

Build a controlled Midtown/Times Square-inspired playable vertical slice, not a Manhattan simulation. It must read as spatial 3D in the core route and not as a locked panorama with floating UI. Use fictionalized signage; avoid reproducing commercial marks unnecessarily.

## Deliverable and coordinate standard

- File: `assets/3d/scenes/times_square_day1.glb`
- Unit: 1 unit = 1 meter; up `+Y`; forward `-Z`; applied root scale 1,1,1.
- Root: `M3_5_TIMES_SQUARE_ROOT` or accepted alias `ENV_ROOT`.
- Renderable bounding diagonal target: within 20–500m. This is an import sanity range; author to the actual existing Day 1 play footprint.

## Required semantic nodes

The runtime maps aliases, so author either the preferred M3.5 name or the production alias below.

| Semantic | Preferred node | Accepted alias | Purpose |
|---|---|---|---|
| root | `M3_5_TIMES_SQUARE_ROOT` | `ENV_ROOT` | formal scene root |
| walkableRoot | `walkable_ground` | `WALKABLE_ROOT` | grounded playable surface |
| collisionRoot | `collision_static` | `COLLISION_ROOT` | major building/street barrier collision |
| playerSpawn | `player_spawn` | `PLAYER_SPAWN` | deterministic safe spawn |
| davisAnchor | `davis_anchor` | `DAVIS_ANCHOR` | Davis actor placement |
| cameraBounds | `camera_bounds` | `CAMERA_BOUNDS` | camera-safe play space |
| interactionDavis | `interaction_davis` | `INTERACTION_DAVIS` | first-encounter range |
| navmesh | `navmesh` | `NAVMESH` | navigation-compatible layout |

## Content

Include street surface, sidewalk, building masses, fictional billboard/signage surfaces, street props, a controlled NPC space, Davis encounter zone, spawn safety area, collision boundaries and camera-safe zone. `walkable_ground` must prevent falling; `collision_static` must stop traversal through major buildings and barriers. Place the Davis and player semantic nodes in unobstructed, line-of-sight-safe space.

## Production targets (not test results)

| Budget | Target |
|---|---|
| Visible triangles | 120k–180k for the slice at target view |
| Draw calls | ≤180 desktop target |
| Materials | ≤45 unique scene materials |
| Texture resolution | 1k–2k typical; 4k only for a demonstrable hero need |
| Texture memory | ≤160MB working target |
| Dynamic lights | ≤6; bake/static-light where practical |
| GLB delivery size | aim ≤80MB before optional verified compression |

These are production targets to review on target desktop hardware, not fabricated measurements. Never sacrifice collision, spawn safety or core framing merely to hit a number.
