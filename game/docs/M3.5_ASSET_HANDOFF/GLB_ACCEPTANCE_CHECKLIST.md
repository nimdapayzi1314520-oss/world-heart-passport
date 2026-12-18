# GLB Acceptance Checklist

## Player

- [ ] GLB loads; skeleton and skinned mesh detected
- [ ] Textures and materials resolve
- [ ] `Idle`, `Walk`, `Run`, `Interact`, `Dialogue` detected
- [ ] Correct scale/orientation; no NaN transform
- [ ] No severe deformation or foot sliding in visual QA

## Davis

- [ ] GLB loads; skeleton and skinned mesh detected
- [ ] Textures and materials resolve
- [ ] `Idle`, `Dialogue` detected
- [ ] Correct scale/orientation and player eye-line

## Times Square

- [ ] GLB loads; final environment geometry and textures resolve
- [ ] Spawn, Davis anchor, walkable, collision, camera and interaction semantics resolve
- [ ] Player cannot fall through floor or pass major buildings
- [ ] Camera remains in intended space; Davis interaction has line-of-sight-safe range

## Integration

- [ ] Formal replacement changes no story state
- [ ] Existing intro → Midtown → Davis → save flow remains stable
- [ ] Development proxy fallback remains safe
- [ ] Production Visual PASS gate fails if any required GLB is absent/invalid
