import { readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'

const root = new URL('../../client/public/assets/leads-art-models/', import.meta.url)
const data = JSON.parse(readFileSync(new URL('manifest.json', root)))
const report = JSON.parse(readFileSync(new URL('validation/results.json', import.meta.url)))
const ids = ['davis','noah','luca','minato','jaewon','elian','conor','mikkel','alonso']
const expressions = ['calm','smile','blush','serious','tired','surprised']
const set = new Set()
for (const p of [...data.portraits,...data.characters,...data.scenes]) {
  const file = readFileSync(new URL(p.path, root))
  assert.equal(file.length, p.bytes, p.path)
  assert.equal(createHash('sha256').update(file).digest('hex'), p.sha256, p.path)
  assert(!set.has(p.sha256), 'Repeated asset ' + p.path)
  set.add(p.sha256)
  if (p.expression) {
    assert.equal(p.status, 'DELIVERED')
    assert.equal(file.toString('hex', 0, 8), '89504e470d0a1a0a')
    assert.deepEqual([file.readUInt32BE(16), file.readUInt32BE(20), file[24], file[25]], [512,576,8,6])
    assert.equal(p.path, 'portraits/'+p.id+'/'+p.expression+'.png')
  } else {
    assert.equal(p.status, 'CANDIDATE')
    assert.equal(p.formalAssetReady, false)
    assert(p.path.endsWith('_lh.glb'))
    assert.equal(file.toString('ascii', 0, 4), 'glTF')
    assert.equal(file.readUInt32LE(4), 2)
    const check = report.assets.find(a => a.sha256 === p.sha256)
    assert(check && !check.failure && !check.khronos.errors, p.path)
    if (p.clips) {
      for (const name of ['Idle','Walk']) {
        assert(p.clips.includes(name))
        assert(check.character.peakVertexDistanceMeters[name.toLowerCase()] > 0)
      }
      assert(check.character.skinnedMeshes && check.character.bones.includes(p.bones))
    } else {
      for (const key of ['WALKABLE','COLLISION_ROOT','PLAYER_SPAWN','INTERACTION_ANCHOR'])
        assert.deepEqual(check.nodes[key], p.nodes[key])
    }
  }
}
for (const id of ids) for (const expression of expressions)
  assert(data.portraits.some(p => p.id === id && p.expression === expression))
assert.deepEqual(data.characters.map(c=>c.id).sort(), [...ids,'player'].sort())
assert.deepEqual(data.scenes.map(s=>s.id).sort(), ['butler_study','new_york_harbor_day1','times_square_day1'])
assert.equal(set.size,67)
console.log('Verified 54 portraits, 10 skinned characters and 3 Day 1 scenes.')
