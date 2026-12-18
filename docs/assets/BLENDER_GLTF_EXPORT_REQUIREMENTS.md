# Blender → GLB Export Requirements

- Export one `.glb` per required asset; use selected objects appropriately.
- Apply critical location/rotation/scale transforms before export; no negative scale.
- Coordinate convention: meters, `+Y` up, `-Z` forward; root scale must export as 1,1,1.
- Enable animation and skinning for character files; keep required semantic clip names exact except case.
- Include materials and pack textures into GLB-compatible data. Do not rely on absolute or external texture paths.
- Keep one predictable root and use the semantic node names from the relevant production specification.
- Exclude hidden duplicate geometry, giant duplicate meshes, unused cameras/lights, and unrelated scene content.
- Export collision/navmesh/helper nodes deliberately. Helper meshes may be untextured only when named with their semantic category.
- Draco compression is optional only after Babylon browser runtime compatibility and production performance are verified.
- Before delivery, reopen the exported GLB in a clean viewer and confirm skeletons, clips, materials, textures, scale and axes.
