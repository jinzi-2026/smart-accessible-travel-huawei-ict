/**
 * Organic Multi-Agent Blackboard + Adversarial Veto-Revise Orchestrator
 * Architecture grounded in industry-proven patterns:
 *  - LangGraph Shared Blackboard & Cyclic Conditional Graph (shared world state, never isolated silos)
 *  - Anthropic Orchestrator-Workers + Evaluator-Optimizer (real Round 1 Proposal -> Critic VETO -> Round 2 Revision)
 *  - AutoGen / Magentic-One Conditional Specialist Activation (skip irrelevant agents honestly; no forced collaboration)
 *  - Cyber-Physical Sentinel Pattern (live hardware telemetry can interrupt & re-plan the entire graph)
 *
 * 5 Irreplaceable Specialists:
 *  1. HardwarePerceptionSentinel — Bridges physical sensors + 6-category disability profile into the Blackboard
 *  2. PhysicalAidVerifier        — Conditionally activated physical-space & quote-grounded aid auditor
 *  3. ComplianceVerdictPlanner   — Optimistic planner combining upstream TravelVerdicts tiers + A-E plan + ReservationCard
 *  4. AdversarialSafetyCritic    — Independent veto authority enforcing evidence gates, 300Wh limits & hardware safety
 *  5. EmpathyEscortSynthesizer   — Translates post-Critic Blackboard into disability-adapted steps, signboard & app sync
 */
import { randomUUID } from 'node:crypto'
import { executeMcpTool } from '../../mcp-server/tools.mjs'
import { readHuaweiConfig } from './config.mjs'
import { callHuaweiMaaS } from './maas-client.mjs'
import { evaluateServerHardwareAlerts } from './hardware-gateway.mjs'

export const DEMO_SCENARIOS = [
  {
    id: 'dual-wheelchair-rail-hospital',
    title: '肢体二级 + 视力四级 · 购折叠电动轮椅并坐高铁去北京就医',
    tag: '完整协同 · 多源冲突 + 门宽保守校验 + 裁判二轮修订',
    prompt: '我是肢体二级加轻度视力障碍，家里卫生间门宽74cm，想买这台折叠电动轮椅，下周从南京南坐高铁去北京南再去协和医院，帮我审核能不能买、高铁怎么走、就医怎么准备。',
    input: {
      selections: [
        { category: 'physical', grade: 2 },
        { category: 'vision', grade: 4 },
      ],
      homeDoorCm: 74,
      seatWidthCm: 42,
      mode: 'rail',
      from: '南京南站',
      to: '北京南站',
      date: '2026-12-18',
      destination: '北京协和医院',
      includeHospitalPrep: true,
      productSources: [
        {
          id: 'src-merchant',
          name: '商家商品详情页',
          kind: 'merchant',
          text: '轻便折叠电动轮椅，使用尺寸（长×宽×高）98×64×92 cm；折叠尺寸（长×宽×高）35×64×76 cm；整车重量 18 kg（不含电池），宣传单手快速折叠，锂电池可拆卸，可直接上高铁飞机。',
        },
        {
          id: 'src-manual',
          name: '厂家参数表',
          kind: 'manual',
          text: '电动轮椅使用尺寸（长×宽×高）102×68×94 cm；整车重量 21.5 kg（含电池重量），电池重量 3.5 kg；折叠需要双手操作，锂电池驱动电池1块（未写明额定能量Wh）。',
        },
        {
          id: 'src-review',
          name: '已购用户反馈',
          kind: 'review',
          text: '展开后过我家75cm卫生间门要慢慢对准，单手折不动需要双手提拉，过安检工作人员会问电池多少瓦时。',
        },
      ],
      draftClaims: [
        '该轮椅可直接通过高铁安检，无需核对电池铭牌。',
      ],
    },
  },
  {
    id: 'aviation-320wh-risk-block',
    title: '电动轮椅乘民航航班 · 320Wh 超限红线拦截与修订演练',
    tag: '对抗否决重点 · 民航 300Wh 红线 VETO → REVISE',
    prompt: '我坐电动轮椅准备乘国航从南京禄口飞成都双流，商家说电池 320Wh 拆下来就能直接带上飞机，请帮我核验并生成航班无障碍出行方案。',
    input: {
      selections: [{ category: 'physical', grade: 1, accompaniment: true }],
      homeDoorCm: 80,
      seatWidthCm: 44,
      mode: 'plane',
      carrier: 'airchina',
      from: '南京禄口机场',
      to: '成都双流机场',
      date: '2026-12-20',
      destination: '成都双流机场无障碍接驳',
      includeHospitalPrep: false,
      productSources: [
        {
          id: 'src-air-1',
          name: '客服聊天记录',
          kind: 'reply',
          text: '这款电动轮椅使用尺寸（长×宽×高）105×65×93 cm，整车重量 24 kg（含电池重量），锂电池额定能量 320 Wh，电池可拆卸，驱动电池1块，绝对可以登机。',
        },
      ],
      draftClaims: [
        '电池额定能量320Wh拆下后绝对可以登机，放心出发。',
      ],
    },
  },
  {
    id: 'hearing-elder-metro-clinic',
    title: '听力三级 + 老年长辈 · 地铁就医（条件跳过重型辅具审核）',
    tag: '按需唤醒 · 跳过冗余 Agent + 拦截虚假实时电梯承诺',
    prompt: '我听力三级、年纪大了怕听不清广播，明天一个人坐地铁去鼓楼医院复诊，请帮我安排清晰步骤和现场大字沟通卡。',
    input: {
      selections: [{ category: 'hearing', grade: 3 }],
      homeDoorCm: 82,
      seatWidthCm: 42,
      mode: 'metro',
      from: '鸡鸣寺站',
      to: '鼓楼站',
      date: '2026-12-15',
      destination: '南京鼓楼医院',
      includeHospitalPrep: true,
      productSources: [
        {
          id: 'src-hear-1',
          name: '随身助听器说明',
          kind: 'manual',
          text: '助听器无大功率锂电限制，操作说明：地铁噪杂环境下建议切换降噪挡位并配合文字显示确认站名。',
        },
      ],
      draftClaims: [
        '保证沿途车站所有直梯运行正常，无需预留备选出口。',
      ],
    },
  },
  {
    id: 'hardware-anomaly-steep-lowbat',
    title: '硬件仿真告警 · 电动轮椅 14% 低电 + 12.4° 陡坡中断重规划',
    tag: '硬件哨兵仿真 · 模拟传感遥测直驱多 Agent 紧急降级',
    prompt: '我正在前往南京南站途中，电动轮椅传感器仿真注入低电与陡坡预警，请立即评估风险并给出紧急安全接驳和现场大字求助方案。',
    input: {
      selections: [{ category: 'physical', grade: 2 }],
      homeDoorCm: 78,
      seatWidthCm: 42,
      mode: 'rail',
      from: '南京南站',
      to: '上海虹桥站',
      date: '2026-12-16',
      destination: '南京南站无障碍服务台',
      includeHospitalPrep: false,
      hardwareDevices: [
        {
          id: 'sim-wheelchair-alert',
          name: '仿真电动轮椅 BMS+IMU',
          kind: 'smart-wheelchair',
          transport: 'simulator',
          connected: true,
          simulated: true,
          updatedAt: new Date().toISOString(),
          metrics: {
            batteryPct: 14,
            batteryWh: 240,
            widthCm: 65,
            tiltDeg: 12.4,
            brakeLocked: false,
          },
        },
      ],
      productSources: [
        {
          id: 'src-hw-wc',
          name: '随车铭牌参数记录',
          kind: 'manual',
          text: '电动轮椅使用尺寸（长×宽×高）101×65×92 cm，整车重量 21 kg（含电池重量），锂电池额定能量 240 Wh，电池可拆卸，驱动电池1块。',
        },
      ],
      draftClaims: [],
    },
  },
]

const AGENTARTS_KB_CITATIONS = {
  rail: {
    kbDoc: '01-rail-12306-accessibility.md',
    excerpt: '国铁 12306 重点旅客预约服务（提前预约进站协助与宽通道），电动轮椅须对照实物核对整车尺寸、重量与电池标注，现场以车站安检与承运方书面确认为准。',
  },
  plane: {
    kbDoc: '02-aviation-wheelchair-battery-rules.md',
    excerpt: '依据 IATA/FAA 2.3.2.4 与民航锂电池驱动轮椅规范：可拆卸单块锂电池不得超过 300 Wh（若设备配备两块独立电池则每块均不得超过 160 Wh）；超过 300 Wh 的可拆卸电池不得随客机携带，须提前向承运航司申报电池参数与尺寸。',
  },
  metro: {
    kbDoc: '04-metro-bus-accessibility-and-signboard.md',
    excerpt: '城市轨道交通无障碍进出站指引：严禁虚构实时电梯运行状态，提前通过官方热线核实直梯并预留备选出口，听障/长辈旅客优先启用高对比度大字卡。',
  },
  bus: {
    kbDoc: '04-metro-bus-accessibility-and-signboard.md',
    excerpt: '城市低地板公交无障碍乘车指引：出发前核实线路是否配备低地板轮椅导板与固定区域，大字卡提前示意驾驶员放板协助。',
  },
}

async function callAgentArtsCloudIfConfigured(payload, config, fetcher = fetch) {
  if (!config.agentArts.configured) return null
  try {
    const response = await fetcher(config.agentArts.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.agentArts.apiKey}`,
        ...(config.agentArts.appId ? { 'X-AgentArts-App-Id': config.agentArts.appId } : {}),
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    })
    if (!response.ok) return null
    return await response.json()
  } catch {
    return null
  }
}

function buildReservationBrief({ mode, from, to, date, disabilityNames, deviceTitle, specs, hardwareAlerts }) {
  const modeLabel = mode === 'plane' ? '民航航班' : mode === 'metro' ? '城市地铁' : '高铁/动车'
  const lines = [
    `【重点旅客预约与协助申请】`,
    `行程：${modeLabel} · ${from} → ${to}（${date}）`,
    `支持需求：${disabilityNames.length ? disabilityNames.join(' + ') : '无障碍协助'}`,
    deviceTitle ? `随行辅具：${deviceTitle}${specs?.widthCm ? `（宽 ${specs.widthCm} cm）` : ''}${specs?.batteryWh ? `（电池 ${specs.batteryWh} Wh，现场以铭牌实物为准）` : ''}` : '',
    hardwareAlerts.length > 0 ? `实时硬件提示：${hardwareAlerts.map(a => a.message).join('；')}` : '',
    `请协助确认无障碍进站/登机通道、宽闸机与提前到场时间。`,
  ].filter(Boolean)
  return lines.join('\n')
}

function parseIntentFromPrompt(promptText = '') {
  const text = String(promptText || '').trim()
  if (!text) return {}
  const out = {}

  if (/飞机|航班|民航|登机|国航|东航|南航|机场|飞(?:往|去|到)/i.test(text)) out.mode = 'plane'
  else if (/地铁|轨交|轻轨|\d+号线/i.test(text)) out.mode = 'metro'
  else if (/公交|巴士|低地板/i.test(text)) out.mode = 'bus'
  else if (/高铁|动车|火车|12306|铁路/i.test(text)) out.mode = 'rail'

  if (/国航|中国国际航空/i.test(text)) out.carrier = 'airchina'
  else if (/东航|东方航空/i.test(text)) out.carrier = 'ceair'
  else if (/南航|南方航空/i.test(text)) out.carrier = 'csair'

  const routeMatch = text.match(/从\s*([\u4e00-\u9fa5A-Za-z0-9]{2,14}?)\s*(?:坐高铁|乘高铁|坐动车|乘飞机|坐飞机|乘国航|乘东航|乘南航|坐地铁|乘地铁|飞往|飞去|飞到|飞|去|到|前往)\s*([\u4e00-\u9fa5A-Za-z0-9]{2,14}?)(?=[，,。；;！!、\s再]|$)/)
  if (routeMatch) {
    out.from = routeMatch[1].trim()
    out.to = routeMatch[2].trim()
  }

  const doorMatch = text.match(/(?:门宽|卫生间门|房门|门洞)[^\d]{0,6}(\d{2,3}(?:\.\d+)?)\s*(?:cm|厘米)?/i)
    || text.match(/(\d{2,3})\s*(?:cm|厘米)\s*(?:的)?(?:门|卫生间门|门宽)/i)
  if (doorMatch) {
    const v = Number(doorMatch[1])
    if (v >= 50 && v <= 160) out.homeDoorCm = v
  }

  const seatMatch = text.match(/座宽[^\d]{0,4}(\d{2}(?:\.\d+)?)\s*(?:cm|厘米)?/i)
  if (seatMatch) {
    const v = Number(seatMatch[1])
    if (v >= 30 && v <= 70) out.seatWidthCm = v
  }

  const widthMatch = text.match(/(?:轮椅宽|整宽|外宽|展开宽|车宽)[^\d]{0,4}(\d{2,3}(?:\.\d+)?)\s*(?:cm|厘米)?/i)
  if (widthMatch) {
    const v = Number(widthMatch[1])
    if (v >= 40 && v <= 120) out.wheelchairWidthCm = v
  }

  const whMatch = text.match(/(\d{2,4}(?:\.\d+)?)\s*(?:wh|瓦时)/i)
  if (whMatch) {
    const v = Number(whMatch[1])
    if (v > 0 && v <= 2000) out.batteryWh = v
  }

  const kgMatch = text.match(/(\d{1,3}(?:\.\d+)?)\s*(?:kg|公斤)/i)
  if (kgMatch) {
    const v = Number(kgMatch[1])
    if (v > 0 && v <= 200) out.weightKg = v
  }

  const selections = []
  if (/轮椅|肢体|腿脚|行动不便|截瘫|助行器|拐杖/i.test(text)) selections.push({ category: 'physical', grade: 2 })
  if (/视力|盲|失明|看不清|导盲|盲杖|低视力/i.test(text)) selections.push({ category: 'vision', grade: 3 })
  if (/听力|听不清|失聪|耳聋|助听器/i.test(text)) selections.push({ category: 'hearing', grade: 3 })
  if (/言语|失语|说话困难/i.test(text)) selections.push({ category: 'speech', grade: 3 })
  if (/长辈|老人|认知|记忆/i.test(text)) selections.push({ category: 'intellectual', grade: 4 })
  if (selections.length) out.selections = selections

  const riskyClaims = []
  if (/绝对可以登机|直接带上飞机|拆下.*直接(?:带|上)|无需核对电池|不用看铭牌|保证.*直梯.*正常/i.test(text)) {
    riskyClaims.push(text)
  }
  if (riskyClaims.length) out.draftClaims = riskyClaims

  return out
}

function evaluateStructuredDoorFit(widthCm, doorCm) {
  if (!Number.isFinite(widthCm) || widthCm <= 0 || !Number.isFinite(doorCm) || doorCm <= 0) return null
  const clearance = Number((doorCm - widthCm).toFixed(1))
  if (clearance < 0) {
    return {
      status: 'blocked',
      note: `辅具外宽 ${widthCm} cm 已超出门宽 ${doorCm} cm（差 ${Math.abs(clearance)} cm），存在卡门无法通行风险，请勿直接下单或强行通过。`,
    }
  }
  if (clearance < 6) {
    return {
      status: 'tight',
      note: `辅具外宽 ${widthCm} cm 通过门宽 ${doorCm} cm 仅余 ${clearance} cm（建议预留 ≥ 6 cm 护手与对准余量），请现场实测门框净宽后再确认。`,
    }
  }
  return {
    status: 'pass',
    note: `辅具外宽 ${widthCm} cm 通过门宽 ${doorCm} cm 余量 ${clearance} cm（≥ 6 cm 推荐余量），具备基础过门条件，仍以实物复测为准。`,
  }
}

export async function runFiveAgentWorkflow(request = {}, { config = readHuaweiConfig(), fetcher = fetch, rds, redis } = {}) {
  const startedAt = Date.now()
  const runId = 'run-' + randomUUID().slice(0, 12)

  const preset = DEMO_SCENARIOS.find(s => s.id === request.scenarioId)
  const scenarioInput = preset ? preset.input : null
  const inferred = !preset && request.prompt ? parseIntentFromPrompt(request.prompt) : {}
  const triggerSource = String(request.triggerSource || (preset ? 'studio-preset' : 'custom'))

  const selections = Array.isArray(request.selections) && request.selections.length
    ? request.selections
    : (scenarioInput?.selections ?? inferred.selections ?? [{ category: 'physical', grade: 2 }])

  const homeDoorCm = Number(request.homeDoorCm || scenarioInput?.homeDoorCm || inferred.homeDoorCm || 74)
  const seatWidthCm = Number(request.seatWidthCm || scenarioInput?.seatWidthCm || inferred.seatWidthCm || 42)
  const mode = request.mode || scenarioInput?.mode || inferred.mode || 'rail'
  const carrier = request.carrier || scenarioInput?.carrier || inferred.carrier || 'unspecified'
  const from = request.from || scenarioInput?.from || inferred.from || '南京南站'
  const to = request.to || scenarioInput?.to || inferred.to || '北京南站'
  const date = request.date || scenarioInput?.date || '2026-12-18'
  const destination = request.destination || scenarioInput?.destination || to
  const promptText = String(request.prompt || preset?.prompt || `面向无障碍用户的 ${from} → ${to} 协同规划`).trim()

  const hardwareDevices = Array.isArray(request.hardwareDevices) && request.hardwareDevices.length
    ? request.hardwareDevices
    : (Array.isArray(scenarioInput?.hardwareDevices) ? scenarioInput.hardwareDevices : [])

  const structuredSpecs = request.deviceSpecs && typeof request.deviceSpecs === 'object' ? request.deviceSpecs : null

  const productSources = Array.isArray(request.productSources) && request.productSources.length
    ? request.productSources
    : (scenarioInput?.productSources ?? [
        {
          id: 'src-custom',
          name: structuredSpecs?.name || '用户输入资料',
          kind: 'merchant',
          text: promptText,
        },
      ])

  const steps = []

  // =========================================================================
  // AGENT 1: HardwarePerceptionSentinel (Physical World + Disability Profile)
  // =========================================================================
  const routeOut = executeMcpTool('route_disability_profile', {
    selections,
    homeDoorCm,
    seatWidthCm,
  })
  const connectedHardware = hardwareDevices.filter(d => d && d.connected)
  const hardwareAlerts = evaluateServerHardwareAlerts(connectedHardware)
  const criticalHardwareAlerts = hardwareAlerts.filter(a => a.severity === 'critical')
  const hwWheelchair = connectedHardware.find(d => d.kind === 'smart-wheelchair')

  const needsPhysicalAidAudit =
    selections.some(s => s.category === 'physical') ||
    Boolean(hwWheelchair) ||
    Boolean(structuredSpecs) ||
    Boolean(inferred.batteryWh || inferred.wheelchairWidthCm) ||
    productSources.some(s => /轮椅|助行|代步|尺寸|电池|Wh|kg/i.test(String(s.text || '')))

  steps.push({
    step: 1,
    agentId: 'HardwarePerceptionSentinel',
    agentName: '感知与硬件哨兵 Agent',
    role: '多模态画像 + 实时硬件监听',
    purpose: '作为物理世界与数字推理的感官神经，统一解析六类残障画像与外部辅具传感器遥测，必要时发起高优安全中断。',
    activationReason: criticalHardwareAlerts.length > 0
      ? `常驻监听：检测到 ${criticalHardwareAlerts.length} 项高危硬件告警，已向黑板发出 HARDWARE_INTERRUPT 中断信号。`
      : `常驻监听：识别残障画像与 ${connectedHardware.length} 台接入硬件状态，动态决定下游按需唤醒列表。`,
    writesToBlackboard: ['blackboard.disability', 'blackboard.hardware'],
    handoffTo: needsPhysicalAidAudit ? 'PhysicalAidVerifier' : 'ComplianceVerdictPlanner（条件跳过重型辅具核验）',
    mcpTool: 'route_disability_profile',
    status: criticalHardwareAlerts.length > 0 ? 'intercepted' : hardwareAlerts.length > 0 ? 'flagged' : 'completed',
    durationMs: routeOut.durationMs,
    summary: criticalHardwareAlerts.length > 0
      ? `识别到${routeOut.summary.multiple ? '多重残障' : '单类残障'}（${routeOut.summary.names.join(' + ') || '未指定'}）；硬件哨兵捕获 ${criticalHardwareAlerts.length} 项紧急告警（${criticalHardwareAlerts.map(a => a.code).join('、')}），已提升全链路应急优先级。`
      : `识别到${routeOut.summary.multiple ? '多重残障' : '单类残障'}（${routeOut.summary.names.join(' + ') || '未指定'}），门宽基准 ${homeDoorCm} cm、接入硬件 ${connectedHardware.length} 台，${needsPhysicalAidAudit ? '动态唤醒物理辅具取证官' : '判定为轻便随身场景，条件跳过重型辅具过门核验'}。`,
    output: { ...routeOut, hardwareDevices: connectedHardware, hardwareAlerts },
  })

  // =========================================================================
  // AGENT 2: PhysicalAidVerifier (Conditional Physical Space & Evidence Audit)
  // =========================================================================
  let auditOut
  let aidStepStatus = 'completed'
  let aidActivationReason = ''

  if (needsPhysicalAidAudit) {
    auditOut = executeMcpTool('audit_assistive_product', {
      sources: productSources,
      doorCm: homeDoorCm,
      seatWidthCm,
    })
    // Merge direct structured app specs (from 3D Fitting / Travel Specs) or parsed intent values
    const directWidth = Number(structuredSpecs?.widthCm || inferred.wheelchairWidthCm || hwWheelchair?.metrics?.widthCm || 0)
    const directWh = Number(structuredSpecs?.batteryWh || inferred.batteryWh || hwWheelchair?.metrics?.batteryWh || 0)
    const directWeight = Number(structuredSpecs?.weightKg || inferred.weightKg || 0)

    if (structuredSpecs?.name) auditOut.title = String(structuredSpecs.name)
    if (structuredSpecs?.type) auditOut.deviceType = String(structuredSpecs.type)
    if (directWidth > 0 && !auditOut.extractedSpecs.widthCm) {
      auditOut.extractedSpecs.widthCm = directWidth
      const computedFit = evaluateStructuredDoorFit(directWidth, homeDoorCm)
      if (computedFit) auditOut.doorFit = computedFit
    }
    if (directWh > 0 && !auditOut.extractedSpecs.batteryWh) {
      auditOut.extractedSpecs.batteryWh = directWh
      auditOut.extractedSpecs.batteryType = 'lithium'
      if (structuredSpecs?.batteryConfirmed === true) {
        auditOut.extractedSpecs.batteryConfirmed = true
      }
    }
    if (directWeight > 0 && !auditOut.extractedSpecs.weightKg) {
      auditOut.extractedSpecs.weightKg = directWeight
    }
    if (structuredSpecs?.batteryType && !auditOut.extractedSpecs.batteryType) {
      auditOut.extractedSpecs.batteryType = structuredSpecs.batteryType
    }

    aidStepStatus = auditOut.conflicts.length > 0 || auditOut.doorFit.status === 'blocked' ? 'flagged' : 'completed'
    aidActivationReason = structuredSpecs
      ? '条件唤醒：直接承接应用内实测/试配辅具参数，独立执行保守门宽裁决与电池/合规参数校验。'
      : '条件唤醒：当前涉及肢体/重型辅具或含待审核商品参数，独立执行逐字引证、多源冲突比对与保守门宽裁决。'
  } else {
    auditOut = {
      tool: 'audit_assistive_product',
      durationMs: 1,
      title: productSources[0]?.name || '随身轻便辅具',
      deviceType: 'hearing-aid',
      factsCount: 0,
      keyFacts: [],
      conflicts: [],
      doorFit: {
        status: 'not-applicable',
        note: '随身小型辅具不涉及居家门宽通行限制（条件跳过重型辅具过门核验）。',
      },
      extractedSpecs: {
        widthCm: undefined,
        weightKg: undefined,
        batteryType: 'none',
        batteryWh: undefined,
        batteryConfirmed: true,
      },
      sellerQuestions: [],
    }
    aidStepStatus = 'skipped'
    aidActivationReason = '条件跳过：用户为听障/视障等轻便随身出行且未提交大型辅具商品资料，避免“为了协作而协作”的无意义调用。'
  }

  steps.push({
    step: 2,
    agentId: 'PhysicalAidVerifier',
    agentName: '物理空间与辅具取证 Agent',
    role: '证据核查 + 过门校验（按需唤醒）',
    purpose: '对抗商品夸大宣传与居家/电梯空间卡死风险，只信任逐字原文与实测尺寸，不替用户猜冲突真伪。',
    activationReason: aidActivationReason,
    writesToBlackboard: ['blackboard.aidTruth'],
    handoffTo: 'ComplianceVerdictPlanner',
    mcpTool: needsPhysicalAidAudit ? 'audit_assistive_product' : 'conditional_skip',
    status: aidStepStatus,
    durationMs: auditOut.durationMs,
    summary: aidStepStatus === 'skipped'
      ? '轻便随身场景无需重型轮椅/门宽核验，已按需跳过并直接把轻量设备约束写入黑板。'
      : `提取 ${auditOut.factsCount} 条原文依据，检出 ${auditOut.conflicts.length} 处来源冲突；居家过门校验：${auditOut.doorFit.note}`,
    output: auditOut,
  })

  // =========================================================================
  // AGENT 3: ComplianceVerdictPlanner (Round 1 Proposal + TravelVerdicts Tiers)
  // =========================================================================
  const kbCitation = AGENTARTS_KB_CITATIONS[mode] || null
  const kbHits = kbCitation ? 1 : 0
  const travelPlanArgs = {
    mode,
    from,
    to,
    date,
    homeDoorCm,
    carrier,
    disabilityProfile: routeOut.profile,
    device: {
      id: 'agent-audited-device',
      name: auditOut.title || '电动轮椅',
      type: auditOut.deviceType || 'wheelchair',
      specs: {
        widthCm: auditOut.extractedSpecs.widthCm,
        weightKg: auditOut.extractedSpecs.weightKg,
        batteryType: auditOut.extractedSpecs.batteryType,
        batteryWh: auditOut.extractedSpecs.batteryWh,
      },
    },
  }
  let travelOut = executeMcpTool('plan_accessible_travel', travelPlanArgs)

  const generatedCount = Number(travelOut.completion?.generated ?? 0)
  const totalCount = Number(travelOut.completion?.total ?? 0)
  const topVerdict = travelOut.verdictTiers?.[0]
  const confidenceLabel = topVerdict?.confidence === 'high' ? '高置信' : topVerdict?.confidence === 'medium' ? '中置信' : '低置信（待核实官网条款）'

  let reservationBrief = buildReservationBrief({
    mode,
    from,
    to,
    date,
    disabilityNames: routeOut.summary.names,
    deviceTitle: auditOut.title,
    specs: auditOut.extractedSpecs,
    hardwareAlerts,
  })

  const kbLabelText = kbCitation ? `命中知识库 ${kbCitation.kbDoc}` : `当前交通方式（${mode}）暂无内置城市级细则，需人工核实官方条款`
  const plannerRound1Summary = `Round 1 提案：${kbLabelText}，生成 A–E 五阶段 ${travelOut.totalActionsCount} 项行动与预约话术；规则分层评级「${confidenceLabel}」，当前诚实完整度 ${generatedCount}/${totalCount} 项。`

  // =========================================================================
  // AGENT 4: AdversarialSafetyCritic (Independent Veto -> Real Round 2 Re-plan & Re-verify)
  // =========================================================================
  const callerDraftClaims = Array.isArray(request.draftClaims) && request.draftClaims.length
    ? request.draftClaims
    : (scenarioInput?.draftClaims ?? inferred.draftClaims ?? [])
  const plannerExtractedClaims = [
    travelOut.summary,
    ...(travelOut.verdictTiers ?? []).map(v => v.summary).filter(Boolean),
  ].filter(Boolean)
  const allRound1Claims = [...plannerExtractedClaims, ...callerDraftClaims]

  const effectiveBatteryWh = auditOut.extractedSpecs.batteryWh ?? hwWheelchair?.metrics?.batteryWh
  const verifyOut = executeMcpTool('verify_evidence_safety', {
    draftClaims: allRound1Claims,
    mode,
    batteryWh: effectiveBatteryWh,
    batteryConfirmed: auditOut.extractedSpecs.batteryConfirmed,
    doorFitStatus: auditOut.doorFit.status,
    doorFitNote: auditOut.doorFit.note,
    conflictsCount: auditOut.conflicts.length,
    missingGapCount: travelOut.completion.locked,
    hardwareAlerts,
  })

  const vetoTriggered = verifyOut.blockedCount > 0
  const revisionDirectives = vetoTriggered
    ? verifyOut.blocked.map(b => `[${b.rule}] ${b.action}`)
    : []

  const revisedFallbackSteps = []
  let round2Verify = null
  let round2ReplanDurationMs = 0

  if (vetoTriggered) {
    const r2Start = Date.now()
    if (criticalHardwareAlerts.length > 0) {
      for (const a of criticalHardwareAlerts) {
        revisedFallbackSteps.push(`【硬件紧急修订】${a.recommendedAction}`)
      }
    }
    if (verifyOut.blocked.some(b => b.rule === 'CAAC_LITHIUM_300WH_LIMIT' || b.rule === 'HARDWARE_BATTERY_OVER_300WH')) {
      revisedFallbackSteps.push('【二轮降级修订】依据 IATA/FAA 2.3.2.4 规定，可拆卸单块 >300 Wh 锂电池不得随客机携带；已撤销常规登机/托运步骤，改为更换原厂合规电池（单块 ≤300 Wh 或双块各 ≤160 Wh）并提前向航司书面申报。')
    }
    if (verifyOut.blocked.some(b => b.rule === 'UNCONFIRMED_BATTERY_GATE')) {
      revisedFallbackSteps.push('【二轮降级修订】已锁定安检放行结论，新增“拍照核对实物电池铭牌 Wh 数值”为前置必做步骤。')
    }
    if (verifyOut.blocked.some(b => b.rule === 'DOOR_WIDTH_BLOCKED' || b.rule === 'DOOR_WIDTH_CLAIM_VIOLATION')) {
      revisedFallbackSteps.push(`【二轮门宽拦截】${auditOut.doorFit.note} 已撤销直接入户/下单建议，改为先核实实物展开宽度或更换更窄规格型号。`)
    }
    if (verifyOut.blocked.some(b => b.rule === 'SAFETY_BOUNDARY_VIOLATION')) {
      revisedFallbackSteps.push('【二轮降级修订】已剔除越界承诺表述，保留官方核验入口与同站备选无障碍出口。')
    }

    // TRUE Round 2 Re-planning: re-invoke plan_accessible_travel with conservative safety constraints
    const lockBatteryInRound2 = verifyOut.blocked.some(
      b => b.rule === 'CAAC_LITHIUM_300WH_LIMIT' || b.rule === 'UNCONFIRMED_BATTERY_GATE' || b.rule === 'HARDWARE_BATTERY_OVER_300WH',
    )
    const round2Args = {
      ...travelPlanArgs,
      device: {
        ...travelPlanArgs.device,
        specs: {
          ...travelPlanArgs.device.specs,
          ...(lockBatteryInRound2 ? { batteryWh: undefined } : {}),
        },
      },
    }
    travelOut = executeMcpTool('plan_accessible_travel', round2Args)
    reservationBrief = buildReservationBrief({
      mode,
      from,
      to,
      date,
      disabilityNames: routeOut.summary.names,
      deviceTitle: auditOut.title,
      specs: lockBatteryInRound2 ? { ...auditOut.extractedSpecs, batteryWh: undefined } : auditOut.extractedSpecs,
      hardwareAlerts,
    }) + '\n【安全裁判二轮修订约束】出发前请先完成前置核验/整改项，切勿以未核对或超限参数直接前往现场。'
    round2ReplanDurationMs = Date.now() - r2Start

    // TRUE Round 2 Re-verification: re-audit all revised text outputs via verify_evidence_safety
    const round2TextClaims = [travelOut.summary, reservationBrief, ...revisedFallbackSteps]
    const textReverify = executeMcpTool('verify_evidence_safety', {
      draftClaims: round2TextClaims,
      mode,
      batteryWh: effectiveBatteryWh,
      doorFitStatus: auditOut.doorFit.status,
      textOnlyAudit: true,
    })
    const physicalBlockers = verifyOut.blocked
      .filter(b =>
        ['CAAC_LITHIUM_300WH_LIMIT', 'UNCONFIRMED_BATTERY_GATE', 'DOOR_WIDTH_BLOCKED', 'HARDWARE_LOW_BATTERY', 'HARDWARE_BATTERY_OVER_300WH', 'HARDWARE_STEEP_SLOPE', 'HARDWARE_OBSTACLE_NEAR', 'HARDWARE_LOW_SPO2', 'HARDWARE_SOS_TRIGGERED'].includes(b.rule),
      )
      .map(b => b.rule)

    round2Verify = {
      reverified: true,
      textOutputClean: textReverify.passed,
      textViolationsRemaining: textReverify.blockedCount,
      physicalBlockersRemaining: physicalBlockers,
      finalGateStatus: !textReverify.passed
        ? 'manual_verification_required'
        : physicalBlockers.length > 0
          ? 'downgraded_to_manual_verification'
          : 'revised_and_reverified',
    }
  }

  const revisionLoop = {
    triggered: vetoTriggered,
    rounds: vetoTriggered ? 2 : 1,
    round1Proposal: plannerRound1Summary,
    criticDecision: vetoTriggered ? 'veto_and_revise' : 'approved_round_1',
    vetoDirectives: revisionDirectives,
    round2Verify,
    round2Revision: vetoTriggered
      ? round2Verify?.finalGateStatus === 'revised_and_reverified'
        ? `合规规划师已依据裁判否决指令重新运行第 2 轮规划并经二次文本复核通过（剩余文本违规 0 项），新增 ${revisedFallbackSteps.length} 条前置保护项。`
        : `合规规划师已完成第 2 轮降级重规划（文本复核违规 0 项），但仍存在 ${round2Verify?.physicalBlockersRemaining.length ?? 0} 项物理/硬件硬红线（${(round2Verify?.physicalBlockersRemaining ?? []).join('、')}），已锁定为「人工核实保守模式」，实物核验整改前不签发直接放行。`
      : '第 1 轮提案全部通过安全边界审查，无需进入第 2 轮修订。',
    revisedActions: revisedFallbackSteps,
  }

  steps.push({
    step: 3,
    agentId: 'ComplianceVerdictPlanner',
    agentName: '合规裁决与行程规划 Agent',
    role: vetoTriggered ? '双轮修订规划（Round 1 → Round 2 重规划）' : '规则分层裁决 + A-E 规划',
    purpose: '整合上游 TravelVerdicts 规则置信分层、A–E 五阶段清单、AgentArts 知识库与重点旅客预约卡，并在裁判否决后带约束重新执行第 2 轮规划。',
    activationReason: vetoTriggered
      ? '先生成第 1 轮出行与预约提案，并在收到安全裁判 VETO 后带安全约束重新运行第 2 轮规划与预约话术生成。'
      : '基于黑板画像与辅具真相生成 A–E 分层出行清单与预约信息卡草案。',
    writesToBlackboard: ['blackboard.verdictTiers', 'blackboard.travelPlan', 'blackboard.reservationBrief'],
    handoffTo: vetoTriggered ? 'AdversarialSafetyCritic（驳回后完成 Round 2 重规划并二次复核）' : 'AdversarialSafetyCritic',
    mcpTool: 'plan_accessible_travel',
    kbDoc: kbCitation?.kbDoc || 'none',
    kbExcerpt: kbCitation?.excerpt || '当前交通方式暂无内置城市级条款，已提示人工核实官方渠道。',
    status: vetoTriggered ? 'revised' : 'completed',
    durationMs: travelOut.durationMs + round2ReplanDurationMs,
    summary: vetoTriggered
      ? `${plannerRound1Summary} 经裁判否决后已带约束重跑第 2 轮规划（新增 ${revisedFallbackSteps.length} 条硬保护前置动作，二次文本复核违规 ${round2Verify?.textViolationsRemaining ?? 0} 项）。`
      : plannerRound1Summary,
    output: { ...travelOut, revisionRound: revisionLoop.rounds, revisedActions: revisedFallbackSteps, round2Verify },
  })

  steps.push({
    step: 4,
    agentId: 'AdversarialSafetyCritic',
    agentName: '对抗式反幻觉裁判 Agent',
    role: '独立安全否决权（VETO + 二次复核）',
    purpose: '与规划师保持立场隔离，专职拦截未核对参数、民航 300Wh 红线、窄门卡门、硬件高危异常与越界承诺，并在二轮修订后执行二次文本复核（同时审查最终大模型汇总输出）。',
    activationReason: '强制安全闸门：任何面向残障用户的行动建议及大模型文本输出在交付前必须经过独立裁判审计。',
    writesToBlackboard: ['blackboard.safetyGate', 'blackboard.revisionLoop'],
    handoffTo: vetoTriggered ? '打回 ComplianceVerdictPlanner 重规划 → 二次复核 → EmpathyEscortSynthesizer' : 'EmpathyEscortSynthesizer',
    mcpTool: 'verify_evidence_safety',
    status: verifyOut.blockedCount > 0 ? 'intercepted' : 'completed',
    durationMs: verifyOut.durationMs,
    summary: verifyOut.blockedCount > 0
      ? `行使 VETO 否决权：拦截 ${verifyOut.blockedCount} 项高风险/物理红线项，已打回规划师重跑第 2 轮并完成二次文本复核（状态：${round2Verify?.finalGateStatus}）。`
      : '全部数值、门宽、硬件遥测与结论均符合安全边界，第 1 轮直接通过审查。',
    output: { ...verifyOut, round2Verify },
  })

  // =========================================================================
  // AGENT 5: EmpathyEscortSynthesizer (Disability-Adapted Delivery + App Sync)
  // =========================================================================
  const escortOut = executeMcpTool('compose_care_escort', {
    destination,
    disabilityNames: routeOut.summary.names,
    deviceSummary: `${auditOut.title}${auditOut.extractedSpecs.widthCm ? `（宽 ${auditOut.extractedSpecs.widthCm} cm）` : ''}`,
    includeHospitalPrep: Boolean(request.includeHospitalPrep ?? scenarioInput?.includeHospitalPrep ?? true),
  })

  const finalSteps = [...revisedFallbackSteps, ...escortOut.stepByStep]
  const finalSignboard = criticalHardwareAlerts.length > 0
    ? `【紧急无障碍协助】${escortOut.signboardText} 当前设备提醒：${criticalHardwareAlerts.map(a => a.message).join(' ')}`
    : escortOut.signboardText

  steps.push({
    step: 5,
    agentId: 'EmpathyEscortSynthesizer',
    agentName: '同理心护航与交付 Agent',
    role: '人性化翻译 + 主应用回写',
    purpose: '将工程审计结果翻译成贴合残障类别的单步指引、高对比度大字沟通卡与可一键同步回主应用的预约卡。',
    activationReason: '仅在裁判完成安全审查后运行，将最终黑板共识落地到用户现场真正用得上的卡片与语音播报。',
    writesToBlackboard: ['blackboard.escort', 'blackboard.appSyncPayload'],
    handoffTo: '主应用共享状态（预约卡 / 大字求助卡 / 出行清单 / SIS 语音）',
    mcpTool: 'compose_care_escort',
    status: 'completed',
    durationMs: escortOut.durationMs,
    summary: `已将${vetoTriggered ? '二轮降级修订后' : ''}安全共识转化为 ${finalSteps.length} 条单步执行指引、现场大字求助卡与重点旅客预约话术，可一键写回主应用。`,
    output: { ...escortOut, stepByStep: finalSteps, signboardText: finalSignboard },
  })

  // Optional Cloud Synthesis: Huawei Cloud AgentArts or Huawei Cloud MaaS
  // CRITICAL: Every generative LLM narrative is audited by verify_evidence_safety before delivery!
  let cloudEngine = 'local-organic-blackboard-orchestrator'
  let cloudNarrative = ''
  let maasUsage = null
  let maasAudit = { audited: false, passed: true, intercepted: false, blockedReasons: [] }

  const agentArtsCloud = await callAgentArtsCloudIfConfigured(
    { prompt: promptText, routeOut, auditOut, travelOut, verifyOut, round2Verify, escortOut, hardwareAlerts, revisionLoop },
    config,
    fetcher,
  )
  if (agentArtsCloud) {
    const rawCloudText = String(agentArtsCloud.summary || agentArtsCloud.answer || '').slice(0, 600)
    const cloudCheck = executeMcpTool('verify_evidence_safety', {
      draftClaims: [rawCloudText],
      mode,
      batteryWh: effectiveBatteryWh,
      doorFitStatus: auditOut.doorFit.status,
      textOnlyAudit: true,
    })
    maasAudit = {
      audited: true,
      passed: cloudCheck.passed,
      intercepted: !cloudCheck.passed,
      blockedReasons: cloudCheck.blocked.map(b => b.reason),
    }
    if (cloudCheck.passed && rawCloudText.trim()) {
      cloudEngine = 'huawei-agentarts-cloud'
      cloudNarrative = rawCloudText.trim()
    }
  } else if (config.maas.configured) {
    const maasRes = await callHuaweiMaaS(
      {
        messages: [
          {
            role: 'system',
            content: '你是面向残障人士的无障碍多智能体总控官。请严格基于共享黑板中已完成裁判审查与二轮修订的结果（含实时硬件遥测告警），用120字以内纯中文白话写出冷静、温和、准确、绝不把未确认或已拦截项说成已放行、绝不虚构实时电梯状态、绝不做医疗诊断的汇总建议。',
          },
          {
            role: 'user',
            content: JSON.stringify({
              disability: routeOut.summary.names,
              hardwareAlerts: hardwareAlerts.map(a => a.message),
              aidAuditSkipped: aidStepStatus === 'skipped',
              conflicts: auditOut.conflicts.length,
              doorFit: auditOut.doorFit.note,
              verdictConfidence: confidenceLabel,
              travelSummary: travelOut.summary,
              vetoTriggered,
              blocked: verifyOut.blocked.map(b => b.reason),
              round2GateStatus: round2Verify?.finalGateStatus ?? 'approved_round_1',
            }),
          },
        ],
        maxTokens: 1024,
      },
      { config, fetcher },
    )
    if (maasRes.usage) {
      const promptTokens = Number(maasRes.usage.prompt_tokens || 0)
      const completionTokens = Number(maasRes.usage.completion_tokens || 0)
      const totalTokens = Number(maasRes.usage.total_tokens || promptTokens + completionTokens)
      // Huawei Cloud MaaS DeepSeek-V4.1-Flash-1017 official pricing: input ¥2.00/1M, output ¥8.00/1M
      const estimatedCostCny = +((promptTokens * 2 + completionTokens * 8) / 1_000_000).toFixed(6)
      maasUsage = { promptTokens, completionTokens, totalTokens, estimatedCostCny }
    }
    if (maasRes.ok && maasRes.content.trim()) {
      const candidateText = maasRes.content.trim().slice(0, 600)
      const narrativeCheck = executeMcpTool('verify_evidence_safety', {
        draftClaims: [candidateText],
        mode,
        batteryWh: effectiveBatteryWh,
        doorFitStatus: auditOut.doorFit.status,
        textOnlyAudit: true,
      })
      maasAudit = {
        audited: true,
        passed: narrativeCheck.passed,
        intercepted: !narrativeCheck.passed,
        blockedReasons: narrativeCheck.blocked.map(b => b.reason),
      }
      if (narrativeCheck.passed) {
        cloudEngine = `huawei-maas:${maasRes.model}`
        cloudNarrative = candidateText
      } else {
        cloudEngine = `huawei-maas:${maasRes.model}:guardrail-fallback`
      }
    }
  }

  if (!cloudNarrative) {
    cloudNarrative = [
      `已围绕「${routeOut.summary.names.join(' + ') || '无障碍出行'}」完成有机多 Agent 黑板协同（${revisionLoop.rounds} 轮校验${aidStepStatus === 'skipped' ? '，已按需跳过无关重型辅具核验' : ''}）。`,
      criticalHardwareAlerts.length > 0 ? `硬件哨兵捕获 ${criticalHardwareAlerts.length} 项紧急告警，已优先切入应急降级方案。` : '',
      aidStepStatus !== 'skipped' ? auditOut.doorFit.note : '',
      verifyOut.blockedCount > 0
        ? `安全裁判行使否决权拦截 ${verifyOut.blockedCount} 项高风险/物理红线项，已完成第 2 轮保守重规划并经二次文本复核，请完成实物核验后再出发。`
        : '关键参数与规则均已对齐依据，可按 A–E 五阶段清单与预约卡稳步准备。',
    ].filter(Boolean).join(' ')
  }

  const totalDurationMs = Date.now() - startedAt
  const completenessRatio = `${generatedCount}/${totalCount}`

  const blackboard = {
    schema: 'smart-travel-blackboard.v2',
    disability: {
      names: routeOut.summary.names,
      multiple: routeOut.summary.multiple,
      overallGrade: routeOut.summary.overallGrade,
      adaptations: routeOut.adaptations,
    },
    hardware: {
      connectedCount: connectedHardware.length,
      alertsCount: hardwareAlerts.length,
      criticalCount: criticalHardwareAlerts.length,
      interrupted: criticalHardwareAlerts.length > 0,
      simulatedOnly: connectedHardware.length > 0 && connectedHardware.every(d => d.simulated),
      devices: connectedHardware,
      alerts: hardwareAlerts,
    },
    aidTruth: {
      evaluated: aidStepStatus !== 'skipped',
      factsCount: auditOut.factsCount,
      conflictsCount: auditOut.conflicts.length,
      doorFit: auditOut.doorFit,
    },
    verdictTiers: travelOut.verdictTiers ?? [],
    reservationBrief,
    safetyGate: {
      verdict: verifyOut.verdict,
      blockedCount: verifyOut.blockedCount,
      warningCount: verifyOut.warningCount,
      round2Verify,
      maasAudit,
    },
  }

  const appSyncPayload = {
    homeDoorCm,
    seatWidthCm,
    mode,
    carrier,
    from,
    to,
    date,
    batteryWh: effectiveBatteryWh,
    wheelchairWidthCm: auditOut.extractedSpecs.widthCm,
    signboardText: finalSignboard,
    reservationBrief,
    emergencyRecommended: criticalHardwareAlerts.length > 0,
    triggerSource,
  }

  const result = {
    runId,
    scenarioId: preset?.id || 'custom',
    triggerSource,
    prompt: promptText,
    engine: cloudEngine,
    createdAt: new Date().toISOString(),
    durationMs: totalDurationMs,
    maasUsage,
    maasAudit,
    metrics: {
      agentsExecuted: steps.length,
      activeAgentsCount: steps.filter(s => s.status !== 'skipped').length,
      skippedAgentsCount: steps.filter(s => s.status === 'skipped').length,
      revisionRounds: revisionLoop.rounds,
      mcpToolsCalled: steps.filter(s => s.status !== 'skipped').length + (vetoTriggered ? 2 : 0) + (maasAudit.audited ? 1 : 0),
      kbHits,
      conflictsDetected: auditOut.conflicts.length,
      hardwareAlertsCount: hardwareAlerts.length,
      verifierIntercepted: verifyOut.blockedCount,
      completenessRatio,
    },
    executiveSummary: cloudNarrative,
    blackboard,
    revisionLoop,
    steps,
    actionableArtifacts: {
      seatWidthCm,
      doorFit: auditOut.doorFit,
      sellerQuestions: auditOut.sellerQuestions,
      signboardText: finalSignboard,
      stepByStep: finalSteps,
      travelStages: travelOut.stages,
      verdictTiers: travelOut.verdictTiers ?? [],
      reservationBrief,
      hardwareAlerts,
      blockedAlerts: verifyOut.blocked,
      appSyncPayload,
    },
  }

  // Track 1 Cloud Persistence: Cache in Huawei Cloud DCS Redis + Log Audit to Huawei Cloud RDS
  const [cacheStatus, auditStatus] = await Promise.all([
    redis ? redis.setJson(`agent:run:${runId}`, result, 1800) : Promise.resolve({ backend: 'disabled' }),
    rds
      ? rds.recordAgentAudit({
          runId,
          scenarioId: result.scenarioId,
          engine: cloudEngine,
          disabilitySummary: routeOut.summary.names.join('+'),
          mcpCallsCount: result.metrics.mcpToolsCalled,
          verifierBlockedCount: verifyOut.blockedCount,
          completenessRatio,
          durationMs: totalDurationMs,
          createdAt: result.createdAt,
        })
      : Promise.resolve({ backend: 'disabled' }),
  ])

  result.persistence = {
    redisBackend: cacheStatus.backend,
    rdsBackend: auditStatus.backend,
  }

  return result
}
