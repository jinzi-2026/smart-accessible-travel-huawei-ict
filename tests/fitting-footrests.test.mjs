import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { aidOptions, initialFitting, readFitting, serializedFitting } from '../src/app/fitting.ts'
import { createFittingModel, disposeModel } from '../src/features/fitting/scene.ts'
import { poseRealisticHuman } from '../src/features/fitting/realisticHuman.ts'

const cases = [
  {height:'170',hip:'38',shin:'43',foot:'25',weight:'65',seat:48},
  {height:'145',hip:'30',shin:'30',foot:'20',weight:'40',seat:40},
  {height:'195',hip:'52',shin:'58',foot:'32',weight:'120',seat:65},
  {height:'180',hip:'40',shin:'60',foot:'28',weight:'90',seat:25},
]
function draftFor(row) {
  const draft=initialFitting()
  draft.aids=['wheelchair']
  draft.pose='seated'
  Object.assign(draft.body,{heightCm:row.height,hipWidthCm:row.hip,lowerLegCm:row.shin,footLengthCm:row.foot,weightKg:row.weight})
  draft.parameters.seatHeight=row.seat
  return draft
}
function plates(root) {
  const result=[];root.traverse(node=>{if(node.name==='足踏板')result.push(new THREE.Box3().setFromObject(node))});return result
}
function supported(foot,plate) {
  assert.ok(Math.abs(foot.min.y-plate.max.y)<.00001,`sole ${foot.min.y} should touch footrest top ${plate.max.y}`)
  assert.ok(foot.min.x>=plate.min.x-.0001&&foot.max.x<=plate.max.x+.0001,'foot width should be supported')
  assert.ok(foot.min.z>=plate.min.z-.0001&&foot.max.z<=plate.max.z+.0001,'heel and toes should remain above the footrest')
  assert.ok(plate.min.y>=.0299,'footrest must remain above the floor')
}

test('seated soles and footrests share support planes across measured leg lengths and seat heights',()=>{
  for(const row of cases){
    const model=createFittingModel(draftFor(row)),supports=plates(model.root),feet=[]
    model.placeholder.traverse(node=>{if(node.name==='足部')feet.push(new THREE.Box3().setFromObject(node))})
    assert.equal(supports.length,2)
    feet.forEach((foot,index)=>supported(foot,supports[index]))
    disposeModel(model.root)
  }
})

// Load the shipped rig without textures: rendering textures is unnecessary for
// validating posed shoe geometry, and this keeps the test entirely local.
async function localHuman() {
  const input=await fs.readFile(new URL('../public/models/person.glb',import.meta.url)),length=input.readUInt32LE(12)
  const json=JSON.parse(input.subarray(20,20+length).toString()),binary=input.subarray(28+length)
  for(const material of json.materials??[]){
    delete material.normalTexture;delete material.occlusionTexture;delete material.emissiveTexture
    if(material.pbrMetallicRoughness){delete material.pbrMetallicRoughness.baseColorTexture;delete material.pbrMetallicRoughness.metallicRoughnessTexture}
  }
  json.buffers[0].uri='data:application/octet-stream;base64,'+binary.toString('base64')
  globalThis.ProgressEvent??=class ProgressEvent {}
  return new GLTFLoader().parseAsync(JSON.stringify(json),'')
}

test('the shipped realistic shoes touch the footrests after skeletal retargeting, not just mannequin feet',async()=>{
  const asset=await localHuman(),source=asset.scene.getObjectByName('shoes01')
  assert.ok(source?.isSkinnedMesh,'the real shoe mesh must be available')
  const indices=source.geometry.getAttribute('skinIndex'),weights=source.geometry.getAttribute('skinWeight')
  for(const row of cases){
    const draft=draftFor(row),model=createFittingModel(draft),human=poseRealisticHuman(asset,draft,model.anchors,model.seated)
    const shoe=human.getObjectByName('人物-shoes01'),position=shoe.geometry.getAttribute('position'),bounds=[new THREE.Box3(),new THREE.Box3()]
    for(let i=0;i<position.count;i++){
      const sideWeights=[0,0]
      for(let j=0;j<4;j++){const name=source.skeleton.bones[indices.getComponent(i,j)]?.name??'';if(/^(foot|ball)_/.test(name))sideWeights[name.endsWith('_r')?0:1]+=weights.getComponent(i,j)}
      const side=sideWeights[0]>=.7?0:sideWeights[1]>=.7?1:-1
      if(side>=0)bounds[side].expandByPoint(new THREE.Vector3().fromBufferAttribute(position,i))
    }
    const supports=plates(model.root);bounds.forEach((foot,index)=>supported(foot,supports[index]))
    disposeModel(model.root);disposeModel(human)
  }
  disposeModel(asset.scene)
})

test('the default and wheelchair poses have level, supported shoes and independent leg rotations', async () => {
  const asset = await localHuman()
  const draft = initialFitting()
  assert.equal(draft.pose, 'standing')
  assert.deepEqual(draft.aids, [])
  const body = { ...draft.body }
  const pose = (seated) => {
    draft.pose = seated ? 'seated' : 'standing'
    draft.aids = seated ? ['wheelchair'] : []
    const model = createFittingModel(draft)
    let legs
    const human = poseRealisticHuman(asset, draft, model.anchors, model.seated, metrics => { legs = metrics })
    assert.equal(legs.length, 2)
    for (const leg of legs) {
      assert.ok(seated ? leg.kneeDegrees >= 85 && leg.kneeDegrees <= 95 : leg.kneeDegrees <= 5, JSON.stringify(leg))
      assert.ok(leg.calfFromVerticalDegrees <= 3, JSON.stringify(leg))
      assert.ok(leg.calfSkinAxisErrorDegrees <= 3, JSON.stringify(leg))
      assert.ok(leg.soleTiltDegrees !== null && leg.soleTiltDegrees <= 3, JSON.stringify(leg))
      assert.ok(leg.lowestSoleY !== null && Math.abs(leg.lowestSoleY - leg.supportY) <= .005, JSON.stringify(leg))
    }
    assert.deepEqual(draft.body, body)
    const shoe = human.getObjectByName('人物-shoes01').geometry.getAttribute('position').array.slice()
    disposeModel(model.root)
    disposeModel(human)
    return { legs, shoe }
  }
  const standing = pose(false)
  pose(true)
  assert.deepEqual(pose(false), standing)
  disposeModel(asset.scene)
})

test('posed sleeve weights stay close to both elbow joints and the wrists stay apart', async () => {
  const asset = await localHuman()
  const sources = []
  asset.scene.getObjectByName('male_casualsuit02').traverse(mesh => { if (mesh.isSkinnedMesh) sources.push(mesh) })
  assert.ok(sources.length > 0)
  for (const pose of ['standing', 'seated']) {
    const draft = initialFitting()
    draft.pose = pose
    if (pose === 'seated') draft.aids = ['wheelchair']
    const model = createFittingModel(draft)
    const human = poseRealisticHuman(asset, draft, model.anchors, model.seated)
    const sleeves = sources.map(source => ({
      source, fitted: human.getObjectByName('人物-' + source.name).geometry.getAttribute('position'),
      indices: source.geometry.getAttribute('skinIndex'), weights: source.geometry.getAttribute('skinWeight'),
    }))
    const wrists = model.anchors.wrists.map(point => new THREE.Vector3(...point))
    assert.ok(wrists[0].distanceTo(wrists[1]) >= .25)
    for (const [sideIndex, side] of ['r', 'l'].entries()) {
      const elbow = new THREE.Vector3(...model.anchors.elbows[sideIndex])
      let nearest = Infinity
      const vertex = new THREE.Vector3()
      for (const { source, fitted, indices, weights } of sleeves) {
        for (let i = 0; i < fitted.count; i++) {
          let lowerArmWeight = 0
          for (let j = 0; j < 4; j++) {
            const name = source.skeleton.bones[indices.getComponent(i, j)].name
            if (name === 'lowerarm_' + side || name === 'lowerarm_prox_' + side) lowerArmWeight += weights.getComponent(i, j)
          }
          if (lowerArmWeight >= .5) nearest = Math.min(nearest, elbow.distanceTo(vertex.fromBufferAttribute(fitted, i)))
        }
      }
      assert.ok(nearest < .09, `${pose} ${side} forearm should reach its elbow, got ${nearest} m`)
    }
    assert.ok(sleeves.every(({ fitted }) => fitted.array.every(Number.isFinite)))
    disposeModel(model.root)
    disposeModel(human)
  }
  disposeModel(asset.scene)
})

test('selecting an aid assigns a shared grip on the selected hands and curls the skinned fingers', async () => {
  const asset = await localHuman()
  const source = asset.scene.getObjectsByProperty('isSkinnedMesh', true).find(mesh => mesh.name.startsWith('Sam'))
  assert.ok(source?.isSkinnedMesh)
  const indices = source.geometry.getAttribute('skinIndex'), weights = source.geometry.getAttribute('skinWeight')
  const cases = [
    { aids: ['cane'], side: 'right', pose: 'standing', held: ['cane', undefined] },
    { aids: ['wheelchair', 'cane'], side: 'left', pose: 'seated', held: [undefined, 'cane'] },
    { aids: ['walker'], side: 'right', pose: 'standing', held: ['walker', 'walker'] },
    { aids: ['crutch'], side: 'left', pose: 'standing', held: [undefined, 'crutch'] },
  ]
  for (const { held, ...options } of cases) {
    const draft = { ...initialFitting(), ...options }
    const { root, anchors, seated } = createFittingModel(draft)
    assert.deepEqual(anchors.grips.map(grip => grip?.aid), held)
    const posed = poseRealisticHuman(asset, draft, anchors, seated)
    const relaxed = poseRealisticHuman(asset, draft, { ...anchors, grips: [] }, seated)
    const getPositions = model => model.getObjectByName('人物-' + source.name).geometry.getAttribute('position')
    const hand = getPositions(posed), reference = getPositions(relaxed)
    for (const [index, grip] of anchors.grips.entries()) {
      if (!grip) continue
      const axis = new THREE.Vector3(...grip.axis), forward = new THREE.Vector3(...grip.forward)
      const center = new THREE.Vector3(...grip.center), wrist = new THREE.Vector3(...anchors.wrists[index])
      assert.ok(Math.abs(axis.dot(forward)) < 1e-6)
      assert.ok(wrist.distanceTo(center) < .09)
      const suffix = index === 0 ? 'r' : 'l'
      const distalBone = new RegExp('^(index|middle|ring|pinky)_0[23]_' + suffix + '$')
      let nearest = Infinity, changed = 0
      const vertex = new THREE.Vector3(), original = new THREE.Vector3()
      for (let i = 0; i < indices.count; i++) {
        const fingerVertex = [0, 1, 2, 3].some(j =>
          weights.getComponent(i, j) > .5 &&
          distalBone.test(source.skeleton.bones[indices.getComponent(i, j)].name))
        if (!fingerVertex) continue
        vertex.fromBufferAttribute(hand, i)
        if (vertex.distanceTo(original.fromBufferAttribute(reference, i)) > .012) changed++
        vertex.sub(center)
        const along = vertex.dot(axis)
        if (Math.abs(along) <= .064) nearest = Math.min(nearest, Math.abs(vertex.addScaledVector(axis, -along).length() - grip.radius))
      }
      assert.ok(changed > 20, 'The selected fingers must bend in the rendered mesh')
      assert.ok(nearest < .012, 'Fingers should reach the handle surface')
    }
    for (const model of [root, posed, relaxed]) disposeModel(model)
  }
  disposeModel(asset.scene)
})

test('electric wheelchairs align the selected hand with the physical joystick', () => {
  for (const [side, index] of [['right', 0], ['left', 1]]) {
    const draft = { ...initialFitting(), aids: ['power-chair'], pose: 'seated', side }
    const model = createFittingModel(draft)
    const knob = model.root.children.find(node => node.userData.part === 'joystick')
    assert.deepEqual(knob.position.toArray(), model.anchors.grips[index].center)
    assert.equal(model.anchors.grips[index].aid, 'joystick')
    assert.equal(model.anchors.grips[1 - index], undefined)
    assert.equal(plates(model.root).length, 2)
    disposeModel(model.root)
  }
})

test('the rollator has two brakes and switches from bilateral grips to seated support', () => {
  for (const pose of ['standing', 'seated']) {
    const model = createFittingModel({ ...initialFitting(), aids: ['rollator'], pose })
    assert.equal(model.root.children.filter(node => node.userData.part === 'brake-lever').length, 2)
    assert.deepEqual(model.anchors.grips.map(grip => grip?.aid), pose === 'standing' ? ['rollator', 'rollator'] : [undefined, undefined])
    if (pose === 'seated') assert.ok(model.anchors.footSupports.every(({ center, size }) => center[1] + size[1] / 2 === 0))
    disposeModel(model.root)
  }
})

test('folded transport chairs omit the rider and report the actual narrower model bounds', () => {
  const draft = { ...initialFitting(), aids: ['transport-chair'], pose: 'seated' }
  const open = createFittingModel(draft)
  const closed = createFittingModel({ ...draft, foldedTransportChair: true })
  assert.equal(open.seated, true)
  assert.equal(closed.folded, true)
  assert.equal(closed.seated, false)
  assert.equal(closed.root.children.includes(closed.placeholder), false)
  assert.ok(closed.size.x < open.size.x && closed.size.y < open.size.y)
  assert.equal(closed.root.userData.illustrativeFoldedDimensionsCm.width, Math.ceil(closed.size.x * 100))
  for (const model of [open, closed]) disposeModel(model.root)
})

test('stored fittings drop retired options and preserve new choices and fold state', () => {
  const draft = { ...initialFitting(), allowSave: true, foldedTransportChair: true, aids: ['hearing', 'wrist', 'ankle', 'transport-chair'] }
  const restored = readFitting(serializedFitting(draft))
  assert.deepEqual(restored.aids, ['transport-chair'])
  assert.equal(restored.foldedTransportChair, true)
  assert.equal(aidOptions.length, 7)
})
