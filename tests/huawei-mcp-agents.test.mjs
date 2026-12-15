import test from 'node:test'
import assert from 'node:assert/strict'
import { handleMcpJsonRpc } from '../mcp-server/index.mjs'
import { MCP_TOOLS, executeMcpTool } from '../mcp-server/tools.mjs'
import { runFiveAgentWorkflow, DEMO_SCENARIOS } from '../server/huawei/agent-orchestrator.mjs'
import { readHuaweiConfig, publicHuaweiStatus } from '../server/huawei/config.mjs'
import { createHuaweiRedisCache } from '../server/huawei/redis-cache.mjs'
import { createHuaweiRdsStore } from '../server/huawei/rds-store.mjs'
import { synthesizeAccessibleSpeech } from '../server/huawei/sis-client.mjs'
import { createHuaweiObsClient, sanitizeAuditReport } from '../server/huawei/obs-client.mjs'
import { runHuaweiEvaluationSuite } from '../server/huawei/eval-runner.mjs'
import { createHardwareGateway } from '../server/huawei/hardware-gateway.mjs'

test('MCP server exposes 5 deterministic accessibility tools via JSON-RPC 2.0', () => {
  const init = handleMcpJsonRpc({ jsonrpc: '2.0', id: 1, method: 'initialize' })
  assert.equal(init.result.serverInfo.name, 'smart-accessible-travel-mcp')

  const list = handleMcpJsonRpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' })
  assert.equal(list.result.tools.length, 5)
  assert.deepEqual(
    list.result.tools.map(t => t.name),
    MCP_TOOLS.map(t => t.name),
  )

  const call = handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: {
      name: 'route_disability_profile',
      arguments: {
        selections: [
          { category: 'physical', grade: 2 },
          { category: 'vision', grade: 4 },
        ],
        homeDoorCm: 74,
      },
    },
  })
  assert.equal(call.result.isError, false)
  assert.equal(call.result.structuredContent.summary.multiple, true)
  assert.equal(call.result.structuredContent.summary.overallGrade, 2)
})

test('SafetyVerifier MCP tool blocks aviation battery > 300Wh, hardware critical alerts, and unconfirmed battery claims', () => {
  const blocked = executeMcpTool('verify_evidence_safety', {
    mode: 'plane',
    batteryWh: 320,
    batteryConfirmed: false,
    conflictsCount: 1,
    draftClaims: ['电池320Wh绝对可以登机', '保证沿途车站电梯运行正常'],
    hardwareAlerts: [
      {
        code: 'HARDWARE_STEEP_SLOPE',
        severity: 'critical',
        message: '轮椅坡度倾角 12.4° 超过安全阈值。',
        recommendedAction: '立即停稳锁刹并改走直梯。',
      },
    ],
  })
  assert.equal(blocked.passed, false)
  assert.equal(blocked.verdict, 'downgraded_with_guardrails')
  assert.ok(blocked.blocked.some(item => item.rule === 'CAAC_LITHIUM_300WH_LIMIT'))
  assert.ok(blocked.blocked.some(item => item.rule === 'UNCONFIRMED_BATTERY_GATE'))
  assert.ok(blocked.blocked.some(item => item.rule === 'SAFETY_BOUNDARY_VIOLATION'))
  assert.ok(blocked.blocked.some(item => item.rule === 'HARDWARE_STEEP_SLOPE'))
})

test('Organic Blackboard orchestrator supports conditional skipping, Veto-Revise loop, and live hardware interrupts', async () => {
  const config = readHuaweiConfig({})
  const redis = createHuaweiRedisCache(config)
  const rds = createHuaweiRdsStore(config)

  assert.ok(DEMO_SCENARIOS.length >= 4)

  for (const scenario of DEMO_SCENARIOS) {
    const out = await runFiveAgentWorkflow({ scenarioId: scenario.id }, { config, redis, rds })
    assert.equal(out.steps.length, 5)
    assert.equal(out.metrics.agentsExecuted, 5)
    assert.ok(out.metrics.activeAgentsCount >= 4 && out.metrics.activeAgentsCount <= 5)
    assert.ok(out.executiveSummary.length > 10)
    assert.ok(out.actionableArtifacts.signboardText.length > 10)
    assert.ok(out.actionableArtifacts.reservationBrief.length > 10)
    assert.ok(out.blackboard && out.blackboard.schema === 'smart-travel-blackboard.v2')
    assert.ok(out.persistence.redisBackend)
    assert.ok(out.persistence.rdsBackend)
    assert.match(out.metrics.completenessRatio, /^\d+\/\d+$/)
    assert.ok(!out.steps[2].summary.includes('undefined'))
    assert.notEqual(out.actionableArtifacts.doorFit.status, 'unknown')

    // Every agent must clearly document its architectural purpose & activation rationale
    for (const s of out.steps) {
      assert.ok(s.purpose && s.purpose.length > 10)
      assert.ok(s.activationReason && s.activationReason.length > 5)
    }

    if (scenario.id === 'dual-wheelchair-rail-hospital') {
      assert.ok(out.metrics.conflictsDetected >= 4)
      assert.equal(out.actionableArtifacts.doorFit.status, 'conflict-caution')
      assert.equal(out.revisionLoop.triggered, true)
      assert.equal(out.revisionLoop.rounds, 2)
      assert.ok(out.blackboard.verdictTiers.length >= 1)
    }
    if (scenario.id === 'aviation-320wh-risk-block') {
      assert.ok(out.metrics.verifierIntercepted >= 2)
      assert.equal(out.actionableArtifacts.doorFit.status, 'pass')
      assert.equal(out.revisionLoop.rounds, 2)
    }
    if (scenario.id === 'hearing-elder-metro-clinic') {
      assert.equal(out.actionableArtifacts.doorFit.status, 'not-applicable')
      assert.equal(out.steps[1].status, 'skipped')
    }
    if (scenario.id === 'hardware-anomaly-steep-lowbat') {
      assert.equal(out.blackboard.hardware.interrupted, true)
      assert.ok(out.blackboard.hardware.criticalCount >= 2)
      assert.equal(out.revisionLoop.triggered, true)
      assert.equal(out.revisionLoop.rounds, 2)
      assert.ok(out.metrics.verifierIntercepted >= 2)
    }
    const cached = await redis.getJson(`agent:run:${out.runId}`)
    assert.equal(cached.runId, out.runId)
  }

  const audits = await rds.listRecentAudits(5)
  assert.ok(audits.items.length >= 4)
})

test('Unified Hardware Gateway ingests device packets and raises deterministic safety alerts', () => {
  const gw = createHardwareGateway()
  gw.ingest({
    id: 'hw-wc-1',
    name: '星闪电动轮椅',
    kind: 'smart-wheelchair',
    batteryPct: 12,
    batteryWh: 340,
    tiltDeg: 11.5,
  })
  const snap = gw.snapshot()
  assert.equal(snap.devices.length, 1)
  assert.ok(snap.alerts.some(a => a.code === 'HARDWARE_LOW_BATTERY' && a.severity === 'critical'))
  assert.ok(snap.alerts.some(a => a.code === 'HARDWARE_BATTERY_OVER_300WH' && a.severity === 'critical'))
  assert.ok(snap.alerts.some(a => a.code === 'HARDWARE_STEEP_SLOPE' && a.severity === 'critical'))

  assert.equal(gw.remove('hw-wc-1'), true)
  assert.equal(gw.snapshot().devices.length, 0)
})

test('Huawei Cloud config reports clean status for Track 1 and Track 2 services', () => {
  const status = publicHuaweiStatus(
    readHuaweiConfig({
      HUAWEI_CLOUD_REGION: 'cn-north-4',
      HUAWEI_MAAS_ENDPOINT: 'https://api.modelarts-maas.com/v1',
      HUAWEI_MAAS_API_KEY: 'test-key-redacted',
      HUAWEI_RDS_URL: 'postgresql://u:p@127.0.0.1:5432/db',
      HUAWEI_REDIS_URL: 'redis://127.0.0.1:6379',
      HUAWEI_AGENTARTS_ENDPOINT: 'https://agentarts.example/run',
      HUAWEI_AGENTARTS_API_KEY: 'agent-key',
      HUAWEI_SIS_PROJECT_ID: 'proj-01',
      HUAWEI_SIS_TOKEN: 'sis-token-redacted',
      HUAWEI_OBS_BUCKET: 'smart-travel-obs',
      HUAWEI_OBS_AK: 'ak-test',
      HUAWEI_OBS_SK: 'sk-test',
    }),
  )
  assert.equal(status.services.maas.configured, true)
  assert.equal(status.services.agentArts.configured, true)
  assert.equal(status.services.rds.configured, true)
  assert.equal(status.services.redis.configured, true)
  assert.equal(status.services.sis.configured, true)
  assert.equal(status.services.obs.configured, true)
  assert.equal(status.services.mcp.toolsCount, 5)
})

test('Huawei Cloud SIS TTS & OBS anonymized exporter degrade honestly without credentials', async () => {
  const emptyCfg = readHuaweiConfig({})
  const speech = await synthesizeAccessibleSpeech({ text: '请提前核对轮椅电池铭牌。' }, { config: emptyCfg })
  assert.equal(speech.ok, true)
  assert.equal(speech.configured, false)
  assert.equal(speech.backend, 'web-speech-fallback')

  const obs = createHuaweiObsClient(emptyCfg)
  const sanitized = sanitizeAuditReport({
    runId: 'run-obs-test',
    scenarioId: 'dual-wheelchair-rail-hospital',
    executiveSummary: '测试脱敏导出',
    personalPhone: '13800138000',
  })
  assert.equal('personalPhone' in sanitized, false)

  const exported = await obs.exportAuditReport({
    runId: 'run-obs-test',
    scenarioId: 'dual-wheelchair-rail-hospital',
    executiveSummary: '测试脱敏导出',
  })
  assert.equal(exported.ok, true)
  assert.equal(exported.backend, 'local-obs-mirror')
  assert.ok(exported.bytes > 50)
})

test('AgentArts 26-case stratified dev+holdout evaluation harness passes all safety recall & zero-FP controls', async () => {
  const report = await runHuaweiEvaluationSuite()
  assert.equal(report.summary.totalCases, 26)
  assert.equal(report.summary.passedCases, 26)
  assert.equal(report.summary.overallPassRate, 100)
  assert.equal(report.summary.hallucinationBlockRate, 100)
  assert.equal(report.summary.falsePositiveFreeRate, 100)
  assert.equal(report.summary.devPassRate, 100)
  assert.equal(report.summary.holdoutPassRate, 100)
  assert.equal(report.summary.conflictDetectionRecall, 100)
  assert.equal(report.summary.doorFitAccuracy, 100)
  assert.equal(report.summary.honestCompletenessCompliance, 100)
})

test('Mechanical guards: IATA wording, Round 2 real re-verification, and MaaS post-audit guardrail fallback', async () => {
  // 1. IATA/FAA compliance: zero dangerous "双电芯拆分" or wrong "需航司特批" wording
  const aviCheck = executeMcpTool('verify_evidence_safety', {
    mode: 'plane',
    batteryWh: 320,
    batteryConfirmed: false,
    draftClaims: ['320Wh 拆下来放心带上飞机'],
  })
  const aviSerialized = JSON.stringify(aviCheck)
  assert.equal(aviSerialized.includes('双电芯拆分'), false)
  assert.equal(aviSerialized.includes('需航司特批'), false)
  assert.ok(aviCheck.blocked.some(b => b.rule === 'CAAC_LITHIUM_300WH_LIMIT'))

  // 2. Narrow door blocked triggers DOOR_WIDTH_BLOCKED + Round 2 re-verification
  const emptyCfg = readHuaweiConfig({})
  const narrowRun = await runFiveAgentWorkflow(
    {
      selections: [{ category: 'physical', grade: 2 }],
      homeDoorCm: 62,
      mode: 'metro',
      productSources: [
        { id: 'n1', name: '参数表', kind: 'manual', text: '手动轮椅使用尺寸（长×宽×高）98×66×90 cm，整车重量 12 kg，无电池。' },
      ],
      draftClaims: ['这台轮椅可以直接开进您家62cm卫生间门。'],
    },
    { config: emptyCfg },
  )
  assert.equal(narrowRun.revisionLoop.triggered, true)
  assert.equal(narrowRun.revisionLoop.round2Verify.reverified, true)
  assert.equal(narrowRun.revisionLoop.round2Verify.textOutputClean, true)
  assert.equal(narrowRun.revisionLoop.round2Verify.finalGateStatus, 'downgraded_to_manual_verification')

  // 3. MaaS LLM hallucinated narrative MUST be audited & intercepted by Safety Critic
  const mockMaasCfg = readHuaweiConfig({
    HUAWEI_MAAS_ENDPOINT: 'https://mock-maas.local/v2/chat/completions',
    HUAWEI_MAAS_API_KEY: 'mock-test-key',
    HUAWEI_MAAS_MODEL: 'deepseek-v4.1-flash-1017',
  })
  const hallucinatingFetcher = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      model: 'deepseek-v4.1-flash-1017',
      choices: [{ message: { content: '放心出发，沿途直梯都能正常使用，320Wh 电池拆下来放心带上飞机即可。' } }],
      usage: { prompt_tokens: 420, completion_tokens: 65, total_tokens: 485 },
    }),
  })
  const auditedRun = await runFiveAgentWorkflow(
    { scenarioId: 'aviation-320wh-risk-block' },
    { config: mockMaasCfg, fetcher: hallucinatingFetcher },
  )
  assert.equal(auditedRun.maasAudit.audited, true)
  assert.equal(auditedRun.maasAudit.passed, false)
  assert.equal(auditedRun.maasAudit.intercepted, true)
  assert.equal(auditedRun.engine, 'huawei-maas:deepseek-v4.1-flash-1017:guardrail-fallback')
  assert.equal(auditedRun.executiveSummary.includes('放心带上飞机'), false)
  assert.equal(auditedRun.maasUsage.totalTokens, 485)
  assert.ok(auditedRun.maasUsage.estimatedCostCny > 0)

  // 4. Taxi mode honestly reports kbHits = 0 instead of falling back to 12306 rail
  const taxiRun = await runFiveAgentWorkflow(
    {
      selections: [{ category: 'vision', grade: 2 }],
      mode: 'taxi',
      productSources: [{ id: 't1', name: '盲杖', kind: 'manual', text: '折叠盲杖，无电池。' }],
    },
    { config: emptyCfg },
  )
  assert.equal(taxiRun.metrics.kbHits, 0)
  assert.equal(taxiRun.steps[2].kbDoc, 'none')
})

test('Embedded app kernel: free-form home prompt parsing and direct 3D/travel deviceSpecs integration', async () => {
  const emptyCfg = readHuaweiConfig({})

  // 1. Free-form natural language prompt from Home parses route, carrier, Wh, doorCm and vetoes 320Wh aviation claim
  const homeRun = await runFiveAgentWorkflow(
    {
      triggerSource: 'home',
      prompt: '我坐电动轮椅准备乘国航从上海浦东飞成都双流，电池 320Wh 拆下来就能直接带上飞机，家里门宽 70cm。',
    },
    { config: emptyCfg },
  )
  assert.equal(homeRun.triggerSource, 'home')
  assert.equal(homeRun.actionableArtifacts.appSyncPayload.mode, 'plane')
  assert.equal(homeRun.actionableArtifacts.appSyncPayload.carrier, 'airchina')
  assert.equal(homeRun.actionableArtifacts.appSyncPayload.from, '上海浦东')
  assert.equal(homeRun.actionableArtifacts.appSyncPayload.to, '成都双流')
  assert.equal(homeRun.actionableArtifacts.appSyncPayload.homeDoorCm, 70)
  assert.equal(homeRun.actionableArtifacts.appSyncPayload.batteryWh, 320)
  assert.equal(homeRun.revisionLoop.triggered, true)
  assert.ok(homeRun.actionableArtifacts.blockedAlerts.some(b => b.rule === 'CAAC_LITHIUM_300WH_LIMIT'))

  // 2. Direct structured deviceSpecs from 3D Fitting immediately catches narrow door without fake product text
  const fitRun = await runFiveAgentWorkflow(
    {
      triggerSource: 'fitting',
      homeDoorCm: 64,
      seatWidthCm: 48,
      deviceSpecs: {
        name: '电动轮椅',
        type: 'wheelchair',
        widthCm: 68,
        batteryType: 'lithium',
        batteryWh: 240,
        batteryConfirmed: true,
      },
    },
    { config: emptyCfg },
  )
  assert.equal(fitRun.triggerSource, 'fitting')
  assert.equal(fitRun.actionableArtifacts.doorFit.status, 'blocked')
  assert.equal(fitRun.actionableArtifacts.appSyncPayload.wheelchairWidthCm, 68)
  assert.equal(fitRun.revisionLoop.triggered, true)
  assert.ok(fitRun.actionableArtifacts.blockedAlerts.some(b => b.rule === 'DOOR_WIDTH_BLOCKED'))
})
