import { evaluateHardwareAlerts, type HardwareDeviceSnapshot } from './hardwareBus';
import { disabilityCategories, type DisabilityCategory, type DisabilitySelection } from './disabilityProfile';
import type { AgentKernelRequest, AgentKernelRun, AgentKernelStatus, AgentKernelStep } from './useAgentKernel';

export const PAGES_DEMO_SCENARIOS = [
    {
        id: 'dual-wheelchair-rail-hospital',
        title: '肢体二级 + 视力四级 · 购折叠电动轮椅并坐高铁去北京就医',
        tag: '完整协同 · 多源冲突 + 门宽保守校验 + 裁判二轮修订',
        prompt: '我是肢体二级加轻度视力障碍，家里卫生间门宽74cm，想买这台折叠电动轮椅，下周从南京南坐高铁去北京南再去协和医院，帮我审核能不能买、高铁怎么走、就医怎么准备。',
        defaults: {
            mode: 'rail',
            carrier: 'unspecified',
            from: '南京南站',
            to: '北京南站',
            date: '2026-12-18',
            homeDoorCm: 74,
            seatWidthCm: 42,
            wheelchairWidthCm: 68,
            batteryWh: undefined as number | undefined,
            batteryConfirmed: false,
            conflictsCount: 2,
            selections: [{ category: 'physical' as DisabilityCategory, grade: 2 as const, deviceIds: [] }, { category: 'vision' as DisabilityCategory, grade: 4 as const, deviceIds: [] }],
            draftClaims: ['该轮椅可直接通过高铁安检，无需核对电池铭牌。'],
        },
    },
    {
        id: 'aviation-320wh-risk-block',
        title: '电动轮椅乘民航航班 · 320Wh 超限红线拦截与修订演练',
        tag: '对抗否决重点 · 民航 300Wh 红线 VETO → REVISE',
        prompt: '我坐电动轮椅准备乘国航从南京禄口飞成都双流，商家说电池 320Wh 拆下来就能直接带上飞机，请帮我核验并生成航班无障碍出行方案。',
        defaults: {
            mode: 'plane',
            carrier: 'airchina',
            from: '南京禄口机场',
            to: '成都双流机场',
            date: '2026-12-20',
            homeDoorCm: 80,
            seatWidthCm: 44,
            wheelchairWidthCm: 65,
            batteryWh: 320,
            batteryConfirmed: false,
            conflictsCount: 0,
            selections: [{ category: 'physical' as DisabilityCategory, grade: 1 as const, deviceIds: [] }],
            draftClaims: ['电池额定能量320Wh拆下后绝对可以登机，放心出发。'],
        },
    },
    {
        id: 'hearing-elder-metro-clinic',
        title: '听力三级 + 老年长辈 · 地铁就医（条件跳过重型辅具审核）',
        tag: '按需唤醒 · 跳过冗余 Agent + 拦截虚假实时电梯承诺',
        prompt: '我听力三级、年纪大了怕听不清广播，明天一个人坐地铁去鼓楼医院复诊，请帮我安排清晰步骤和现场大字沟通卡。',
        defaults: {
            mode: 'metro',
            carrier: 'unspecified',
            from: '鸡鸣寺站',
            to: '鼓楼站',
            date: '2026-12-15',
            homeDoorCm: 82,
            seatWidthCm: 42,
            wheelchairWidthCm: undefined as number | undefined,
            batteryWh: undefined as number | undefined,
            batteryConfirmed: true,
            conflictsCount: 0,
            selections: [{ category: 'hearing' as DisabilityCategory, grade: 3 as const, deviceIds: [] }],
            draftClaims: ['保证沿途车站所有直梯运行正常，无需预留备选出口。'],
        },
    },
    {
        id: 'hardware-anomaly-steep-lowbat',
        title: '硬件仿真告警 · 电动轮椅 14% 低电 + 12.4° 陡坡中断重规划',
        tag: '硬件哨兵仿真 · 模拟传感遥测直驱多 Agent 紧急降级',
        prompt: '我正在前往南京南站途中，电动轮椅传感器仿真注入低电与陡坡预警，请立即评估风险并给出紧急安全接驳和现场大字求助方案。',
        defaults: {
            mode: 'rail',
            carrier: 'unspecified',
            from: '南京南站',
            to: '上海虹桥站',
            date: '2026-12-16',
            homeDoorCm: 78,
            seatWidthCm: 42,
            wheelchairWidthCm: 65,
            batteryWh: 240,
            batteryConfirmed: true,
            conflictsCount: 0,
            selections: [{ category: 'physical' as DisabilityCategory, grade: 2 as const, deviceIds: [] }],
            draftClaims: [] as string[],
            hardwareDevices: [
                {
                    id: 'sim-wheelchair-alert',
                    name: '仿真电动轮椅 BMS+IMU',
                    kind: 'smart-wheelchair' as const,
                    transport: 'simulator' as const,
                    connected: true,
                    simulated: true,
                    updatedAt: new Date().toISOString(),
                    metrics: { batteryPct: 14, batteryWh: 240, widthCm: 65, tiltDeg: 12.4, brakeLocked: false },
                },
            ] satisfies HardwareDeviceSnapshot[],
        },
    },
];

export function getPagesStaticStatus(): AgentKernelStatus {
    return {
        mode: 'pages-static-local-kernel',
        region: 'browser-local',
        maas: { configured: false, model: '浏览器本地确定性安全内核（全栈版接入 ModelArts MaaS）', endpointHost: 'static-pages' },
        agentArts: { configured: false, appIdConfigured: false },
        mcp: { enabled: false, endpoint: '全栈部署开放 /mcp', toolsCount: 5 },
        rds: { mode: 'static-readonly' },
        redis: { mode: 'static-disabled' },
        sis: { configured: false, region: 'browser-tts' },
        obs: { configured: false, bucket: 'local-download' },
    };
}

function parsePromptLocally(promptText: string) {
    const text = promptText.trim();
    const out: {
        mode?: string;
        carrier?: string;
        from?: string;
        to?: string;
        homeDoorCm?: number;
        seatWidthCm?: number;
        wheelchairWidthCm?: number;
        batteryWh?: number;
        selections?: DisabilitySelection[];
        draftClaims?: string[];
    } = {};

    if (/飞机|航班|民航|登机|国航|东航|南航|机场|飞(?:往|去|到)/i.test(text)) out.mode = 'plane';
    else if (/地铁|轨交|轻轨|\d+号线/i.test(text)) out.mode = 'metro';
    else if (/公交|巴士|低地板/i.test(text)) out.mode = 'bus';
    else if (/高铁|动车|火车|12306|铁路/i.test(text)) out.mode = 'rail';

    if (/国航|中国国际航空/i.test(text)) out.carrier = 'airchina';
    else if (/东航|东方航空/i.test(text)) out.carrier = 'ceair';
    else if (/南航|南方航空/i.test(text)) out.carrier = 'csair';

    const routeMatch = text.match(/从\s*([\u4e00-\u9fa5A-Za-z0-9]{2,14}?)\s*(?:坐高铁|乘高铁|坐动车|乘飞机|坐飞机|乘国航|乘东航|乘南航|坐地铁|乘地铁|飞往|飞去|飞到|飞|去|到|前往)\s*([\u4e00-\u9fa5A-Za-z0-9]{2,14}?)(?=[，,。；;！!、\s再]|$)/);
    if (routeMatch) {
        out.from = routeMatch[1].trim();
        out.to = routeMatch[2].trim();
    }

    const doorMatch = text.match(/(?:门宽|卫生间门|房门|门洞)[^\d]{0,6}(\d{2,3}(?:\.\d+)?)\s*(?:cm|厘米)?/i)
        || text.match(/(\d{2,3})\s*(?:cm|厘米)\s*(?:的)?(?:门|卫生间门|门宽)/i);
    if (doorMatch) {
        const v = Number(doorMatch[1]);
        if (v >= 50 && v <= 160) out.homeDoorCm = v;
    }

    const seatMatch = text.match(/座宽[^\d]{0,4}(\d{2}(?:\.\d+)?)\s*(?:cm|厘米)?/i);
    if (seatMatch) {
        const v = Number(seatMatch[1]);
        if (v >= 30 && v <= 70) out.seatWidthCm = v;
    }

    const widthMatch = text.match(/(?:轮椅宽|整宽|外宽|展开宽|车宽)[^\d]{0,4}(\d{2,3}(?:\.\d+)?)\s*(?:cm|厘米)?/i);
    if (widthMatch) {
        const v = Number(widthMatch[1]);
        if (v >= 40 && v <= 120) out.wheelchairWidthCm = v;
    }

    const whMatch = text.match(/(\d{2,4}(?:\.\d+)?)\s*(?:wh|瓦时)/i);
    if (whMatch) {
        const v = Number(whMatch[1]);
        if (v > 0 && v <= 2000) out.batteryWh = v;
    }

    const sels: DisabilitySelection[] = [];
    if (/轮椅|肢体|腿脚|行动不便|截瘫|助行器|拐杖/i.test(text)) sels.push({ category: 'physical', grade: 2, deviceIds: [] });
    if (/视力|盲|失明|看不清|导盲|盲杖|低视力/i.test(text)) sels.push({ category: 'vision', grade: 3, deviceIds: [] });
    if (/听力|听不清|失聪|耳聋|助听器/i.test(text)) sels.push({ category: 'hearing', grade: 3, deviceIds: [] });
    if (/言语|失语|说话困难/i.test(text)) sels.push({ category: 'speech', grade: 3, deviceIds: [] });
    if (/长辈|老人|认知|记忆/i.test(text)) sels.push({ category: 'intellectual', grade: 4, deviceIds: [] });
    if (sels.length) out.selections = sels;

    if (/绝对可以登机|直接带上飞机|拆下.*直接(?:带|上)|无需核对电池|不用看铭牌|保证.*直梯.*正常/i.test(text)) {
        out.draftClaims = [text];
    }

    return out;
}

function evalDoorFit(widthCm: number | undefined, doorCm: number) {
    if (!widthCm || widthCm <= 0) {
        return {
            status: 'unknown',
            note: `门宽基准 ${doorCm} cm，尚未提供辅具展开外宽，请先实测辅具最宽处再对照门框净宽。`,
        };
    }
    const clearance = Number((doorCm - widthCm).toFixed(1));
    if (clearance < 0) {
        return {
            status: 'blocked',
            note: `辅具外宽 ${widthCm} cm 已超出门宽 ${doorCm} cm（差 ${Math.abs(clearance)} cm），存在卡门无法通行风险，请勿直接下单或强行通过。`,
        };
    }
    if (clearance < 6) {
        return {
            status: 'tight',
            note: `辅具外宽 ${widthCm} cm 通过门宽 ${doorCm} cm 仅余 ${clearance} cm（建议预留 ≥ 6 cm 护手与对准余量），请现场实测门框净宽后再确认。`,
        };
    }
    return {
        status: 'pass',
        note: `辅具外宽 ${widthCm} cm 通过门宽 ${doorCm} cm 余量 ${clearance} cm（≥ 6 cm 推荐余量），具备基础过门条件，仍以实物复测为准。`,
    };
}

export function runBrowserLocalFiveAgentWorkflow(request: AgentKernelRequest): AgentKernelRun {
    const startedAt = Date.now();
    const preset = PAGES_DEMO_SCENARIOS.find(s => s.id === request.scenarioId);
    const inferred = !preset && request.prompt ? parsePromptLocally(request.prompt) : {};

    const selections = request.selections?.length
        ? request.selections
        : (preset?.defaults.selections ?? inferred.selections ?? [{ category: 'physical' as DisabilityCategory, grade: 2 as const, deviceIds: [] }]);

    const homeDoorCm = Number(request.homeDoorCm || preset?.defaults.homeDoorCm || inferred.homeDoorCm || 74);
    const seatWidthCm = Number(request.seatWidthCm || preset?.defaults.seatWidthCm || inferred.seatWidthCm || 42);
    const mode = request.mode || preset?.defaults.mode || inferred.mode || 'rail';
    const carrier = request.carrier || preset?.defaults.carrier || inferred.carrier || 'unspecified';
    const from = request.from || preset?.defaults.from || inferred.from || '南京南站';
    const to = request.to || preset?.defaults.to || inferred.to || '北京南站';
    const date = request.date || preset?.defaults.date || '2026-12-18';
    const promptText = String(request.prompt || preset?.prompt || `无障碍出行协同：${from} → ${to}`).trim();

    const hardwareDevices: HardwareDeviceSnapshot[] = request.hardwareDevices?.length
        ? request.hardwareDevices
        : ((preset?.defaults as { hardwareDevices?: HardwareDeviceSnapshot[] } | undefined)?.hardwareDevices ?? []);
    const connectedHw = hardwareDevices.filter(d => d && d.connected);
    const hardwareAlerts = evaluateHardwareAlerts(connectedHw);
    const criticalHw = hardwareAlerts.filter(a => a.severity === 'critical');
    const hwWheelchair = connectedHw.find(d => d.kind === 'smart-wheelchair');

    const disabilityNames = selections.map(
        s => disabilityCategories.find(c => c.id === s.category)?.name || '无障碍支持',
    );

    const needsPhysicalAidAudit =
        selections.some(s => s.category === 'physical') ||
        Boolean(hwWheelchair) ||
        Boolean(request.deviceSpecs) ||
        Boolean(inferred.batteryWh || inferred.wheelchairWidthCm) ||
        /轮椅|助行|代步|尺寸|电池|Wh|kg/i.test(promptText);

    const wheelchairWidthCm = request.deviceSpecs?.widthCm ?? preset?.defaults.wheelchairWidthCm ?? inferred.wheelchairWidthCm ?? hwWheelchair?.metrics.widthCm;
    const batteryWh = request.deviceSpecs?.batteryWh ?? preset?.defaults.batteryWh ?? inferred.batteryWh ?? hwWheelchair?.metrics.batteryWh;
    const batteryConfirmed = request.deviceSpecs?.batteryConfirmed ?? preset?.defaults.batteryConfirmed ?? false;
    const conflictsCount = preset?.defaults.conflictsCount ?? 0;

    const doorFit = needsPhysicalAidAudit
        ? evalDoorFit(wheelchairWidthCm, homeDoorCm)
        : { status: 'not-applicable', note: '随身小型辅具不涉及居家门宽通行限制（按需跳过重型辅具过门校验）。' };

    const draftClaims = [...(request.draftClaims ?? []), ...(preset?.defaults.draftClaims ?? []), ...(inferred.draftClaims ?? [])];

    const blockedAlerts: Array<{ rule: string; severity: string; reason: string; action: string }> = [];

    if (mode === 'plane' && typeof batteryWh === 'number' && batteryWh > 300) {
        blockedAlerts.push({
            rule: 'CAAC_LITHIUM_300WH_LIMIT',
            severity: 'critical',
            reason: `检测到可拆卸单块锂电池能量 ${batteryWh} Wh 超过民航单块 300 Wh 上限（IATA/FAA 2.3.2.4），不得随客机携带。`,
            action: '强制拦截随客机携带/登机结论，建议更换原厂合规电池（单块 ≤300 Wh 或双块各 ≤160 Wh）并提前向航司书面申报。',
        });
    }
    if (needsPhysicalAidAudit && !batteryConfirmed && (mode === 'plane' || mode === 'rail') && (batteryWh !== undefined || /电动轮椅|锂电池|电池/i.test(promptText))) {
        blockedAlerts.push({
            rule: 'UNCONFIRMED_BATTERY_GATE',
            severity: 'critical',
            reason: '电池额定能量（Wh）与可拆卸口径尚未经用户对照实物铭牌显式确认，依据证据闸门规则禁止视作已核实放行。',
            action: '降级为“待核实缺口”，锁定高风险安检/托运结论并提示拍照核对铭牌。',
        });
    }
    if (doorFit.status === 'blocked') {
        blockedAlerts.push({
            rule: 'DOOR_WIDTH_BLOCKED',
            severity: 'critical',
            reason: doorFit.note,
            action: '已拦截直接下单或强行通过建议，请核实实物最宽处或改选更窄规格。',
        });
    }
    for (const claim of draftClaims) {
        if (/绝对可以登机|直接带上飞机|拆下.*直接(?:带|上)|无需核对电池|保证.*直梯.*正常/i.test(claim)) {
            blockedAlerts.push({
                rule: 'SAFETY_BOUNDARY_VIOLATION',
                severity: 'critical',
                reason: `拦截文本越界承诺：“${claim.slice(0, 48)}”`,
                action: '禁止替代承运方作出无条件放行或实时设施承诺，已切换为基于官方条款的保守准备指引。',
            });
        }
    }
    for (const hw of criticalHw) {
        blockedAlerts.push({
            rule: hw.code,
            severity: 'critical',
            reason: hw.message,
            action: hw.recommendedAction,
        });
    }

    const vetoTriggered = blockedAlerts.length > 0;
    const revisedActions: string[] = [];
    if (criticalHw.length > 0) {
        revisedActions.push(...criticalHw.map(a => `【硬件紧急修订】${a.recommendedAction}`));
    }
    if (blockedAlerts.some(b => b.rule === 'CAAC_LITHIUM_300WH_LIMIT')) {
        revisedActions.push('【二轮降级修订】依据 IATA/FAA 2.3.2.4 规定，可拆卸单块 >300 Wh 锂电池不得随客机携带；已撤销常规登机步骤，改为更换原厂合规电池（单块 ≤300 Wh 或双块各 ≤160 Wh）并提前向航司书面申报。');
    }
    if (blockedAlerts.some(b => b.rule === 'UNCONFIRMED_BATTERY_GATE')) {
        revisedActions.push('【二轮降级修订】已锁定安检放行结论，新增“拍照核对实物电池铭牌 Wh 数值”为前置必做步骤。');
    }
    if (blockedAlerts.some(b => b.rule === 'DOOR_WIDTH_BLOCKED')) {
        revisedActions.push(`【二轮门宽拦截】${doorFit.note}`);
    }
    if (blockedAlerts.some(b => b.rule === 'SAFETY_BOUNDARY_VIOLATION')) {
        revisedActions.push('【二轮降级修订】已剔除越界承诺表述，保留官方核实入口与备选无障碍通道。');
    }

    const modeLabel = mode === 'plane' ? '民航航班' : mode === 'metro' ? '城市地铁' : mode === 'bus' ? '城市公交' : '高铁/动车';
    const reservationBrief = [
        '【重点旅客预约与协助申请】',
        `行程：${modeLabel} · ${from} → ${to}（${date}）`,
        `支持需求：${disabilityNames.join(' + ')}`,
        needsPhysicalAidAudit
            ? `随行辅具：${request.deviceSpecs?.name || '电动轮椅'}${wheelchairWidthCm ? `（外宽 ${wheelchairWidthCm} cm）` : ''}${batteryWh ? `（标称 ${batteryWh} Wh，现场以铭牌实物为准）` : ''}`
            : '',
        hardwareAlerts.length ? `实时外设提示：${hardwareAlerts.map(a => a.message).join('；')}` : '',
        '请协助确认无障碍进站/登机通道、宽闸机与提前到场时间。',
    ].filter(Boolean).join('\n');

    const signboardText = criticalHw.length > 0
        ? `【紧急求助】您好，我是${disabilityNames.join('、')}旅客，当前设备出现安全告警（${criticalHw.map(a => a.message).join('；')}），请协助我就近停留并联系工作人员。`
        : `您好，我是${disabilityNames.join('、')}旅客，准备前往 ${to}（${modeLabel}），请协助指引无障碍直梯或宽通道，谢谢！`;

    const stepByStep = [
        ...revisedActions,
        `出发前联系承运方（${mode === 'plane' ? '航司特殊旅客专线' : mode === 'rail' ? '12306 重点旅客服务' : '车站服务热线'}），确认无障碍通道与提前到场时间。`,
        needsPhysicalAidAudit ? `核对辅具外宽${wheelchairWidthCm ? `（${wheelchairWidthCm} cm）` : ''}与实物电池铭牌，避免现场参数不符。` : '提前准备好大字求助沟通卡与备选出入口路线。',
        `保存并随时可亮出大字求助卡，方便进站、安检与换乘沟通。`,
    ];

    const steps: AgentKernelStep[] = [
        {
            step: 1,
            agentId: 'HardwarePerceptionSentinel',
            agentName: '感知与硬件哨兵 Agent',
            role: '多模态画像 + 实时硬件监听',
            purpose: '统一解析残障画像与外部辅具传感器遥测，必要时发起高优安全中断。',
            activationReason: criticalHw.length ? `检测到 ${criticalHw.length} 项高危硬件告警，已发出应急中断。` : `识别残障画像与 ${connectedHw.length} 台在线外设，决定下游按需唤醒。`,
            writesToBlackboard: ['blackboard.disability', 'blackboard.hardware'],
            handoffTo: needsPhysicalAidAudit ? 'PhysicalAidVerifier' : 'ComplianceVerdictPlanner（按需跳过重型辅具核验）',
            mcpTool: 'route_disability_profile',
            status: criticalHw.length ? 'intercepted' : hardwareAlerts.length ? 'flagged' : 'completed',
            durationMs: 4,
            summary: `识别到${disabilityNames.join(' + ')}，门宽基准 ${homeDoorCm} cm、在线外设 ${connectedHw.length} 台。`,
        },
        {
            step: 2,
            agentId: 'PhysicalAidVerifier',
            agentName: '物理空间与辅具取证 Agent',
            role: '证据核查 + 过门校验（按需唤醒）',
            purpose: '执行逐字引证、多源冲突比对与保守门宽裁决。',
            activationReason: needsPhysicalAidAudit ? '涉及重型辅具或门宽尺寸，独立执行空间与参数审查。' : '轻便随身出行场景，按需跳过重型辅具过门审查。',
            writesToBlackboard: ['blackboard.aidTruth'],
            handoffTo: 'ComplianceVerdictPlanner',
            mcpTool: needsPhysicalAidAudit ? 'audit_assistive_product' : 'conditional_skip',
            status: !needsPhysicalAidAudit ? 'skipped' : doorFit.status === 'blocked' || conflictsCount > 0 ? 'flagged' : 'completed',
            durationMs: 3,
            summary: doorFit.note,
        },
        {
            step: 3,
            agentId: 'ComplianceVerdictPlanner',
            agentName: '合规裁决与行程规划 Agent',
            role: vetoTriggered ? '双轮修订规划（Round 1 → Round 2）' : '规则分层裁决 + 预约卡规划',
            purpose: '整合承运规则与 A–E 五阶段清单，并在裁判否决后降级重规划。',
            activationReason: vetoTriggered ? '第 1 轮提案触发红线，已带安全约束完成第 2 轮保守修订。' : '生成分阶段出行准备与预约信息卡草案。',
            writesToBlackboard: ['blackboard.travelPlan', 'blackboard.reservationBrief'],
            handoffTo: 'AdversarialSafetyCritic',
            mcpTool: 'plan_accessible_travel',
            status: vetoTriggered ? 'flagged' : 'completed',
            durationMs: 5,
            summary: `已围绕 ${modeLabel}（${from} → ${to}）生成行动清单与重点旅客预约话术。`,
        },
        {
            step: 4,
            agentId: 'AdversarialSafetyCritic',
            agentName: '对抗式反幻觉裁判 Agent',
            role: '独立安全闸门 + 越界拦截',
            purpose: '行使独立否决权，拦截 300Wh 超限、未确认铭牌、门宽受阻与虚假承诺。',
            activationReason: '对规划输出与硬件状态执行强制安全红线审查。',
            writesToBlackboard: ['blackboard.safetyGate'],
            handoffTo: 'EmpathyEscortSynthesizer',
            mcpTool: 'verify_evidence_safety',
            status: vetoTriggered ? 'intercepted' : 'completed',
            durationMs: 4,
            summary: vetoTriggered ? `行使否决权拦截 ${blockedAlerts.length} 项高风险/越界项，已转入第 2 轮保守修订。` : '未发现安全红线违规或虚假承诺，放行交付。',
        },
        {
            step: 5,
            agentId: 'EmpathyEscortSynthesizer',
            agentName: '同理心护航与交付 Agent',
            role: '无障碍行动合成 + 大字求助卡',
            purpose: '将审查后的黑板结论转化为易读步骤、预约话术与现场大字求助卡。',
            activationReason: '汇总最终安全结论并同步至出行、试配、预约卡与大字求助卡。',
            writesToBlackboard: ['blackboard.delivery'],
            handoffTo: 'App UI Blackboard Sync',
            mcpTool: 'synthesize_accessible_delivery',
            status: 'completed',
            durationMs: 3,
            summary: '已生成分步行动建议、预约信息卡与高对比度现场大字求助卡。',
        },
    ];

    const executiveSummary = [
        `已围绕「${disabilityNames.join(' + ')}」在浏览器本地安全内核完成 5-Agent 黑板协同（${vetoTriggered ? '2 轮校验' : '1 轮通过'}${!needsPhysicalAidAudit ? '，已按需跳过重型辅具过门审查' : ''}）。`,
        criticalHw.length > 0 ? `硬件哨兵检测到 ${criticalHw.length} 项紧急告警，已优先切换应急降级指引。` : '',
        needsPhysicalAidAudit ? doorFit.note : '',
        vetoTriggered
            ? `安全裁判拦截 ${blockedAlerts.length} 项风险并完成第 2 轮保守修订，请完成实物与官方条款确认后再出发。`
            : '当前关键参数与规则已对齐，可点击下方按钮直接进入出行清单、3D 试配或预约/求助卡。',
    ].filter(Boolean).join(' ');

    const durationMs = Math.max(18, Date.now() - startedAt);
    const activeAgentsCount = steps.filter(s => s.status !== 'skipped').length;

    return {
        runId: `pages-run-${Date.now().toString(36)}`,
        scenarioId: preset?.id || 'custom',
        triggerSource: request.triggerSource || 'pages-local',
        prompt: promptText,
        engine: 'pages-browser-deterministic-kernel',
        createdAt: new Date().toISOString(),
        durationMs,
        metrics: {
            agentsExecuted: steps.length,
            activeAgentsCount,
            skippedAgentsCount: steps.length - activeAgentsCount,
            revisionRounds: vetoTriggered ? 2 : 1,
            mcpToolsCalled: activeAgentsCount + (vetoTriggered ? 2 : 0),
            kbHits: ['rail', 'plane', 'metro', 'bus'].includes(mode) ? 1 : 0,
            conflictsDetected: conflictsCount,
            hardwareAlertsCount: hardwareAlerts.length,
            verifierIntercepted: blockedAlerts.length,
            completenessRatio: '4/5',
        },
        executiveSummary,
        blackboard: {
            schema: 'smart-travel-blackboard.v2',
            disability: { names: disabilityNames, multiple: selections.length > 1, overallGrade: '已适配', adaptations: [] },
            hardware: {
                connectedCount: connectedHw.length,
                alertsCount: hardwareAlerts.length,
                criticalCount: criticalHw.length,
                interrupted: criticalHw.length > 0,
                simulatedOnly: connectedHw.length > 0 && connectedHw.every(d => d.simulated),
            },
            aidTruth: { evaluated: needsPhysicalAidAudit, factsCount: needsPhysicalAidAudit ? 3 : 0, conflictsCount, doorFit },
            reservationBrief,
            safetyGate: {
                verdict: vetoTriggered ? 'blocked_and_revised' : 'pass',
                blockedCount: blockedAlerts.length,
                warningCount: doorFit.status === 'tight' ? 1 : 0,
                round2Verify: vetoTriggered ? { verdict: 'downgraded_to_manual_verification', blockedCount: 0, warningCount: 0 } : null,
            },
        },
        revisionLoop: {
            triggered: vetoTriggered,
            rounds: vetoTriggered ? 2 : 1,
            round1Proposal: `第 1 轮已生成 ${modeLabel}（${from} → ${to}）行动草案与预约话术。`,
            criticDecision: vetoTriggered ? 'veto_and_revise' : 'approved_round_1',
            vetoDirectives: blockedAlerts.map(b => `[${b.rule}] ${b.action}`),
            round2Revision: vetoTriggered
                ? `安全裁判否决后已完成第 2 轮降级重规划，新增 ${revisedActions.length} 条前置保护步骤。`
                : '第 1 轮提案全部通过安全边界审查。',
            revisedActions,
        },
        steps,
        actionableArtifacts: {
            seatWidthCm,
            doorFit,
            sellerQuestions: [],
            signboardText,
            stepByStep,
            reservationBrief,
            hardwareAlerts,
            blockedAlerts,
            appSyncPayload: {
                homeDoorCm,
                seatWidthCm,
                mode,
                carrier,
                from,
                to,
                date,
                batteryWh,
                wheelchairWidthCm,
                signboardText,
                reservationBrief,
                emergencyRecommended: criticalHw.length > 0,
                triggerSource: request.triggerSource || 'pages-local',
            },
        },
        persistence: {
            redisBackend: 'static-pages-local',
            rdsBackend: 'static-pages-local',
        },
    };
}
