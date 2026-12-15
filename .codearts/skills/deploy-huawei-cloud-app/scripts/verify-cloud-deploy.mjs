#!/usr/bin/env node
/**
 * End-to-end Deployment Verifier for Huawei Cloud ECS/CCE & CodeArts Pipelines.
 * Usage: node .codearts/skills/deploy-huawei-cloud-app/scripts/verify-cloud-deploy.mjs http://127.0.0.1:5174
 */
const baseUrl = (process.argv[2] || 'http://127.0.0.1:5174').replace(/\/+$/, '')

async function check(name, fn) {
  const started = Date.now()
  try {
    const detail = await fn()
    return { name, ok: true, durationMs: Date.now() - started, detail }
  } catch (err) {
    return { name, ok: false, durationMs: Date.now() - started, error: String(err?.message || err) }
  }
}

const results = []

results.push(await check('GET /api/huawei/status', async () => {
  const res = await fetch(`${baseUrl}/api/huawei/status`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = await res.json()
  if (data.edition !== 'huawei-ict-dual-track') throw new Error(`Unexpected edition: ${data.edition}`)
  return { region: data.region, servicesCount: Object.keys(data.services || {}).length }
}))

results.push(await check('POST /mcp (JSON-RPC tools/list)', async () => {
  const res = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = await res.json()
  const count = data?.result?.tools?.length ?? 0
  if (count !== 5) throw new Error(`Expected 5 MCP tools, got ${count}`)
  return { tools: data.result.tools.map(t => t.name) }
}))

results.push(await check('POST /api/huawei/tools/verify_evidence_safety (OpenAPI 3.0 plugin)', async () => {
  const res = await fetch(`${baseUrl}/api/huawei/tools/verify_evidence_safety`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: 'plane',
      batteryWh: 320,
      batteryConfirmed: false,
      draftClaims: ['电池320Wh绝对可以登机'],
    }),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = await res.json()
  if (data.passed !== false || data.blockedCount < 2) throw new Error('Safety guardrail did not block 320Wh risk')
  return { verdict: data.verdict, blockedCount: data.blockedCount }
}))

results.push(await check('POST /api/huawei/agents/run (5-Agent full trace)', async () => {
  const res = await fetch(`${baseUrl}/api/huawei/agents/run`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scenarioId: 'dual-wheelchair-rail-hospital' }),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = await res.json()
  if (data.steps?.length !== 5) throw new Error(`Expected 5 steps, got ${data.steps?.length}`)
  if (!/^\d+\/\d+$/.test(data.metrics?.completenessRatio || '')) throw new Error(`Invalid completenessRatio: ${data.metrics?.completenessRatio}`)
  return { runId: data.runId, completenessRatio: data.metrics.completenessRatio, conflicts: data.metrics.conflictsDetected }
}))

results.push(await check('POST /api/huawei/eval/run (12-case AgentArts benchmark)', async () => {
  const res = await fetch(`${baseUrl}/api/huawei/eval/run`, { method: 'POST' })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = await res.json()
  if (data.summary?.totalCases < 12) throw new Error(`Expected >= 12 benchmark cases, got ${data.summary?.totalCases}`)
  if (data.summary?.hallucinationBlockRate !== 100) throw new Error(`Expected 100% hallucination block rate`)
  return data.summary
}))

const allOk = results.every(r => r.ok)
console.log(JSON.stringify({ target: baseUrl, allOk, results }, null, 2))
if (!allOk) process.exit(1)
