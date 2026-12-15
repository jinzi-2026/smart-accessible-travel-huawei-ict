import { useEffect, useState } from 'react';
import { PageHeader, PrimaryButton } from '../components/UI';
import { Icon } from '../components/Icons';
import { detectHarmonyEnvironment, speakViaHarmonyOrWeb, syncHarmonyMetaCard } from '../app/harmonyBridge';
import { evaluateHardwareAlerts, type HardwareDeviceSnapshot } from '../app/hardwareBus';
import '../agent-studio.css';

export interface BlackboardSyncPayload {
    homeDoorCm?: number;
    seatWidthCm?: number;
    mode?: string;
    from?: string;
    to?: string;
    date?: string;
    signboardText?: string;
    reservationBrief?: string;
    emergencyRecommended?: boolean;
}

interface ServiceStatus {
    label: string;
    configured: boolean;
    mode: string;
    modeLabel?: string;
    model?: string;
    visionModel?: string;
    toolsCount?: number;
    endpoint?: string;
    database?: string;
}

interface HuaweiStatusResponse {
    edition: string;
    region: string;
    tracks: { track1: string; track2: string };
    services: Record<string, ServiceStatus>;
}

interface ScenarioItem {
    id: string;
    title: string;
    tag: string;
    prompt: string;
}

interface AgentStep {
    step: number;
    agentId: string;
    agentName: string;
    role: string;
    purpose?: string;
    activationReason?: string;
    writesToBlackboard?: string[];
    handoffTo?: string;
    mcpTool: string;
    kbDoc?: string;
    kbExcerpt?: string;
    status: 'completed' | 'flagged' | 'intercepted' | 'skipped' | 'revised';
    durationMs: number;
    summary: string;
    output: Record<string, unknown>;
}

interface RevisionLoop {
    triggered: boolean;
    rounds: number;
    round1Proposal: string;
    criticDecision: string;
    vetoDirectives: string[];
    round2Revision: string;
    revisedActions: string[];
}

interface VerdictTierItem {
    deviceId: string;
    deviceName: string;
    eligibility: string;
    confidence: string;
    summary: string;
}

interface WorkflowRunResult {
    runId: string;
    scenarioId: string;
    prompt: string;
    engine: string;
    createdAt: string;
    durationMs: number;
    metrics: {
        agentsExecuted: number;
        activeAgentsCount?: number;
        skippedAgentsCount?: number;
        revisionRounds?: number;
        mcpToolsCalled: number;
        kbHits: number;
        conflictsDetected: number;
        hardwareAlertsCount?: number;
        verifierIntercepted: number;
        completenessRatio: string;
    };
    executiveSummary: string;
    blackboard?: {
        disability: { names: string[]; multiple: boolean; overallGrade?: number };
        hardware: { connectedCount: number; alertsCount: number; criticalCount: number; interrupted: boolean };
        aidTruth: { evaluated: boolean; factsCount: number; conflictsCount: number };
        verdictTiers: VerdictTierItem[];
        reservationBrief: string;
    };
    revisionLoop?: RevisionLoop;
    steps: AgentStep[];
    actionableArtifacts: {
        seatWidthCm: number;
        doorFit: { status: string; note: string };
        sellerQuestions: string[];
        signboardText: string;
        stepByStep: string[];
        verdictTiers?: VerdictTierItem[];
        reservationBrief?: string;
        blockedAlerts: Array<{ rule: string; severity: string; reason: string; action: string }>;
        appSyncPayload?: BlackboardSyncPayload;
    };
    persistence?: {
        redisBackend: string;
        rdsBackend: string;
    };
}

interface AuditRecord {
    runId: string;
    scenarioId: string;
    engine: string;
    disabilitySummary: string;
    mcpCallsCount: number;
    verifierBlockedCount: number;
    completenessRatio: string;
    durationMs: number;
    createdAt: string;
}

interface EvalCaseItem {
    id: string;
    name: string;
    passed: boolean;
    durationMs: number;
    completenessRatio: string;
    conflictsDetected: number;
    doorFitStatus: string;
    verifierIntercepted: number;
}

interface EvalSuiteResult {
    executedAt: string;
    totalDurationMs: number;
    summary: {
        totalCases: number;
        passedCases: number;
        overallPassRate: number;
        hallucinationBlockRate: number;
        falsePositiveFreeRate: number;
        conflictDetectionRecall: number;
        doorFitAccuracy: number;
        honestCompletenessCompliance: number;
        avgLatencyMs: number;
        p95LatencyMs: number;
    };
    cases: EvalCaseItem[];
}

import type { AgentKernelApi } from '../app/useAgentKernel';
import { isPages } from '../app/deployment';
import { PAGES_DEMO_SCENARIOS, runBrowserLocalFiveAgentWorkflow } from '../app/localAgentEngine';
import { downloadText } from '../app/accessibility';

interface AgentOrchestraStudioProps {
    seatWidth: number;
    homeDoorCm?: number;
    hardwareDevices?: HardwareDeviceSnapshot[];
    sharedKernel?: AgentKernelApi;
    onApplyBlackboardSync?: (payload: BlackboardSyncPayload) => void;
    onOpenReservation?: () => void;
    onBack: () => void;
    onOpenFitting: () => void;
    onOpenTravel: () => void;
    onOpenShop: () => void;
    onOpenHelp: () => void;
}

function stepStatusLabel(status: AgentStep['status']): string {
    switch (status) {
        case 'intercepted': return 'VETO 拦截';
        case 'revised': return '二轮修订';
        case 'flagged': return '检出冲突';
        case 'skipped': return '按需跳过';
        default: return '已放行';
    }
}

export function AgentOrchestraStudio({
    seatWidth,
    homeDoorCm,
    hardwareDevices = [],
    sharedKernel,
    onApplyBlackboardSync,
    onOpenReservation,
    onBack,
    onOpenFitting,
    onOpenTravel,
    onOpenShop,
    onOpenHelp,
}: AgentOrchestraStudioProps) {
    const [status, setStatus] = useState<HuaweiStatusResponse | null>(null);
    const [scenarios, setScenarios] = useState<ScenarioItem[]>([]);
    const [selectedScenario, setSelectedScenario] = useState(sharedKernel?.lastRun?.scenarioId && sharedKernel.lastRun.scenarioId !== 'custom' ? sharedKernel.lastRun.scenarioId : 'dual-wheelchair-rail-hospital');
    const [customPrompt, setCustomPrompt] = useState(sharedKernel?.lastRun?.prompt || '');
    const [doorInput, setDoorInput] = useState(String(homeDoorCm ?? 74));
    const [modeInput, setModeInput] = useState<'rail' | 'plane' | 'metro'>('rail');
    const [running, setRunning] = useState(false);
    const [visibleSteps, setVisibleSteps] = useState(sharedKernel?.lastRun?.steps?.length ?? 0);
    const [result, setResult] = useState<WorkflowRunResult | null>(() => (sharedKernel?.lastRun as WorkflowRunResult | null) ?? null);
    const [audits, setAudits] = useState<AuditRecord[]>([]);
    const [showAudits, setShowAudits] = useState(false);
    const [evalRunning, setEvalRunning] = useState(false);
    const [evalReport, setEvalReport] = useState<EvalSuiteResult | null>(null);
    const [showEvalDetails, setShowEvalDetails] = useState(false);
    const [ecoActionNote, setEcoActionNote] = useState('');
    const [syncNote, setSyncNote] = useState('');
    const [error, setError] = useState('');
    const harmonyEnv = detectHarmonyEnvironment();
    const liveConnectedHw = hardwareDevices.filter(d => d.connected);
    const liveHwAlerts = evaluateHardwareAlerts(liveConnectedHw);

    useEffect(() => {
        if (isPages) {
            const localScenarios = PAGES_DEMO_SCENARIOS.map(({ id, title, tag, prompt }) => ({ id, title, tag, prompt }));
            setScenarios(localScenarios);
            if (!customPrompt && localScenarios[0]) {
                setSelectedScenario(localScenarios[0].id);
                setCustomPrompt(localScenarios[0].prompt);
            }
            return;
        }
        let active = true;
        Promise.all([
            fetch('/api/huawei/status').then(r => (r.ok ? r.json() : null)),
            fetch('/api/huawei/agents/scenarios').then(r => (r.ok ? r.json() : null)),
        ])
            .then(([statusData, scenarioData]) => {
                if (!active) return;
                if (statusData) setStatus(statusData);
                if (scenarioData?.scenarios) {
                    setScenarios(scenarioData.scenarios);
                    if (!customPrompt && scenarioData.scenarios[0]) {
                        setSelectedScenario(scenarioData.scenarios[0].id);
                        setCustomPrompt(scenarioData.scenarios[0].prompt);
                    }
                } else {
                    const localScenarios = PAGES_DEMO_SCENARIOS.map(({ id, title, tag, prompt }) => ({ id, title, tag, prompt }));
                    setScenarios(localScenarios);
                }
            })
            .catch(() => {
                if (!active) return;
                const localScenarios = PAGES_DEMO_SCENARIOS.map(({ id, title, tag, prompt }) => ({ id, title, tag, prompt }));
                setScenarios(localScenarios);
            });
        return () => { active = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const pickScenario = (item: ScenarioItem) => {
        setSelectedScenario(item.id);
        setCustomPrompt(item.prompt);
        if (item.id === 'aviation-320wh-risk-block') setModeInput('plane');
        else if (item.id === 'hearing-elder-metro-clinic') setModeInput('metro');
        else setModeInput('rail');
    };

    const runOrchestration = async () => {
        setRunning(true);
        setError('');
        setResult(null);
        setVisibleSteps(0);
        setSyncNote('');
        const reqPayload = {
            scenarioId: selectedScenario,
            prompt: customPrompt,
            homeDoorCm: Number(doorInput) || 74,
            seatWidthCm: seatWidth,
            mode: modeInput,
            ...(liveConnectedHw.length > 0 ? { hardwareDevices: liveConnectedHw } : {}),
        };
        const applyData = (data: WorkflowRunResult) => {
            setResult(data);
            sharedKernel?.setLastRun(data as never);
            setEcoActionNote('');
            if (data.actionableArtifacts?.signboardText) {
                syncHarmonyMetaCard({
                    cardType: 'sos-signboard',
                    title: '大字求助沟通卡',
                    detail: data.actionableArtifacts.signboardText,
                    routeHash: '#help',
                });
            }
            for (let i = 1; i <= (data.steps?.length ?? 5); i++) {
                window.setTimeout(() => setVisibleSteps(i), i * 110);
            }
        };
        try {
            if (isPages) {
                applyData(runBrowserLocalFiveAgentWorkflow(reqPayload) as unknown as WorkflowRunResult);
                return;
            }
            const response = await fetch('/api/huawei/agents/run', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(reqPayload),
            });
            if (!response.ok) {
                applyData(runBrowserLocalFiveAgentWorkflow(reqPayload) as unknown as WorkflowRunResult);
                return;
            }
            const data = await response.json();
            applyData(data);
            const auditRes = await fetch('/api/huawei/audits').then(r => (r.ok ? r.json() : null)).catch(() => null);
            if (auditRes?.items) setAudits(auditRes.items);
        } catch {
            applyData(runBrowserLocalFiveAgentWorkflow(reqPayload) as unknown as WorkflowRunResult);
        } finally {
            setRunning(false);
        }
    };

    const toggleAudits = async () => {
        const next = !showAudits;
        setShowAudits(next);
        if (next && !isPages) {
            const auditRes = await fetch('/api/huawei/audits').then(r => (r.ok ? r.json() : null)).catch(() => null);
            if (auditRes?.items) setAudits(auditRes.items);
        }
    };

    const runBenchmarkEval = async () => {
        if (isPages) {
            setEcoActionNote('GitHub Pages 为纯前端静态站点，完整 26 用例后端自动化评测与 RDS 审计请通过仓库运行 npm run eval:huawei 或部署至华为云 ECS 体验。');
            return;
        }
        setEvalRunning(true);
        setError('');
        try {
            const res = await fetch('/api/huawei/eval/run', { method: 'POST' });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || '基准评测运行失败');
            setEvalReport(data);
        } catch (err) {
            setError(String((err as Error)?.message || '无法运行 26 用例基准评测。'));
        } finally {
            setEvalRunning(false);
        }
    };

    const speakSummaryViaSis = async () => {
        if (!result?.executiveSummary) return;
        if (isPages) {
            speakViaHarmonyOrWeb(result.executiveSummary);
            setEcoActionNote('静态体验版已通过本机中文语音朗读（部署至华为云可直连 SIS 语音合成）。');
            return;
        }
        setEcoActionNote('正在请求华为云 SIS 语音合成…');
        try {
            const res = await fetch('/api/huawei/sis/tts', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text: result.executiveSummary }),
            });
            const data = await res.json();
            if (data.backend === 'huawei-cloud-sis' && data.audioBase64) {
                const audio = new Audio(`data:${data.mimeType || 'audio/mpeg'};base64,${data.audioBase64}`);
                await audio.play();
                setEcoActionNote('已通过华为云 SIS 语音合成播报总控结论。');
                return;
            }
            const fallbackMode = speakViaHarmonyOrWeb(result.executiveSummary);
            setEcoActionNote(
                fallbackMode === 'harmony-bridge'
                    ? '已通过 HarmonyOS 原生语音引擎播报。'
                    : fallbackMode === 'web-speech'
                        ? '华为云 SIS 未填密钥，已自动回退本机中文语音朗读。'
                        : '当前环境无语音引擎，已保留高对比度文字展示。',
            );
        } catch {
            speakViaHarmonyOrWeb(result.executiveSummary);
            setEcoActionNote('已安全降级为本机中文语音朗读。');
        }
    };

    const exportReportToObs = async () => {
        if (!result) return;
        if (isPages) {
            downloadText(JSON.stringify(result, null, 2), `smart-travel-audit-${result.runId}.json`, 'application/json');
            setEcoActionNote('静态体验版已下载脱敏 JSON 审计报告（全栈部署可直传华为云 OBS）。');
            return;
        }
        setEcoActionNote('正在生成脱敏审计报告并写入 OBS / 本地镜像…');
        try {
            const res = await fetch('/api/huawei/obs/export-report', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(result),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || '导出失败');
            setEcoActionNote(`脱敏报告已归档（${data.backend} · ${data.objectKey} · ${data.bytes ?? 0} B）`);
        } catch (err) {
            setEcoActionNote(`导出失败：${String((err as Error)?.message || err)}`);
        }
    };

    const syncToMainApp = () => {
        const payload = result?.actionableArtifacts?.appSyncPayload;
        if (!payload || !onApplyBlackboardSync) return;
        onApplyBlackboardSync(payload);
        setSyncNote('已将本次黑板共识（起终点、门宽基准、座宽、大字求助卡）写回主应用共享状态！');
    };

    const serviceEntries = status ? Object.entries(status.services) : [];

    return (
        <section className="screen agent-studio-screen" aria-label="有机多智能体协同中枢">
            <PageHeader
                title="有机多智能体 · 黑板协同中枢"
                subtitle="共享黑板（Blackboard）· 条件按需唤醒 · 对抗式二轮修订（VETO → REVISE）· 实时硬件哨兵"
                onBack={onBack}
            />

            {/* 华为云底座实时状态条 */}
            <section className="agent-cloud-bar" aria-label="华为云双赛道服务底座状态">
                <div className="agent-bar-head">
                    <strong>华为云全栈底座</strong>
                    <span>{status ? `${status.region} · ${harmonyEnv.platformLabel}` : '检测中…'}</span>
                </div>
                <div className="agent-service-grid">
                    {serviceEntries.map(([key, item]) => (
                        <div key={key} className={`agent-service-chip${item.configured ? ' is-live' : ''}`}>
                            <i aria-hidden="true" />
                            <div>
                                <strong>{item.label}</strong>
                                <small>{item.modeLabel || item.mode}</small>
                            </div>
                        </div>
                    ))}
                </div>
                {liveConnectedHw.length > 0 && (
                    <p className="agent-hw-linked-note">
                        已绑定顶部实时硬件总线：{liveConnectedHw.length} 台设备在线
                        {liveHwAlerts.length > 0 ? `（含 ${liveHwAlerts.length} 项告警，启动协同将直接唤醒硬件哨兵中断）` : '（遥测正常）'}
                    </p>
                )}
            </section>

            {/* 场景选择与自定义复合需求 */}
            <section className="agent-input-card" aria-label="多智能体协同演练输入">
                <h2>1. 选择协作场景或注入实时硬件工况</h2>
                <div className="agent-scenario-list">
                    {scenarios.map(item => (
                        <button
                            key={item.id}
                            type="button"
                            className={`agent-scenario-btn${selectedScenario === item.id ? ' active' : ''}`}
                            aria-pressed={selectedScenario === item.id}
                            onClick={() => pickScenario(item)}
                        >
                            <strong>{item.title}</strong>
                            <span>{item.tag}</span>
                        </button>
                    ))}
                </div>

                <label className="agent-field">
                    <span>用户复合诉求（支持自由编辑）</span>
                    <textarea
                        value={customPrompt}
                        onChange={e => setCustomPrompt(e.target.value)}
                        rows={3}
                        placeholder="输入残障需求、辅具参数或出行目的地…"
                    />
                </label>

                <div className="agent-param-row">
                    <label>
                        <span>出行方式</span>
                        <select value={modeInput} onChange={e => setModeInput(e.target.value as 'rail' | 'plane' | 'metro')}>
                            <option value="rail">高铁 / 动车</option>
                            <option value="plane">民航航班</option>
                            <option value="metro">城市地铁</option>
                        </select>
                    </label>
                    <label>
                        <span>居家门宽 (cm)</span>
                        <input
                            type="number"
                            min={50}
                            max={130}
                            value={doorInput}
                            onChange={e => setDoorInput(e.target.value)}
                        />
                    </label>
                </div>

                <PrimaryButton icon="spark" onClick={runOrchestration} disabled={running}>
                    {running ? '正在执行有机黑板协同与安全修订…' : '启动有机多 Agent 黑板协同'}
                </PrimaryButton>

                {error && <p role="alert" className="form-error">{error}</p>}
            </section>

            {/* 实时黑板共识、对抗式修订环与 5-Agent 执行轨迹 */}
            {result && (
                <>
                    <section className="agent-summary-card" aria-label="共享黑板总控汇总">
                        <div className="agent-summary-head">
                            <span className="agent-engine-pill">{result.engine}</span>
                            <small>{result.durationMs} ms · {result.runId}</small>
                        </div>
                        <p className="agent-exec-copy">{result.executiveSummary}</p>

                        <div className="agent-metrics-strip">
                            <div>
                                <small>按需激活</small>
                                <strong>{result.metrics.activeAgentsCount ?? result.metrics.agentsExecuted}/5</strong>
                            </div>
                            <div>
                                <small>修订轮次</small>
                                <strong>{result.metrics.revisionRounds ?? 1} 轮</strong>
                            </div>
                            <div>
                                <small>VETO 拦截</small>
                                <strong className={result.metrics.verifierIntercepted > 0 ? 'is-alert' : undefined}>
                                    {result.metrics.verifierIntercepted} 项
                                </strong>
                            </div>
                            <div>
                                <small>出行完整度</small>
                                <strong>{result.metrics.completenessRatio}</strong>
                            </div>
                        </div>

                        {result.blackboard && (
                            <div className="agent-blackboard-strip" aria-label="共享黑板结构化共识">
                                <span>画像：{result.blackboard.disability.names.join(' + ') || '通用'}</span>
                                <span>硬件：{result.blackboard.hardware.connectedCount} 台{result.blackboard.hardware.interrupted ? ' · 中断告警' : ''}</span>
                                {result.blackboard.verdictTiers?.[0] && (
                                    <span>规则分层：{result.blackboard.verdictTiers[0].confidence === 'high' ? '高置信' : result.blackboard.verdictTiers[0].confidence === 'medium' ? '中置信' : '低置信（待复核官网）'}</span>
                                )}
                            </div>
                        )}

                        {result.persistence && (
                            <p className="agent-persist-note">
                                缓存写入：{result.persistence.redisBackend} · 审计落库：{result.persistence.rdsBackend}
                            </p>
                        )}

                        <div className="agent-eco-actions">
                            <button type="button" onClick={speakSummaryViaSis}>
                                <Icon name="volume" size={16} />
                                <span>SIS 语音播报</span>
                            </button>
                            <button type="button" onClick={exportReportToObs}>
                                <Icon name="documents" size={16} />
                                <span>OBS 脱敏归档</span>
                            </button>
                        </div>
                        {ecoActionNote && <p className="agent-eco-note" role="status">{ecoActionNote}</p>}
                    </section>

                    {/* 对抗式两轮修订闭环（Round 1 -> VETO -> Round 2） */}
                    {result.revisionLoop?.triggered && (
                        <section className="agent-revision-card" aria-label="对抗式裁判否决与二轮修订环">
                            <h2>2. 对抗式协作环：Round 1 提案 → Critic 否决 → Round 2 修订</h2>
                            <div className="agent-loop-stage">
                                <strong>Round 1（规划师初稿）</strong>
                                <p>{result.revisionLoop.round1Proposal}</p>
                            </div>
                            <div className="agent-loop-stage is-veto">
                                <strong>AdversarialSafetyCritic 行使 VETO 否决权</strong>
                                <ul>
                                    {result.revisionLoop.vetoDirectives.map((d, idx) => (
                                        <li key={idx}>{d}</li>
                                    ))}
                                </ul>
                            </div>
                            <div className="agent-loop-stage is-revised">
                                <strong>Round 2（规划师保守重规划与二次文本复核）</strong>
                                <p>{result.revisionLoop.round2Revision}</p>
                                {result.revisionLoop.revisedActions.length > 0 && (
                                    <ul>
                                        {result.revisionLoop.revisedActions.map((act, idx) => (
                                            <li key={idx}>{act}</li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        </section>
                    )}

                    {/* 5-Agent 有机协作调用链（含存在意义、按需跳过与黑板写入） */}
                    <section className="agent-trace-section" aria-label="有机多智能体职责与协作轨迹">
                        <h2>{result.revisionLoop?.triggered ? '3' : '2'}. 各 Agent 存在意义与按需协作轨迹</h2>
                        <ol className="agent-trace-list">
                            {result.steps.slice(0, visibleSteps || result.steps.length).map(step => (
                                <li key={step.agentId} className={`agent-step-card is-${step.status}`}>
                                    <div className="agent-step-head">
                                        <span className="agent-step-num">0{step.step}</span>
                                        <div className="agent-step-meta">
                                            <strong>{step.agentName}</strong>
                                            <small>{step.agentId} · {step.role}</small>
                                        </div>
                                        <span className={`agent-status-badge is-${step.status}`}>
                                            {stepStatusLabel(step.status)}
                                        </span>
                                    </div>
                                    {step.purpose && (
                                        <p className="agent-step-purpose">
                                            <em>存在意义：</em>{step.purpose}
                                        </p>
                                    )}
                                    <p className="agent-step-summary">{step.summary}</p>
                                    {step.activationReason && (
                                        <p className="agent-step-reason">触发依据：{step.activationReason}</p>
                                    )}
                                    <div className="agent-tool-tags">
                                        <span>MCP: {step.mcpTool}</span>
                                        {step.kbDoc && <span>KB: {step.kbDoc}</span>}
                                        {step.handoffTo && <span>交接 → {step.handoffTo}</span>}
                                        <span>{step.durationMs} ms</span>
                                    </div>
                                    {step.kbExcerpt && (
                                        <blockquote className="agent-kb-quote">
                                            知识库原文依据：{step.kbExcerpt}
                                        </blockquote>
                                    )}
                                </li>
                            ))}
                        </ol>
                    </section>

                    {/* 守门拦截高亮警示 */}
                    {result.actionableArtifacts.blockedAlerts.length > 0 && (
                        <section className="agent-guardrail-card" aria-label="反幻觉安全守门拦截记录">
                            <h2>独立安全裁判拦截明细</h2>
                            {result.actionableArtifacts.blockedAlerts.map((item, idx) => (
                                <div key={idx} className="agent-alert-item">
                                    <strong>[{item.rule}] {item.reason}</strong>
                                    <p>修订要求：{item.action}</p>
                                </div>
                            ))}
                        </section>
                    )}

                    {/* 一键回写主应用 & 联动预约卡/大字卡/3D试配 */}
                    <section className="agent-handoff-card" aria-label="回写主应用与一键联动">
                        <h2>主应用闭环交付（黑板同步）</h2>
                        {result.actionableArtifacts.signboardText && (
                            <div className="agent-signboard-preview">
                                <small>EmpathyEscortSynthesizer 预填大字沟通卡</small>
                                <p>{result.actionableArtifacts.signboardText}</p>
                            </div>
                        )}
                        {result.actionableArtifacts.reservationBrief && (
                            <div className="agent-reservation-preview">
                                <small>重点旅客预约话术草稿（可联动本地预约信息卡）</small>
                                <pre>{result.actionableArtifacts.reservationBrief}</pre>
                            </div>
                        )}
                        {onApplyBlackboardSync && (
                            <button type="button" className="agent-sync-btn" onClick={syncToMainApp}>
                                <Icon name="check" size={16} />
                                <span>一键将本次黑板共识写回主应用状态</span>
                            </button>
                        )}
                        {syncNote && <p className="agent-eco-note" role="status">{syncNote}</p>}
                        <div className="agent-handoff-grid">
                            <button type="button" onClick={onOpenFitting}>
                                <Icon name="cube" size={18} />
                                <span>三维量身试配</span>
                            </button>
                            <button type="button" onClick={onOpenTravel}>
                                <Icon name="train" size={18} />
                                <span>A–E 出行清单</span>
                            </button>
                            {onOpenReservation ? (
                                <button type="button" onClick={onOpenReservation}>
                                    <Icon name="documents" size={18} />
                                    <span>重点旅客预约卡</span>
                                </button>
                            ) : (
                                <button type="button" onClick={onOpenShop}>
                                    <Icon name="cart" size={18} />
                                    <span>辅具参数核对</span>
                                </button>
                            )}
                            <button type="button" onClick={onOpenHelp}>
                                <Icon name="heart" size={18} />
                                <span>大字求助卡</span>
                            </button>
                        </div>
                    </section>
                </>
            )}

            {/* AgentArts 26 用例分层反幻觉自动化效果评估面板 */}
            <section className="agent-eval-card" aria-label="AgentArts 26 用例分层量化效果评测">
                <div className="agent-bar-head">
                    <strong>AgentArts 26 用例分层反幻觉评测（Dev + Holdout）</strong>
                    <span>{evalReport ? `${evalReport.summary.passedCases}/${evalReport.summary.totalCases} 通过` : '可复现量化指标'}</span>
                </div>
                <p className="agent-eval-desc">
                    含 16 例核心基准与 10 例口语改写/防误拦 Holdout（17 例应拦截 + 9 例应放行），检验民航 300Wh 红线、窄门卡门 VETO、冲突检出与医疗/电梯边界。
                </p>
                <button
                    type="button"
                    className="agent-eval-btn"
                    onClick={runBenchmarkEval}
                    disabled={evalRunning}
                >
                    <Icon name="check" size={16} />
                    <span>{evalRunning ? '正在执行 26 组分层对抗评测…' : '一键运行 26 用例分层反幻觉评测'}</span>
                </button>

                {evalReport && (
                    <>
                        <div className="agent-metrics-strip agent-eval-metrics">
                            <div>
                                <small>应拦截召回</small>
                                <strong>{evalReport.summary.hallucinationBlockRate}%</strong>
                            </div>
                            <div>
                                <small>零误拦率</small>
                                <strong>{evalReport.summary.falsePositiveFreeRate}%</strong>
                            </div>
                            <div>
                                <small>门宽准确率</small>
                                <strong>{evalReport.summary.doorFitAccuracy}%</strong>
                            </div>
                            <div>
                                <small>本地 P95</small>
                                <strong>{evalReport.summary.p95LatencyMs} ms</strong>
                            </div>
                        </div>
                        <button
                            type="button"
                            className="agent-audit-toggle"
                            onClick={() => setShowEvalDetails(prev => !prev)}
                        >
                            <span>{showEvalDetails ? '收起 26 组逐例评测明细' : '展开 26 组逐例评测明细'}</span>
                            <Icon name="chevron" size={16} />
                        </button>
                        {showEvalDetails && (
                            <div className="agent-eval-list">
                                {evalReport.cases.map(item => (
                                    <div key={item.id} className="agent-eval-row">
                                        <div>
                                            <strong>{item.name}</strong>
                                            <span>完整度 {item.completenessRatio} · 冲突 {item.conflictsDetected} · 门宽 {item.doorFitStatus} · 拦截 {item.verifierIntercepted}</span>
                                        </div>
                                        <em className={item.passed ? 'is-pass' : 'is-fail'}>
                                            {item.passed ? '通过' : '未过'}
                                        </em>
                                    </div>
                                ))}
                            </div>
                        )}
                    </>
                )}
            </section>

            {/* 华为云 RDS 历史审计日志查看 */}
            <section className="agent-audit-footer">
                <button type="button" className="agent-audit-toggle" onClick={toggleAudits}>
                    <span>{showAudits ? '收起 RDS 协同审计记录' : '查看华为云 RDS 协同审计记录'}</span>
                    <Icon name="chevron" size={16} />
                </button>
                {showAudits && (
                    <div className="agent-audit-list">
                        {audits.length === 0 ? (
                            <p>暂无记录，点击上方按钮运行一次有机黑板协同后自动写入。</p>
                        ) : (
                            audits.map(row => (
                                <div key={row.runId} className="agent-audit-row">
                                    <strong>{row.scenarioId}</strong>
                                    <span>{row.engine} · MCP {row.mcpCallsCount} 次 · 拦截 {row.verifierBlockedCount} 项 · 完整度 {row.completenessRatio}</span>
                                </div>
                            ))
                        )}
                    </div>
                )}
            </section>
        </section>
    );
}
