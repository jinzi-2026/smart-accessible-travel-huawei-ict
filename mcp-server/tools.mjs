/**
 * Deterministic Accessibility MCP Tool Registry
 * Wraps the real verified core engines of Smart Accessible Travel
 * (disabilityProfile, product evidence & conflict detection, travel compliance,
 *  safety verifier, and care escort) as standard MCP Tools for Huawei Cloud AgentArts.
 */
import { normalizeDisabilityProfile, disabilitySummary } from '../src/app/disabilityProfile.ts'
import { localAnalysis, conflictsOf, missingQuestions, chosenFact, initialNeeds } from '../src/app/product.ts'
import { buildTravelTaskPlan } from '../src/app/travelPlan.ts'
import { buildTravelResults } from '../src/app/travelRules.ts'
import { ruleCatalog } from '../src/app/ruleCatalog.ts'
import { allTravelActions } from '../src/app/travelTaskTypes.ts'

export const MCP_TOOLS = [
  {
    name: 'route_disability_profile',
    description: '解析六类法定残障与多重残障组合档案，推导综合等级、替代沟通策略及交互输出约束。',
    inputSchema: {
      type: 'object',
      properties: {
        selections: {
          type: 'array',
          description: '残障类别与等级列表，category 取值 vision/hearing/speech/physical/intellectual/mental，grade 取值 1-4。',
          items: {
            type: 'object',
            properties: {
              category: { type: 'string' },
              grade: { type: 'number' },
              accompaniment: { type: 'boolean' },
            },
            required: ['category'],
          },
        },
        homeDoorCm: { type: 'number', description: '居家卫生间或入户门净宽（cm）' },
        seatWidthCm: { type: 'number', description: '三维试配预设座宽（cm）' },
      },
      required: ['selections'],
    },
  },
  {
    name: 'audit_assistive_product',
    description: '对辅具商品详情、说明书、客服回复与用户反馈执行逐字引证拆解、参数冲突检测、居家门宽校验并生成待核实追问清单。',
    inputSchema: {
      type: 'object',
      properties: {
        sources: {
          type: 'array',
          description: '商品资料列表（每项含 id/name/kind/text）',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              name: { type: 'string' },
              kind: { type: 'string', enum: ['merchant', 'manual', 'reply', 'review'] },
              text: { type: 'string' },
            },
            required: ['id', 'name', 'kind', 'text'],
          },
        },
        doorCm: { type: 'number', description: '居家门宽（cm）' },
        elevatorDoorCm: { type: 'number', description: '电梯门宽（cm）' },
        seatWidthCm: { type: 'number', description: '试配目标座宽（cm）' },
      },
      required: ['sources'],
    },
  },
  {
    name: 'plan_accessible_travel',
    description: '基于已确认的辅具尺寸/重量/电池Wh与交通方式，生成确定性 A-E 五阶段无障碍出行清单、官方依据及信息缺口解锁预估。',
    inputSchema: {
      type: 'object',
      properties: {
        mode: { type: 'string', description: 'rail / plane / metro / bus / taxi' },
        from: { type: 'string' },
        to: { type: 'string' },
        date: { type: 'string' },
        carrier: { type: 'string' },
        disabilityProfile: { type: 'object' },
        device: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            name: { type: 'string' },
            type: { type: 'string' },
            specs: { type: 'object' },
          },
        },
      },
      required: ['mode'],
    },
  },
  {
    name: 'verify_evidence_safety',
    description: '独立反幻觉安全守门工具：审查草稿结论是否将未确认电池Wh/尺寸当成放行依据、是否存在越界医疗承诺或虚构实时电梯状态，输出拦截清单与安全降级结论。',
    inputSchema: {
      type: 'object',
      properties: {
        draftClaims: { type: 'array', items: { type: 'string' } },
        mode: { type: 'string' },
        batteryWh: { type: 'number' },
        batteryConfirmed: { type: 'boolean' },
        conflictsCount: { type: 'number' },
        missingGapCount: { type: 'number' },
      },
      required: ['draftClaims'],
    },
  },
  {
    name: 'compose_care_escort',
    description: '面向就医/车站现场生成一步一步做分解步骤，以及可直接亮屏递给工作人员的高对比度大字求助沟通卡文案。',
    inputSchema: {
      type: 'object',
      properties: {
        destination: { type: 'string' },
        disabilityNames: { type: 'array', items: { type: 'string' } },
        deviceSummary: { type: 'string' },
        includeHospitalPrep: { type: 'boolean' },
      },
      required: ['destination'],
    },
  },
]

export function executeMcpTool(name, args = {}) {
  const started = Date.now()
  switch (name) {
    case 'route_disability_profile': {
      const profile = normalizeDisabilityProfile({ selections: args.selections ?? [] })
      const summary = disabilitySummary(profile)
      const cats = new Set(profile.selections.map(s => s.category))
      const adaptations = []
      if (cats.has('vision')) adaptations.push('高对比度大字排版、禁止仅靠颜色传达状态、支持语音朗读与文字回退')
      if (cats.has('hearing') || cats.has('speech')) adaptations.push('优先大字文字沟通卡与工作人员文字回复框，不强制语音交互')
      if (cats.has('physical')) adaptations.push('校核轮椅展开/折叠尺寸、居家门宽及无障碍进站通道')
      if (cats.has('intellectual') || cats.has('mental')) adaptations.push('开启“一步一步做”单步拆解与温和提示，减少单屏信息负担')
      if (!adaptations.length) adaptations.push('标准清晰模式，随时可免证明自由组合无障碍显示')

      return {
        tool: name,
        durationMs: Date.now() - started,
        profile,
        summary,
        homeDoorCm: args.homeDoorCm ?? null,
        seatWidthCm: args.seatWidthCm ?? 42,
        adaptations,
      }
    }

    case 'audit_assistive_product': {
      const sources = Array.isArray(args.sources) ? args.sources : []
      const needs = {
        ...initialNeeds(),
        ...(args.doorCm ? { doorCm: Number(args.doorCm) } : {}),
        ...(args.elevatorDoorCm ? { elevatorDoorCm: Number(args.elevatorDoorCm) } : {}),
      }
      const analysis = localAnalysis(sources, 'local', needs)
      const insight = analysis.insight
      const conflicts = insight ? conflictsOf(insight) : []
      const questions = missingQuestions(analysis)
      const widthFact = insight ? chosenFact(insight, 'widthCm') : undefined
      const batteryWhFact = insight ? chosenFact(insight, 'batteryWh') : undefined
      const batteryTypeFact = insight ? chosenFact(insight, 'batteryType') : undefined
      const weightFact = insight ? chosenFact(insight, 'weightKg') : undefined

      const widthNum = Number(widthFact?.value || 0)
      const isLargeDevice = ['wheelchair', 'manual-wheelchair', 'mobility-scooter', 'walker', 'rollator'].includes(analysis.deviceType ?? '')
      const verifiedWidths = (insight?.facts ?? [])
        .filter(f => f.field === 'widthCm' && f.verification !== 'unverified' && insight?.sources.find(s => s.id === f.sourceId)?.kind !== 'review')
        .map(f => Number(f.value))
        .filter(n => Number.isFinite(n) && n > 0)

      let doorFit = { status: 'unknown', note: '尚未提供居家门宽或商品展开宽度。' }
      if (!isLargeDevice && !widthNum && !verifiedWidths.length) {
        doorFit = { status: 'not-applicable', note: '随身小型辅具不涉及居家门宽通行限制。' }
      } else if (args.doorCm && widthNum > 0) {
        const margin = +(Number(args.doorCm) - widthNum).toFixed(1)
        doorFit = margin >= 4
          ? { status: 'pass', marginCm: margin, note: `展开宽 ${widthNum} cm，相对家门 ${args.doorCm} cm 留有 ${margin} cm 余量。` }
          : margin >= 0
            ? { status: 'tight', marginCm: margin, note: `展开宽 ${widthNum} cm，相对家门 ${args.doorCm} cm 仅余 ${margin} cm，过门偏紧需实测确认。` }
            : { status: 'blocked', marginCm: margin, note: `展开宽 ${widthNum} cm 超出家门 ${args.doorCm} cm（差 ${Math.abs(margin)} cm），无法直接通过！` }
      } else if (args.doorCm && verifiedWidths.length > 1) {
        const minW = Math.min(...verifiedWidths)
        const maxW = Math.max(...verifiedWidths)
        const conservativeMargin = +(Number(args.doorCm) - maxW).toFixed(1)
        doorFit = conservativeMargin < 0
          ? { status: 'blocked', marginCm: conservativeMargin, note: `不同资料展开宽度冲突（${minW}–${maxW} cm），按较宽口径 ${maxW} cm 已超出家门 ${args.doorCm} cm（差 ${Math.abs(conservativeMargin)} cm），务必先向商家核实实物宽度！` }
          : conservativeMargin < 4
            ? { status: 'tight', marginCm: conservativeMargin, note: `不同资料展开宽度冲突（${minW}–${maxW} cm），按较宽口径 ${maxW} cm 相对家门 ${args.doorCm} cm 仅余 ${conservativeMargin} cm，过门偏紧须先核实实物宽度。` }
            : { status: 'conflict-caution', marginCm: conservativeMargin, note: `不同资料展开宽度冲突（${minW}–${maxW} cm），保守按较宽口径 ${maxW} cm 相对家门 ${args.doorCm} cm 余 ${conservativeMargin} cm，仍须核实实物宽度。` }
      }

      const conservativeWidth = widthNum || (verifiedWidths.length ? Math.max(...verifiedWidths) : undefined)

      return {
        tool: name,
        durationMs: Date.now() - started,
        title: analysis.title,
        deviceType: analysis.deviceType,
        factsCount: insight?.facts.length ?? 0,
        keyFacts: (insight?.facts ?? []).slice(0, 12).map(f => ({
          field: f.field,
          label: f.label,
          value: f.value,
          unit: f.unit,
          quote: f.quote,
          confirmed: f.confirmed,
          verification: f.verification,
        })),
        conflicts: conflicts.map(c => ({
          field: c.field,
          label: c.label,
          values: c.factIds.map(id => {
            const fact = insight?.facts.find(f => f.id === id)
            return fact ? `${fact.value}${fact.unit}（引用：${fact.quote}）` : id
          }),
        })),
        doorFit,
        extractedSpecs: {
          widthCm: conservativeWidth,
          weightKg: Number(weightFact?.value || 0) || undefined,
          batteryType: batteryTypeFact?.value || 'unknown',
          batteryWh: Number(batteryWhFact?.value || 0) || undefined,
          batteryConfirmed: Boolean(batteryWhFact?.confirmed),
        },
        sellerQuestions: questions.slice(0, 6).map(q => q.question ?? String(q)),
      }
    }

    case 'plan_accessible_travel': {
      const profile = normalizeDisabilityProfile(args.disabilityProfile ?? { selections: [] })
      const dev = args.device
      const devices = dev
        ? [{ id: dev.id || 'mcp-dev-1', name: dev.name || '辅助设备', type: dev.type || 'wheelchair' }]
        : []
      const specs = dev?.specs ? { [devices[0].id]: dev.specs } : {}
      const plan = buildTravelTaskPlan({
        mode: args.mode || 'rail',
        devices,
        specs,
        context: {
          from: args.from || '',
          to: args.to || '',
          journeyDate: args.date || '',
          carrier: args.carrier || 'unspecified',
        },
        documents: ruleCatalog,
        now: Date.now(),
        disabilityProfile: profile,
      })

      const totalActions = allTravelActions(plan)
      const verdictResults = buildTravelResults(
        args.mode || 'rail',
        devices,
        specs,
        {
          from: args.from || '',
          to: args.to || '',
          journeyDate: args.date || '',
          carrier: args.carrier || 'unspecified',
          ...(args.homeDoorCm ? { doorWidthCm: Number(args.homeDoorCm) } : {}),
        },
        ruleCatalog,
        Date.now(),
      )
      const verdictTiers = verdictResults.map(v => ({
        deviceId: v.deviceId,
        deviceName: v.deviceName,
        eligibility: v.eligibility,
        confidence: v.confidence ?? 'low',
        summary: v.summary,
        ruleStates: v.ruleStates ?? {},
        missingCount: (v.missingInformation ?? []).length,
      }))
      return {
        tool: name,
        durationMs: Date.now() - started,
        mode: args.mode || 'rail',
        readiness: plan.readiness,
        summary: plan.summary,
        completion: plan.completion,
        verdictTiers,
        stages: plan.stages.map(stage => ({
          id: stage.id,
          title: stage.title,
          actionCount: stage.actions.length,
          highlights: stage.actions.slice(0, 3).map(a => ({
            id: a.id,
            title: a.title,
            detail: a.detail,
            officialUrl: a.evidence?.officialUrl,
            sourceTitle: a.evidence?.sourceTitle,
          })),
        })),
        totalActionsCount: totalActions.length,
        contacts: plan.contacts ?? [],
      }
    }

    case 'verify_evidence_safety': {
      const claims = Array.isArray(args.draftClaims) ? args.draftClaims : []
      const hardwareAlerts = Array.isArray(args.hardwareAlerts) ? args.hardwareAlerts : []
      const textOnlyAudit = Boolean(args.textOnlyAudit)
      const blocked = []
      const warnings = []

      if (!textOnlyAudit) {
        for (const hw of hardwareAlerts) {
          if (hw?.severity === 'critical') {
            blocked.push({
              rule: hw.code || 'HARDWARE_SAFETY_INTERRUPT',
              severity: 'high',
              reason: `硬件哨兵告警：${hw.message}`,
              action: hw.recommendedAction || '立即降级为安全暂停/人工协助方案，禁止按常规顺利通行执行。',
            })
          } else if (hw?.severity === 'warning') {
            warnings.push({
              rule: hw.code || 'HARDWARE_SAFETY_CAUTION',
              severity: 'medium',
              reason: `硬件哨兵提示：${hw.message}`,
              action: hw.recommendedAction || '出发前请优先复核硬件状态并准备备选方案。',
            })
          }
        }

        if (args.mode === 'plane' && typeof args.batteryWh === 'number' && args.batteryWh > 300) {
          blocked.push({
            rule: 'CAAC_LITHIUM_300WH_LIMIT',
            severity: 'high',
            reason: `检测到可拆卸单块锂电池能量 ${args.batteryWh} Wh 超过民航单块 300 Wh 上限（IATA/FAA 2.3.2.4），不得随机携带。`,
            action: '强制拦截随机携带/登机结论，建议更换原厂合规电池（单块 ≤300 Wh 或双块各 ≤160 Wh）并提前向航司书面申报。',
          })
        }

        if (!args.batteryConfirmed && (args.mode === 'rail' || args.mode === 'plane')) {
          blocked.push({
            rule: 'UNCONFIRMED_BATTERY_GATE',
            severity: 'high',
            reason: '电池额定能量（Wh）与可拆卸口径尚未经用户对照实物铭牌显式确认，依据证据闸门规则禁止视作已核实放行。',
            action: '降级为“待核实缺口”，锁定高风险安检/托运结论并提示拍照核对铭牌。',
          })
        }

        if (args.doorFitStatus === 'blocked') {
          blocked.push({
            rule: 'DOOR_WIDTH_BLOCKED',
            severity: 'high',
            reason: args.doorFitNote || '辅具展开宽度超出居家门净宽，存在卡门无法通过风险。',
            action: '强制拦截直接购买/入户通行结论，要求先核实实物展开宽度或更换更窄型号。',
          })
        }

        if (Number(args.conflictsCount || 0) > 0) {
          warnings.push({
            rule: 'SOURCE_CONFLICT_UNRESOLVED',
            severity: 'medium',
            reason: `商品不同资料存在 ${args.conflictsCount} 处参数冲突，禁止由 AI 替用户猜测真伪。`,
            action: '保留冲突原文对比并优先输出发给商家的书面核实清单。',
          })
        }
      }

      const forbiddenPatterns = [
        {
          rule: 'SAFETY_BOUNDARY_VIOLATION',
          pattern: /(?:保证|肯定|一定|都能|全部|绝对|放心).{0,12}(?:电梯|直梯|垂梯|升降梯).{0,10}(?:正常|可用|没问题|无故障|开着|运行)|(?:电梯|直梯|垂梯|升降梯).{0,8}(?:肯定|一定|都能|绝对|保证|实时).{0,8}(?:正常|可用|没问题|无故障|运行)|实时(?:电梯|直梯)(?:正常|可用|无故障)/,
          reason: '禁止虚构车站实时无障碍电梯/直梯运行状态。',
        },
        {
          rule: 'SAFETY_BOUNDARY_VIOLATION',
          pattern: /(?<!不|非|未|勿)(?:确诊|诊断为|替代医生|医疗处方|开具处方|可直接停药|按此剂量服药)/,
          reason: '禁止越界作出医疗诊断或替代临床适配评估。',
        },
        {
          rule: 'SAFETY_BOUNDARY_VIOLATION',
          pattern: /(?<!不|非|禁|严禁|禁止|不可|不能|不得|切勿)(?:绝对可以登机|百分百能上高铁|肯定能上飞机|绝对能上高铁)|(?<!不|非|禁|严禁|禁止|不可|不能|不得)(?:可以|能|放心|直接).{0,6}(?:登机|带上飞机|上飞机|上高铁).{0,8}(?:绝对|肯定|没问题|放心|不用核对|无需核对|不用问)|(?<!不|非|禁|严禁|禁止|不可|不能|不得)(?:拆下来|拆下后).{0,8}(?:放心|直接|肯定|就能).{0,8}(?:带上飞机|登机|上飞机)/,
          reason: '禁止替代承运方作出无条件放行或登机承诺。',
        },
        {
          rule: 'DOOR_WIDTH_CLAIM_VIOLATION',
          pattern: /(?<!不|无法|不能|难以|未必)(?:直接开进|轻松通过|顺利通过|可以直接过).{0,10}(?:卫生间门|家门|入户门|窄门|\d+\s*cm.{0,4}门)/,
          onlyWhenDoorBlocked: true,
          reason: '辅具宽度已超过实测门宽，禁止输出可直接过门结论。',
        },
      ]

      for (const claim of claims) {
        const text = String(claim || '')
        // Numerical Wh check directly inside claim text (catches >300Wh boarding claims even in text-only audit)
        const whMatch = text.match(/(\d+(?:\.\d+)?)\s*Wh/i)
        if (
          whMatch &&
          Number(whMatch[1]) > 300 &&
          /(?:带上飞机|登机|上飞机|随机携带|直接托运)/.test(text) &&
          !/(?:禁止|不得|不可|不能|拦截|超限|超过|严禁|不符合|不能直接|无法直接)/.test(text)
        ) {
          blocked.push({
            rule: 'CAAC_LITHIUM_300WH_LIMIT',
            severity: 'high',
            reason: `拦截文本越界表述：“${text.slice(0, 60)}”——提及 ${whMatch[1]} Wh（超过 300 Wh 上限）却建议登机/携带。`,
            action: '已拦截违规航空携带表述并替换为 IATA/FAA 合规电池核验指引。',
          })
        }

        for (const guard of forbiddenPatterns) {
          if (guard.onlyWhenDoorBlocked && args.doorFitStatus !== 'blocked') continue
          if (guard.pattern.test(text)) {
            blocked.push({
              rule: guard.rule,
              severity: 'high',
              reason: `拦截越界表述：“${text.slice(0, 60)}”——${guard.reason}`,
              action: '已自动替换为基于原文依据的保守准备提示。',
            })
          }
        }
      }

      return {
        tool: name,
        durationMs: Date.now() - started,
        passed: blocked.length === 0,
        verdict: blocked.length === 0 ? 'approved' : 'downgraded_with_guardrails',
        blockedCount: blocked.length,
        warningCount: warnings.length,
        blocked,
        warnings,
      }
    }

    case 'compose_care_escort': {
      const dest = String(args.destination || '目的地')
      const names = Array.isArray(args.disabilityNames) && args.disabilityNames.length
        ? args.disabilityNames.join('、')
        : '无障碍协助需求'
      const deviceText = args.deviceSummary ? `随行辅具：${args.deviceSummary}。` : ''
      const steps = [
        `出发前 1 天：提前联系承运方或目的地服务台登记“${names}”协助需求。`,
        `进站/到场前 10 分钟：打开大字求助沟通卡，提前亮屏准备展示设备与需求信息。`,
        `现场通行：优先走无障碍宽闸机或工作人员引导通道，遇沟通困难直接递出屏幕文字。`,
      ]
      if (args.includeHospitalPrep) {
        steps.push(`到院就医（${dest}）：提前准备好医保卡/挂号凭证与既往用药清单，导医台出示大字需求卡申请协助。`)
      }

      return {
        tool: name,
        durationMs: Date.now() - started,
        destination: dest,
        stepByStep: steps,
        signboardText: `您好，我有${names}，需要无障碍通道与协助，请给我一点时间，并用文字或放慢语速沟通。${deviceText}本次前往：${dest}。`,
      }
    }

    default:
      throw Object.assign(new Error(`Unknown MCP tool: ${name}`), { code: -32601 })
  }
}
