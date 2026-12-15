import test from 'node:test'
import assert from 'node:assert/strict'
import { initialFitting, readFitting, serializedFitting, sceneBody, bodyErrors, safeShoppingLink, compareCandidate, rankedCandidates, transportCard, candidateFromAnalysis, draftFromMeasurements } from '../src/app/fitting.ts'
import { createFittingModel, disposeModel } from '../src/features/fitting/scene.ts'

const candidate=(overrides={})=>({id:'actual',name:'合成测试款',aid:'wheelchair',url:'https://item.jd.com/123.html',source:'合成测试说明书，非真实在售款',checkedAt:'2026-10-25T10:00:00Z',seatWidth:'42',seatDepth:'40',loadKg:'100',outerWidth:'66',weightKg:'14',confirmed:true,...overrides})
test('missing dimensions remain unknown while the scene uses explicitly illustrative proportions',()=>{const d=initialFitting();assert.equal(d.body.heightCm,'');assert.equal(sceneBody(d.body).heightCm,170);assert.equal(transportCard(d),undefined);d.body.heightCm='0';assert.equal(bodyErrors(d.body)[0].key,'heightCm');d.body.heightCm='182';assert.equal(sceneBody(d.body).heightCm,182);assert.equal(d.body.weightKg,'')})
test('local save restores view and measurements only after explicit consent, sanitizing unsafe links and excess fields',()=>{const d=initialFitting();d.body.heightCm='183';assert.equal(readFitting(serializedFitting(d)),null);d.allowSave=true;d.view.azimuth=1.2;d.candidates=[candidate({url:'javascript:alert(1)'})];const restored=readFitting(serializedFitting({...d,privateUnrelated:'never retained'}));assert.equal(restored.body.heightCm,'183');assert.equal(restored.view.azimuth,1.2);assert.equal(restored.candidates[0].url,'');assert.equal(restored.privateUnrelated,undefined);assert.equal(readFitting('invalid json'),null)})
test('platform links reject fake suffixes, credentials and insecure schemes',()=>{for(const link of ['javascript:alert(1)','http://item.jd.com/1','https://jd.com.evil.example/1','https://item.jd.com@evil.example/1','https://user:pass@item.jd.com/1'])assert.equal(safeShoppingLink(link),'');assert.equal(safeShoppingLink('https://detail.tmall.com/item.htm?id=1'),'https://detail.tmall.com/item.htm?id=1')})
test('unknown and unverified candidate facts cannot acquire a fit score or a pass',()=>{const d=initialFitting();d.body.weightKg='65';for(const c of [candidate({confirmed:false}),candidate({source:''}),candidate({sample:true})])assert.ok(compareCandidate(d,c).checks.every(row=>row.state==='unknown'));const c=candidate({seatWidth:'',seatDepth:'',loadKg:''});assert.equal(compareCandidate(d,c).known,0)})
test('overload and wrong categories are excluded before numerical proximity rankings',()=>{const d=initialFitting();d.aids=['wheelchair'];d.body.weightKg='90';d.candidates=[candidate({id:'overload',loadKg:'70'}),candidate({id:'different',aid:'cane'}),candidate({id:'usable',seatWidth:'44',seatDepth:'43'})];const rows=rankedCandidates(d);assert.equal(rows[0].candidate.id,'usable');assert.equal(rows[0].excluded,false);assert.ok(rows.slice(1).every(row=>row.excluded));assert.ok(compareCandidate(d,d.candidates[0]).checks.some(row=>row.label==='标称承重资料'&&row.state==='mismatch'))})
test('missing data cannot outrank verified candidates, and known dimensional differences sort by actual gap',()=>{const d=initialFitting();d.aids=['wheelchair'];d.body.weightKg='65';d.candidates=[candidate({id:'unknown',confirmed:false,seatWidth:'',seatDepth:'',loadKg:''}),candidate({id:'far',seatWidth:'65'}),candidate({id:'near',seatWidth:'43'})];assert.deepEqual(rankedCandidates(d).map(row=>row.candidate.id),['near','far','unknown'])})
test('body and design dimensions never become device transport facts',()=>{const d=initialFitting();d.body.heightCm='180';d.body.weightKg='88';d.parameters.seatWidth=46;d.transport.confirmed=true;d.transport.source='合成实物铭牌';assert.equal(transportCard(d),undefined);d.transport.widthCm='67';d.transport.weightKg='13';const card=transportCard(d);assert.equal(card.values.widthCm,'67');assert.equal(card.values.weightKg,'13');assert.equal(card.values.heightCm,undefined);assert.equal(card.values.batteryType,undefined);assert.equal(card.evidence.widthCm.confirmed,true);d.transport.confirmed=false;assert.equal(transportCard(d),undefined)})
test('a measurement-driven draft never invents unknown clearances or transport specifications',()=>{const d=initialFitting();d.body.hipWidthCm='44';d.body.thighLengthCm='46';const visual=draftFromMeasurements(d);assert.equal(visual.parameters.seatWidth,44);assert.equal(visual.parameters.seatDepth,46);assert.equal(visual.parameters.seatHeight,48);assert.match(visual.notes.join(''),/没有计算选配余量/);assert.equal(d.transport.widthCm,'');d.body.hipWidthCm='88';const outside=draftFromMeasurements(d);assert.equal(outside.parameters.seatWidth,42);assert.match(outside.notes.join(''),/超出当前示意模型/);assert.equal(transportCard(d),undefined)})
test('contradictory battery information and an empty aid selection cannot yield a confirmed result',()=>{const d=initialFitting();d.aids=[];d.candidates=[candidate()];assert.deepEqual(rankedCandidates(d),[]);d.transport={...d.transport,confirmed:true,source:'合成铭牌',batteryType:'none',batteryWh:'120'};assert.equal(transportCard(d),undefined)})
test('outside product width is never imported as a seat width or as a complete confirmed candidate',()=>{const product={id:'real',title:'合成解读',deviceType:'manual-wheelchair',insight:{mode:'ai',sources:[{id:'s',kind:'merchant'}],facts:[{id:'f',field:'widthCm',value:'68',sourceId:'s',verification:'quoted',confirmed:true}],resolutions:{}}};const c=candidateFromAnalysis(product);assert.equal(c.outerWidth,'68');assert.equal(c.seatWidth,'');assert.equal(c.confirmed,false);assert.equal(candidateFromAnalysis({...product,deviceType:'unknown'}),undefined);assert.equal(candidateFromAnalysis({...product,insight:{...product.insight,mode:'sample'}}),undefined)})
test('each selectable aid creates named 3D geometry and chair adjustments change the seat', () => {
  const expected = [
    ['wheelchair', '后轮轮胎'], ['walker', '助行握把'], ['crutch', '前臂拐杖'], ['cane', '盲杖上段'],
    ['power-chair', '摇杆侧'], ['rollator', '带座四轮助行车'], ['transport-chair', '后轮轮胎'],
  ]
  const d = initialFitting()
  for (const [aid, part] of expected) {
    const model = createFittingModel({ ...d, aids: [aid] })
    assert.ok(model.root.getObjectByName(part)?.isMesh, aid + ' should render ' + part)
    disposeModel(model.root)
  }
  d.aids = ['wheelchair']
  const first = createFittingModel(d)
  d.parameters.seatWidth = 65
  const second = createFittingModel(d)
  const chairA = first.root.getObjectByName('可调示意座面'), chairB = second.root.getObjectByName('可调示意座面')
  assert.notEqual(chairA.geometry.parameters.width, chairB.geometry.parameters.width)
  disposeModel(first.root)
  disposeModel(second.root)
})
