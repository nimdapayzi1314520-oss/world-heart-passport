# World Heart Passport 3D — Stage 5 Progress Report

Stage: `5 — ENVIRONMENT QUALITY CONTRACT`
Status: `PASS — FORMAL TIMES SQUARE VERTICAL SLICE ACCEPTED`
Updated: 2026-08-29

## Scope and classification

Stage 5 first executed the real Stage 4B Times Square GLB in Babylon through an
explicit development-only `reviewRoot`. After that candidate passed the runtime
contract, the exact reviewed bytes were promoted to
`assets/3d/scenes/times_square_day1.glb`; a separate formal run now enables
`formalRoot` only after the formal import and spatial validation pass. The
development review route remains available only for candidate review and never
expands the existing `DEV_PROXY`.

Reviewed candidate SHA-256:
`15bf5604192391387defa60b1197ffa4d12ca5dc31b3b63265a271c311fe43d2`.

Formal promotion classification:

- Candidate source: `FORMAL_CANDIDATE_STAGE5_RUNTIME_ACCEPTED` (immutable review evidence)
- Formal Times Square slot: `FORMAL_ACCEPTED`
- Formal runtime: `FORMAL / READY`
- Atomic roots: `formal=ON`, `review=OFF`, `proxy=OFF`
- Aggregate Day 1 release: `IN PROGRESS`
- Overall Production Visual PASS: `NOT CLAIMED`
- Formal GLB SHA-256: `15bf5604192391387defa60b1197ffa4d12ca5dc31b3b63265a271c311fe43d2`

## Defects found and repaired

The first runtime spatial audit found two hidden helper defects in the otherwise
valid Stage 4B art export:

1. The 11m navigation width excluded the existing `city_coordinate` route point
   at x=7.2m. The authored helper was widened to 17m.
2. The earlier camera bounds did not contain the complete navigation footprint
   plus the runtime's 14m maximum orbit radius. They were expanded to
   48m × 16m × 64m.

The source and candidate were rebuilt once after those repairs. The clean
Blender re-import then returned zero errors. Runtime Player and Davis positions
are now ray-grounded against the imported `walkable_ground`; helper-node y
offsets are not reused as character foot height.

## Runtime integration

- Development endpoint: `/__stage5__/times_square_day1_candidate.glb`
- Endpoint class header: `FORMAL_CANDIDATE`
- Endpoint formal readiness header: `false`
- Candidate import: PASS
- Existing formal manifest validation: PASS
- Semantic root/extras validation: PASS
- Atomic roots: `review=ON`, `formal=OFF`, `proxy=OFF`
- Failure path: candidate is disposed and unchanged DEV_PROXY is restored
- Production behavior: `stage5Review=1` is ignored when `import.meta.env.DEV`
  is false
- Production build/preview: PASS; the review URL returns only the SPA HTML
  fallback with no candidate headers, no Stage 5 inspector and no browser error
- Formal promotion gate: `pnpm world:check:stage5:promotion` PASS; formal and
  public copies are byte-identical to the reviewed candidate

The imported nodes replace runtime navigation bounds, Player spawn, Davis
anchor and interaction anchor only. Story state and save state remain owned by
the existing systems.

## Spatial acceptance

| Check | Result |
|---|---|
| Deterministic spawn `(0, 0, 16)` | PASS |
| Spawn ray hits `walkable_ground` | PASS |
| Navigation bounds `x -8.5..8.5`, `z -12.5..18.5` | PASS |
| Spawn, city coordinate, Davis trigger and Davis anchor inside navigation | PASS |
| Boundary clamp prevents leaving navigation footprint | PASS |
| Four major collision regions reject blocked movement | PASS |
| Davis grounded at `(-1.5, 0, -7.2)` | PASS |
| Davis interaction anchor/radius `(-1.5, 0, -4.8) / 2.9m` | PASS |
| Camera bounds contain navigation plus 14m orbit | PASS |

## Import and performance record

- Babylon: 9.22.2 / WebGL2
- Surface: local macOS in-app Chromium
- Fresh acceptance server: Vite `--force`; zero browser warnings/errors
- Observed import time: 364.8–668.6ms
- Visible static batches: 136
- Visible triangles: 133,800
- Runtime materials: 38
- Project-authored source images: 29
- Runtime active texture bindings: 68
- Collision meshes: 4
- Sustained capture: 180 samples / 180 seconds
- Average FPS: 60
- Minimum FPS: 59.8
- Sustained maximum Draw Calls: 91
- Maximum observed Draw Calls including Davis encounter: 105
- Times Square Draw Call budget: 180

An earlier hot-reloaded Vite process returned HTML for two Babylon shader
requests after dependency re-optimization. That process was rejected as
evidence. A new forced-optimization process was started, and only its clean
three-minute capture is recorded above.

## Player, Davis and save checkpoint

- Formal Player readiness: `READY`
- Formal Davis readiness: `READY`
- Davis faces the Player and enters the accepted Dialogue clip: PASS
- Canonical line: `Sorry——你刚刚走进我的镜头了。`
- Runtime checkpoint: 5/10 -> 6/10
- Next guidance: Heartline Hotel
- Dedicated immediate Davis save/reload regression: PASS
- Locked opening and complete Day 1 save/migration regressions: PASS

The `demo=times_square` fixture intentionally resets on page load and is used
only for a deterministic formal actor/dialogue capture. The ordinary non-demo
run was separately resumed through the locked opening continuation, Harbor
interaction, Manhattan transition and formal Times Square reload; persistence
is proved by the real `GameStateStore` save/reload tests. The formal promotion
record keeps these evidence classes separate.

## Evidence

- Machine-readable record:
  `M3.5_EVIDENCE/STAGE_5_TIMES_SQUARE_RUNTIME/RUNTIME_ACCEPTANCE.json`
- Spawn/performance view: `01_spawn_runtime.jpg`
- Canonical dialogue view: `02_davis_dialogue.jpg`
- 180-sample performance view: `03_checkpoint_performance.jpg`
- 6/10 checkpoint view: `04_davis_checkpoint.jpg`
- Gate: `pnpm world:check:stage5`
- Formal promotion evidence: `M3.5_EVIDENCE/STAGE_5_FORMAL_PROMOTION/FORMAL_RUNTIME_ACCEPTANCE.json`
- Formal promotion screenshots: `01_formal_root_dialogue.png`,
  `02_formal_checkpoint_6_of_10.png`, `03_non_demo_formal_reload.png`
- Formal promotion gate: `pnpm world:check:stage5:promotion`

## Verification commands

- `pnpm check`: PASS
- `pnpm test`: PASS; full acceptance suite including real formal GLBs
- `pnpm world:check:stage4b:production`: PASS; clean Blender re-import,
  zero validator errors
- `pnpm world:check:stage5`: PASS
- `pnpm formal:check:player:production`: PASS
- `pnpm formal:check:davis:production`: PASS
- `pnpm verify:m21-assets`: PASS; locked cinematic hashes unchanged
- `pnpm build`: PASS; existing large-chunk warning retained for later loading
  optimization
- `pnpm formal:check:production`: PASS; Blender 5.2.0 LTS, zero validator errors
- `pnpm world:check:stage5:promotion`: PASS; exact candidate/formal/public hash,
  provenance, formal runtime evidence and locked-media integrity all match

## Exit authority

Stage 5 formal Times Square vertical-slice acceptance is complete.

Allowed to proceed: `YES — remaining Day 1 release-gate work`.

Not yet authorized: aggregate Day 1 release approval, overall Production Visual
PASS, Delivery Candidate status or Day 2–30 content. The development candidate
route and DEV_PROXY fallback must remain available for development diagnostics;
they cannot be used as release art. Any future environment change must produce a
new hash and repeat the formal promotion gate.
