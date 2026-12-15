import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createWorkspaceService} from '../server/workspace-service.mjs'
const directory=await mkdtemp(join(tmpdir(),'accessible-workspace-'))
test.after(()=>rm(directory,{recursive:true,force:true}))
let now=Date.now();const store=createWorkspaceService({directory,now:()=>now})
test('actual correction lifecycle persists encrypted, requires capability and records an accountable resolution',async()=>{
 const item=await store.createCase({subject:'尺寸引用不一致',text:'原文宽68cm，模型提取60cm',consent:true})
 await assert.rejects(()=>store.getCase(item.id,'wrong'),/权限/)
 await assert.rejects(()=>store.reviewCase(item.id,{revision:1,status:'resolved',reviewer:'测试审核员',note:'核查完成'}),/依据/)
 const reviewed=await store.reviewCase(item.id,{revision:1,status:'resolved',reviewer:'测试审核员',note:'数值引用校验已拦截',reference:'本地验收版 2026-10-18'})
 assert.equal(reviewed.status,'resolved');assert.equal(reviewed.events.length,2)
 const reloaded=createWorkspaceService({directory,now:()=>now});assert.equal((await reloaded.getCase(item.id,item.accessToken)).status,'resolved')
 const saved=await readFile(join(directory,'workspace.enc'),'utf8');assert.ok(!saved.includes('原文宽68cm'));assert.ok(!saved.includes(item.accessToken))
 await store.replyCase(item.id,item.accessToken,{text:'补充另一处问题'});assert.equal((await store.getCase(item.id,item.accessToken)).status,'submitted')
 await store.deleteCase(item.id,item.accessToken);await store.deleteCase(item.id,item.accessToken);await assert.rejects(()=>store.getCase(item.id,item.accessToken),/权限/)
})
test('family scope is enforced on the server and a suggestion cannot confirm progress or alter device parameters',async()=>{
 const shared=await store.createShare({consent:true,scopes:['checklist'],allowSuggestions:true,days:1,payload:{devices:[{id:'private',name:'私密设备'}],records:[{reply:'私密回复'}],checklist:[{id:'one',label:'带说明书',detail:'纸本',checked:false}]}})
 assert.equal(shared.payload.devices,undefined);assert.equal(shared.payload.records,undefined)
 await assert.rejects(()=>store.getShare(shared.id,'wrong'),/凭据/)
 await assert.rejects(()=>store.updateShare(shared.id,shared.viewToken,{revision:1,payload:{}}),/凭据/)
 const proposed=await store.suggest(shared.id,shared.viewToken,{revision:1,itemId:'one',checked:true});assert.equal(proposed.payload.checklist[0].checked,false);assert.equal(proposed.proposals[0].checked,true)
 await assert.rejects(()=>store.updateShare(shared.id,shared.ownerToken,{revision:1,payload:{}}),/更新/)
 const accepted=await store.updateShare(shared.id,shared.ownerToken,{revision:proposed.revision,payload:{checklist:[{id:'one',label:'带说明书',checked:true}]},acceptedIds:['one']});assert.equal(accepted.payload.checklist[0].checked,true);assert.equal(accepted.proposals.length,0)
 await store.updateShare(shared.id,shared.ownerToken,{revision:accepted.revision,revoke:true});await assert.rejects(()=>store.getShare(shared.id,shared.viewToken),/撤销/)
 await store.deleteShare(shared.id,shared.ownerToken);await store.deleteShare(shared.id,shared.ownerToken)
})
test('read-only and expired family links do not grant suggestions or continued reading',async()=>{
 const shared=await store.createShare({consent:true,scopes:['checklist'],days:1,payload:{checklist:[{id:'one',label:'一',checked:false}]}})
 await assert.rejects(()=>store.suggest(shared.id,shared.viewToken,{revision:1,itemId:'one',checked:true}),/只允许查看/)
 now+=86400001;await assert.rejects(()=>store.getShare(shared.id,shared.viewToken),/到期/);await store.deleteShare(shared.id,shared.ownerToken)
})
test('family health scope enforces opt-in consent, server-side vital alerts, 60s staleness and instant revoke notification',async()=>{
 const noHealth=await store.createShare({consent:true,scopes:['checklist'],days:1,payload:{checklist:[],health:{devices:[{id:'ox',name:'血氧仪',kind:'oxygen-oximeter',metrics:{spo2Pct:89}}]}}})
 assert.equal(noHealth.payload.health,undefined)
 await assert.rejects(()=>store.updateShareHealth(noHealth.id,noHealth.ownerToken,{devices:[]}),/未授权/)
 await store.deleteShare(noHealth.id,noHealth.ownerToken)

 const events=[]
 const shared=await store.createShare({consent:true,scopes:['checklist','health'],days:1,payload:{checklist:[]}})
 const unsub=store.subscribeShare(shared.id,(type,data)=>events.push({type,data}))
 await assert.rejects(()=>store.updateShareHealth(shared.id,shared.viewToken,{devices:[]}),/凭据/)

 const live=await store.updateShareHealth(shared.id,shared.ownerToken,{
  devices:[{id:'sim-ox',name:'便携血氧仪',kind:'oxygen-oximeter',transport:'simulator',connected:true,simulated:true,metrics:{spo2Pct:89,heartRateBpm:106,oxygenRemainMin:35}}],
  daily:{energy:'rest',pain:'mild',companion:false,note:'稍感胸闷，已坐下休息'},
  emergency:{caregiver:'张阿姨',phone:'13800138000',helpText:'我有呼吸与出行协助需求，请帮我联系家人。'},
 })
 assert.equal(live.healthFreshness.status,'live')
 assert.equal(live.payload.health.alerts.some(a=>a.code==='HARDWARE_LOW_SPO2'&&a.severity==='critical'),true)
 assert.ok(live.payload.health.nonMedicalNotice.includes('不替代医生'))
 assert.equal(events.some(e=>e.type==='health'),true)

 now+=65000
 const stale=await store.getShare(shared.id,shared.viewToken)
 assert.equal(stale.healthFreshness.status,'stale')
 assert.ok(stale.healthFreshness.ageSeconds>=65)

 await store.updateShare(shared.id,shared.ownerToken,{revision:stale.revision,revoke:true})
 unsub()
 assert.equal(events.some(e=>e.type==='revoked'),true)
 await assert.rejects(()=>store.getShare(shared.id,shared.viewToken),/撤销/)
 await store.deleteShare(shared.id,shared.ownerToken)
})
