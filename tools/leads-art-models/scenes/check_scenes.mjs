// Use the exact repo's inspector functions. No release manifests are modified.
import { build } from 'esbuild'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { NullEngine, Scene, Logger, LoadAssetContainerAsync } from '@babylonjs/core'
import '@babylonjs/loaders/glTF/index.js'
import validator from 'gltf-validator'

const [repo, dist] = process.argv.slice(2)
const game = path.resolve(repo, 'client/src/game')
const bundle = await build({
  stdin: {
    contents: `
      export {findFormalAssetSlot} from "./AssetReplacementResolver"
      export {inspectImportedAsset, validateFormalAssetCandidate} from "./FormalAssetLoader"
      export {inspectDay1SceneRuntimeContract} from "./FormalDay1SceneIntegration"
      export {inspectTimesSquareRuntimeContract} from "./FormalTimesSquareIntegration"
    `,
    resolveDir: game,
    loader: 'ts',
  },
  define: { 'import.meta.env.VITE_WHP_ASSET_BASE_URL': '""' },
  platform: 'node', format: 'esm', treeShaking: true, bundle: true, write: false,
})
const lib = await import('data:application/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
Logger.LogLevels = Logger.ErrorLogLevel
const engine = new NullEngine()
const results = []
for (const [id, expected] of Object.entries({
  new_york_harbor_day1: {PLAYER_SPAWN:[0,9], INTERACTION_ANCHOR:[11.3,6.2], interaction_manhattan:[15,4]},
  times_square_day1: {PLAYER_SPAWN:[0,16], INTERACTION_ANCHOR:[-1.5,-4.8], davis_anchor:[-1.5,-7.2]},
  butler_study: {PLAYER_SPAWN:[0,4.7], INTERACTION_ANCHOR:[.2,-.32], interaction_globe:[3.25,.15]}
})) {
  const scene = new Scene(engine)
  const bytes = new Uint8Array(readFileSync(path.join(dist,id+'_lh.glb')))
  const {issues} = await validator.validateBytes(bytes, {format:"glb", maxIssues:1000})
  assert.equal(issues.numErrors + issues.numWarnings, 0, JSON.stringify(issues.messages.slice(0,3)))
  const loaded = await LoadAssetContainerAsync(bytes, scene, { pluginExtension: '.glb' })
  loaded.addAllToScene()
  assert(!scene.useRightHandedSystem)
  for (const node of [...loaded.meshes,...loaded.transformNodes]) node.computeWorldMatrix(true)
  for (const [name,[x,z]] of Object.entries(expected)) {
    const p=scene.getNodeByName(name).getAbsolutePosition()
    assert(Math.hypot(p.x-x,p.z-z)<0.001 && Math.abs(p.y-.08)<0.001, name+' at '+p.toString())
  }
  for (const name of ['WALKABLE','COLLISION_ROOT']) {
    assert(scene.getNodeByName(name).getChildMeshes().length>0)
  }
  const slot = lib.findFormalAssetSlot(id)
  const summary = lib.inspectImportedAsset(slot,loaded)
  const errors = lib.validateFormalAssetCandidate(slot,summary)
  const result = id==='times_square_day1'
    ? lib.inspectTimesSquareRuntimeContract(scene, loaded, summary.nodeNames)
    : lib.inspectDay1SceneRuntimeContract(scene, id, loaded, summary.nodeNames)
  assert.deepEqual(errors,[])
  assert.deepEqual(result.errors,[])
  const visible = loaded.meshes.filter(m => m.getTotalVertices()>0 && !/^(collision_|camera_bounds|navmesh)/i.test(m.name))
  results.push({
    id, status: 'CANDIDATE', sha256:createHash('sha256').update(bytes).digest('hex'),
    bytes:bytes.length, visibleMeshes:visible.length, visibleTriangles:visible.reduce((n,m)=>n+m.getTotalIndices()/3,0),
    images:JSON.parse(Buffer.from(bytes.slice(20,20+new DataView(bytes.buffer).getUint32(12,true))).toString()).images.length,
    collisionMeshes:scene.getNodeByName('COLLISION_ROOT').getChildMeshes().length,
    verifiedLHPositionsXZ: expected, khronosErrors:issues.numErrors, khronosWarnings:issues.numWarnings,
    importErrors:errors, spatialErrors:result.errors,
  })
  scene.dispose()
}
engine.dispose()
console.log(JSON.stringify({mode:'Babylon NullEngine LH + project import/spatial checks', results},null,2))
