# Player asset modification log

Status: `FORMAL_ACCEPTED`

## Build

- Blender 5.2.0 LTS with official MPFB2 2.0.17.
- Generated an adult male HM08 character and applied non-default macro/detail targets for an approximately 28–32-year-old, slim-athletic traveler.
- Retained the MPFB Game Engine humanoid rig: 53 bones with finger chains.
- Selected only official MakeHuman system-pack components: young Asian male skin, high-poly/brown eyes, eyebrow004, eyelashes01, short04 hair, male_casualsuit05 and shoes05.
- Permanently removed helper geometry and clothing-hidden body vertices.

## Art direction and optimization

- Adjusted jaw, chin, cheekbones, nose, eyes, head proportions and body macros.
- Rebuilt the outfit presentation as dark navy jacket, warm ivory shirt and charcoal trousers using packed project-authored/tinted PBR base-color maps.
- Applied one controlled subdivision pass and volume-preserving smoothing to eliminate low-poly shadow breakup; final total is 46,618 triangles.
- Authored a fitted, closed brown cross-body strap mesh; no logo or branded graphic is present.
- Restored eye-texture alpha so transparent cornea texels do not obscure the brown iris.
- Packed all used textures; maximum dimension is 2048 px.
- Rotated the semantic root 180 degrees around Blender Z so the authored player
  forward resolves to glTF/Babylon `-Z`, while preserving `+Y` as runtime up.

## Animation

Source package: Quaternius Universal Animation Library[Standard], no-root-motion GLB.

- `Idle` <- `Idle_Loop`, frames 0–60, loop
- `Walk` <- `Walk_Loop`, frames 0–32, loop/in-place
- `Run` <- `Jog_Fwd_Loop`, frames 0–22, loop/in-place
- `Interact` <- `Interact`, frames 0–48, one-shot
- `Dialogue` <- `Idle_Talking_Loop`, frames 0–70, loop

Actions were sampled, retargeted and baked onto the MPFB-owned formal armature. Root
translation is zeroed so Babylon navigation owns world displacement. Idle/dialogue
lower-body rotation and Idle finger curl were restrained for the intended adult pose.

## Export and evidence

- Editable packed source: `assets/3d/source/characters/player/player_source.blend`
- Runtime GLB: `assets/3d/characters/player_rig.glb`
- Evidence: `M3.5_EVIDENCE/STAGE_2_PLAYER/01_front.png` through `11_runtime_test_environment.png`
- Clean Blender re-import: 8 meshes, 1 armature, 8 skinned meshes, 10 materials, 10 textures, five exact actions, `upDot=1`, `forwardDot=1`, no validation errors.
- Babylon runtime acceptance: semantic root, scale, `+Y` up, `-Z` forward,
  skeleton, textures and all five animation groups passed; DEV_PROXY was removed
  only after the atomic formal load completed.
- Player acceptance remains distinct from overall M3.5 Production Visual PASS; Davis and Times Square are outside Stage 2.
