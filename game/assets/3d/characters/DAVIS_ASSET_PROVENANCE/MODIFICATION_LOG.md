# Davis asset modification log

Status: `FORMAL_ACCEPTED`

## Build and identity

- Blender 5.2.0 LTS with official MPFB2 2.0.17.
- Authored a distinct contemporary adult male Davis phenotype rather than cloning
  the accepted player: oval/deeper face, defined chin and cheekbones, narrower
  eyes, short dark-brown hair and a 1.86 m rest-pose target.
- Retained the MPFB Game Engine humanoid rig: 53 bones with finger chains.
- Selected traceable MakeHuman CC0 components: young Caucasian male 2 skin,
  high-poly brown-light eyes, eyebrow002, eyelashes01, short02 hair,
  male_casualsuit01 and shoes04.
- Permanently removed helper geometry and clothing-hidden body vertices.

## Art direction and photographer prop

- Rebuilt the outfit presentation as a muted burgundy shirt, slate trousers,
  brown waist detail and dark city shoes with packed logo-free base-color maps.
- Separated joined shirt/trouser faces by an authored waist band and fitted shoe
  uppers inside trouser cuffs to remove visible intersections.
- Authored an unbranded compact camera body, grip, viewfinder, dial, three-part
  lens, glass and closed neck strap; these are Davis prop geometry, not a proxy
  character or temporary GLB.
- Bound the rigid camera kit to the final animation skeleton in rest pose, after
  skeleton adoption, so all pieces survive glTF export as one coherent prop.
- Packed all used textures; maximum dimension is 2048 px.
- Rotated the semantic root so authored forward resolves to glTF/Babylon `-Z`
  while preserving `+Y` runtime up.

## Animation

Source package: Quaternius Universal Animation Library[Standard], CC0.

- `Idle` <- `Idle_Loop`, frames 0–60, loop
- `Dialogue` <- `Idle_Talking_Loop`, frames 0–70, loop

Both clips are baked onto the final 53-bone rig. Horizontal root motion is zero;
Davis world position and facing remain owned by the runtime actor.

## Export and evidence

- Editable packed source: `assets/3d/source/characters/davis/davis_source.blend`
- Runtime GLB: `assets/3d/characters/davis_rig.glb`
- Evidence: `M3.5_EVIDENCE/STAGE_3_DAVIS/01_front.png` through
  `08_runtime_test_environment.png`
- Clean Blender re-import: 15 meshes, 1 armature, 7 skinned meshes, 13 materials,
  13 resolved textures, 92,336 triangles, exact Idle/Dialogue actions,
  1.819 m loaded idle height, `upDot=1`, `forwardDot=1`, no validation errors.
- Stage 3 acceptance remains separate from overall M3.5 Production Visual PASS;
  the formal Times Square environment remains outside this asset candidate.
- Babylon 9.22.2 runtime acceptance on 2026-08-28 reported `davis_rig: READY`,
  drove the canonical trigger into Dialogue, advanced the existing checkpoint
  from 5/10 to 6/10, restored Idle/normal play and emitted no browser warning or
  error. The environment correctly remained `times_square_day1: MISSING`.
