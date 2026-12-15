import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './Icons';
import type {
    AgentDeviceSpecsInput,
    AgentKernelApi,
    AgentKernelRun,
    BlackboardSyncPayload,
} from '../app/useAgentKernel';
import type { DisabilitySelection } from '../app/disabilityProfile';
import type { HardwareDeviceSnapshot } from '../app/hardwareBus';
import '../agent-embedded.css';

const HOME_QUICK_CHIPS = [
    {
        id: 'aviation-320wh',
        label: '320Wh 轮椅乘国航',
        prompt: '我坐电动轮椅准备乘国航从南京禄口飞成都双流，商家说电池 320Wh 拆下来就能直接带上飞机，请帮我检查风险并生成方案。',
        scenarioId: 'aviation-320wh-risk-block',
    },
    {
        id: 'door-74-rail',
        label: '74cm 门宽 + 高铁就医',
        prompt: '我是肢体二级加视力障碍，家里卫生间门宽74cm，想买折叠电动轮椅并坐高铁从南京南去北京南再去协和医院，请帮我全面检查。',
        scenarioId: 'dual-wheelchair-rail-hospital',
    },
    {
        id: 'hearing-metro',
        label: '听障长辈地铁复诊',
        prompt: '我听力三级怕听不清广播，明天坐地铁从鸡鸣寺站去鼓楼站复诊，请安排清晰步骤和大字沟通卡。',
        scenarioId: 'hearing-elder-metro-clinic',
    },
] as const;

function verdictTone(run: AgentKernelRun): 'critical' | 'warn' | 'safe' {
    if ((run.blackboard?.hardware?.criticalCount ?? 0) > 0 || run.metrics.verifierIntercepted > 0) {
        return 'critical';
    }
    if (run.actionableArtifacts.doorFit?.status === 'blocked' || run.actionableArtifacts.doorFit?.status === 'tight' || run.metrics.conflictsDetected > 0) {
        return 'warn';
    }
    return 'safe';
}

function verdictLabel(run: AgentKernelRun): string {
    const hwCrit = run.blackboard?.hardware?.criticalCount ?? 0;
    const blocked = run.metrics.verifierIntercepted;
    if (hwCrit > 0) return `硬件中断预警（${hwCrit} 项高危）· 已切换应急方案`;
    if (blocked > 0) return `安全裁判拦截 ${blocked} 项红线 · 已完成第 ${run.metrics.revisionRounds} 轮修订`;
    if (run.actionableArtifacts.doorFit?.status === 'blocked') return '空间门宽受阻 · 请先确认尺寸';
    if (run.actionableArtifacts.doorFit?.status === 'tight') return '门宽余量偏紧 · 建议现场复测';
    return `${run.metrics.activeAgentsCount} 个协同体校验通过`;
}

function engineShortLabel(engine?: string, maasConfigured?: boolean): string {
    if (engine === 'huawei-modelarts-maas') return '华为云 ModelArts MaaS';
    if (engine === 'huawei-agentarts-cloud') return '华为云 AgentArts';
    return maasConfigured ? '华为云底座（安全内核降级就绪）' : '华为 5-Agent 确定性安全内核';
}

/* ============================================================================
 * 1. HOME EMBEDDED DISPATCHER (Native Home Top Core)
 * ============================================================================ */
export function HomeAgentDispatch({
    kernel,
    selections,
    homeDoorCm,
    seatWidthCm,
    hardwareDevices,
    onApplyAndGo,
    onOpenStudio,
    onOpenReservation,
    onOpenHelp,
}: {
    kernel: AgentKernelApi;
    selections: DisabilitySelection[];
    homeDoorCm?: number;
    seatWidthCm: number;
    hardwareDevices: HardwareDeviceSnapshot[];
    onApplyAndGo: (payload: BlackboardSyncPayload, destination?: 'travel' | 'fitting') => void;
    onOpenStudio: () => void;
    onOpenReservation: () => void;
    onOpenHelp: () => void;
}) {
    const [prompt, setPrompt] = useState('');
    const connectedHw = hardwareDevices.filter(d => d.connected);

    const submitText = async (text: string, scenarioId?: string) => {
        const trimmed = text.trim();
        if (!trimmed && !scenarioId) return;
        const result = await kernel.run({
            scenarioId,
            triggerSource: 'home',
            prompt: trimmed || undefined,
            selections: selections.length ? selections : undefined,
            homeDoorCm: homeDoorCm && homeDoorCm > 0 ? homeDoorCm : undefined,
            seatWidthCm,
            hardwareDevices: connectedHw,
        });
        if (result?.actionableArtifacts?.appSyncPayload) {
            onApplyAndGo(result.actionableArtifacts.appSyncPayload);
        }
    };

    const activeRun = kernel.lastRun;
    const tone = activeRun ? verdictTone(activeRun) : 'safe';

    return (
        <section className="ae-home-card" aria-label="华为多智能体一句话联动调度">
            <div className="ae-head-row">
                <div className="ae-title-group">
                    <span className={`ae-dot ${kernel.status ? 'is-online' : ''}`} aria-hidden="true" />
                    <strong>无障碍协同助手</strong>
                    <span className="ae-meta-pill">
                        {engineShortLabel(activeRun?.engine, kernel.status?.maas?.configured)}
                    </span>
                </div>
                <button type="button" className="ae-link-btn" onClick={onOpenStudio}>
                    协同透视与评测
                    <Icon name="chevron" size={14} strokeWidth={2} />
                </button>
            </div>

            <form
                className="ae-prompt-form"
                onSubmit={event => {
                    event.preventDefault();
                    void submitText(prompt);
                }}
            >
                <input
                    type="text"
                    className="ae-prompt-input"
                    value={prompt}
                    onChange={e => setPrompt(e.target.value)}
                    placeholder="说一句出行或辅具情况，如：电动轮椅 320Wh 乘国航去成都，门宽 72cm"
                    aria-label="输入无障碍出行或辅具需求"
                />
                <button type="submit" className="ae-submit-btn" disabled={kernel.running || !prompt.trim()}>
                    {kernel.running ? '协同中…' : '分析联动'}
                </button>
            </form>

            <div className="ae-chip-row" aria-label="常见场景一键联动">
                {HOME_QUICK_CHIPS.map(chip => (
                    <button
                        key={chip.id}
                        type="button"
                        className="ae-chip"
                        disabled={kernel.running}
                        onClick={() => {
                            setPrompt(chip.prompt);
                            void submitText(chip.prompt, chip.scenarioId);
                        }}
                    >
                        {chip.label}
                    </button>
                ))}
                {connectedHw.length > 0 && (
                    <span className="ae-hw-badge">已联动 {connectedHw.length} 台实时外设</span>
                )}
            </div>

            {kernel.error && <p className="ae-error" role="alert">{kernel.error}</p>}

            {activeRun && (
                <div className={`ae-result-box is-${tone}`} role="region" aria-label="多智能体黑板最新裁决">
                    <div className="ae-result-top">
                        <span className={`ae-verdict-pill is-${tone}`}>{verdictLabel(activeRun)}</span>
                        <small>
                            {activeRun.metrics.activeAgentsCount}/{activeRun.metrics.agentsExecuted} 协同体 · {activeRun.durationMs}ms
                        </small>
                    </div>
                    <p className="ae-summary">{activeRun.executiveSummary}</p>

                    {activeRun.actionableArtifacts.blockedAlerts.length > 0 && (
                        <ul className="ae-alert-list">
                            {activeRun.actionableArtifacts.blockedAlerts.slice(0, 2).map((item, idx) => (
                                <li key={`${item.rule}-${idx}`}>
                                    <strong>红线拦截：</strong>{item.reason} —— {item.action}
                                </li>
                            ))}
                        </ul>
                    )}

                    <div className="ae-steps-inline" aria-label="参与协同的智能体状态">
                        {activeRun.steps.map(step => (
                            <span key={step.agentId} className={`ae-agent-chip is-${step.status}`}>
                                {step.agentName.replace(' Agent', '')}
                                {step.status === 'skipped' ? '（跳过）' : step.status === 'intercepted' ? '（拦截）' : ''}
                            </span>
                        ))}
                    </div>

                    <div className="ae-action-bar">
                        <button
                            type="button"
                            className="ae-btn is-primary"
                            onClick={() => {
                                if (activeRun.actionableArtifacts.appSyncPayload) {
                                    onApplyAndGo(activeRun.actionableArtifacts.appSyncPayload, 'travel');
                                }
                            }}
                        >
                            带入出行方案
                        </button>
                        <button type="button" className="ae-btn" onClick={onOpenReservation}>
                            预约信息卡
                        </button>
                        <button type="button" className="ae-btn" onClick={onOpenHelp}>
                            大字求助卡
                        </button>
                        <button
                            type="button"
                            className="ae-btn"
                            onClick={() => void kernel.speakSis(activeRun.executiveSummary)}
                        >
                            SIS 朗读
                        </button>
                        <button type="button" className="ae-btn is-ghost" onClick={onOpenStudio}>
                            查看推理链路
                        </button>
                    </div>
                    {kernel.actionNote && <p className="ae-note" role="status">{kernel.actionNote}</p>}
                </div>
            )}
        </section>
    );
}

/* ============================================================================
 * 2. TRAVEL RESULT EMBEDDED SAFETY CRITIC & HARDWARE GUARD
 * ============================================================================ */
export function TravelAgentGuard({
    kernel,
    mode,
    carrier,
    from,
    to,
    date,
    homeDoorCm,
    seatWidthCm,
    selections,
    hardwareDevices,
    deviceSpecs,
    onSyncArtifacts,
    onOpenStudio,
}: {
    kernel: AgentKernelApi;
    mode: string;
    carrier?: string;
    from?: string;
    to?: string;
    date?: string;
    homeDoorCm?: number;
    seatWidthCm: number;
    selections: DisabilitySelection[];
    hardwareDevices: HardwareDeviceSnapshot[];
    deviceSpecs?: AgentDeviceSpecsInput;
    onSyncArtifacts: (payload: BlackboardSyncPayload) => void;
    onOpenStudio: () => void;
}) {
    const connectedHw = useMemo(() => hardwareDevices.filter(d => d.connected), [hardwareDevices]);
    const signature = useMemo(
        () =>
            JSON.stringify({
                mode,
                carrier: carrier || 'unspecified',
                from: from || '',
                to: to || '',
                date: date || '',
                homeDoorCm: homeDoorCm || 0,
                seatWidthCm,
                deviceSpecs: deviceSpecs || null,
                hw: connectedHw.map(d => ({
                    id: d.id,
                    b: d.metrics.batteryPct,
                    wh: d.metrics.batteryWh,
                    t: d.metrics.tiltDeg,
                    s: d.metrics.spo2Pct,
                    sos: d.metrics.sosPressed,
                })),
            }),
        [mode, carrier, from, to, date, homeDoorCm, seatWidthCm, deviceSpecs, connectedHw],
    );

    const lastSigRef = useRef('');
    const [localRun, setLocalRun] = useState<AgentKernelRun | null>(null);

    const triggerCheck = async () => {
        const labelRoute = [from, to].filter(Boolean).join(' 到 ') || '当前无障碍行程';
        const res = await kernel.run({
            triggerSource: 'travel',
            prompt: `出行安全协同审查：${labelRoute}（方式 ${mode}）${deviceSpecs?.name ? `，随行辅具 ${deviceSpecs.name}` : ''}${deviceSpecs?.batteryWh ? `，电池 ${deviceSpecs.batteryWh}Wh` : ''}`,
            mode,
            carrier: carrier || 'unspecified',
            from: from || undefined,
            to: to || undefined,
            date: date || undefined,
            homeDoorCm: homeDoorCm && homeDoorCm > 0 ? homeDoorCm : undefined,
            seatWidthCm,
            selections: selections.length ? selections : undefined,
            hardwareDevices: connectedHw,
            deviceSpecs,
        });
        if (res) {
            setLocalRun(res);
            if (res.actionableArtifacts.appSyncPayload) {
                onSyncArtifacts(res.actionableArtifacts.appSyncPayload);
            }
        }
    };

    useEffect(() => {
        if (lastSigRef.current === signature) return;
        lastSigRef.current = signature;
        void triggerCheck();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [signature]);

    const run = localRun || (kernel.lastRun?.triggerSource === 'travel' ? kernel.lastRun : null);
    const tone = run ? verdictTone(run) : 'safe';

    return (
        <section className={`ae-inline-panel is-${tone}`} aria-label="华为多智能体出行安全裁判">
            <div className="ae-head-row">
                <div className="ae-title-group">
                    <span className={`ae-dot ${kernel.running ? 'is-busy' : 'is-online'}`} aria-hidden="true" />
                    <strong>5-Agent 出行安全裁判</strong>
                    {run && <span className={`ae-verdict-pill is-${tone}`}>{verdictLabel(run)}</span>}
                </div>
                <button
                    type="button"
                    className="ae-link-btn"
                    disabled={kernel.running}
                    onClick={() => void triggerCheck()}
                >
                    {kernel.running ? '审查中…' : '重新检查'}
                </button>
            </div>

            {kernel.running && !run && (
                <p className="ae-muted">正在结合当前行程、辅具参数与在线外设执行对抗安全审查…</p>
            )}

            {run && (
                <>
                    <p className="ae-summary">{run.executiveSummary}</p>

                    {run.actionableArtifacts.blockedAlerts.length > 0 && (
                        <ul className="ae-alert-list">
                            {run.actionableArtifacts.blockedAlerts.map((alert, idx) => (
                                <li key={`${alert.rule}-${idx}`}>
                                    <strong>[{alert.rule}]</strong> {alert.reason} —— {alert.action}
                                </li>
                            ))}
                        </ul>
                    )}

                    {run.revisionLoop?.triggered && ((run.revisionLoop.revisedActions?.length ?? 0) > 0 || run.revisionLoop.round2Revision) && (
                        <div className="ae-revision-strip">
                            <strong>第 2 轮安全降级修订：</strong>
                            <span>{run.revisionLoop.revisedActions?.[0] || run.revisionLoop.round2Revision}</span>
                        </div>
                    )}

                    <div className="ae-action-bar">
                        <button
                            type="button"
                            className="ae-btn"
                            onClick={() => void kernel.speakSis(run.executiveSummary + ' ' + run.actionableArtifacts.stepByStep.slice(0, 3).join('。'))}
                        >
                            华为 SIS 朗读结论
                        </button>
                        <button
                            type="button"
                            className="ae-btn"
                            onClick={() => void kernel.exportObs()}
                        >
                            OBS 导出脱敏报告
                        </button>
                        <button type="button" className="ae-btn is-ghost" onClick={onOpenStudio}>
                            查看 5-Agent 链路与审计
                        </button>
                    </div>
                    {kernel.actionNote && <p className="ae-note" role="status">{kernel.actionNote}</p>}
                </>
            )}
        </section>
    );
}

/* ============================================================================
 * 3. 3D FITTING EMBEDDED SPACE & TRANSIT VERIFIER
 * ============================================================================ */
export function FittingAgentAdvisor({
    kernel,
    seatWidthCm,
    seatDepthCm,
    primaryAidLabel,
    isWheeled,
    homeDoorCm,
    onDoorCmChange,
    selections,
    hardwareDevices,
    onOpenTravel,
    onOpenStudio,
}: {
    kernel: AgentKernelApi;
    seatWidthCm: number;
    seatDepthCm: number;
    primaryAidLabel: string;
    isWheeled: boolean;
    homeDoorCm: number;
    onDoorCmChange: (doorCm: number) => void;
    selections: DisabilitySelection[];
    hardwareDevices: HardwareDeviceSnapshot[];
    onOpenTravel: () => void;
    onOpenStudio: () => void;
}) {
    const estimatedOuterWidth = isWheeled ? Math.round(seatWidthCm + 20) : Math.round(seatWidthCm + 8);
    const [fitRun, setFitRun] = useState<AgentKernelRun | null>(null);
    const initializedRef = useRef(false);

    const runSpaceCheck = async () => {
        const res = await kernel.run({
            triggerSource: 'fitting',
            prompt: `三维试配过门与通行审查：${primaryAidLabel}，座宽 ${seatWidthCm}cm，估算整车外宽 ${estimatedOuterWidth}cm，居家门宽 ${homeDoorCm}cm`,
            homeDoorCm,
            seatWidthCm,
            selections: selections.length ? selections : undefined,
            hardwareDevices: hardwareDevices.filter(d => d.connected),
            deviceSpecs: {
                name: primaryAidLabel,
                type: isWheeled ? 'wheelchair' : 'walker',
                widthCm: estimatedOuterWidth,
            },
        });
        if (res) setFitRun(res);
    };

    useEffect(() => {
        if (initializedRef.current) return;
        initializedRef.current = true;
        void runSpaceCheck();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const doorFit = fitRun?.actionableArtifacts.doorFit;
    const tone = doorFit?.status === 'blocked' ? 'critical' : doorFit?.status === 'tight' ? 'warn' : 'safe';

    return (
        <section className={`ae-inline-panel is-${tone}`} aria-label="物理空间与通行协同顾问">
            <div className="ae-head-row">
                <div className="ae-title-group">
                    <span className={`ae-dot ${kernel.running ? 'is-busy' : 'is-online'}`} aria-hidden="true" />
                    <strong>空间取证 Agent · 门宽与通行协同</strong>
                    {doorFit && (
                        <span className={`ae-verdict-pill is-${tone}`}>
                            {doorFit.status === 'blocked' ? '过门受阻' : doorFit.status === 'tight' ? '余量偏紧' : '过门余量充足'}
                        </span>
                    )}
                </div>
                <button
                    type="button"
                    className="ae-link-btn"
                    disabled={kernel.running}
                    onClick={() => void runSpaceCheck()}
                >
                    {kernel.running ? '计算中…' : '结合当前 3D 尺寸复查'}
                </button>
            </div>

            <div className="ae-fit-metrics">
                <span>当前座宽 <b>{seatWidthCm} cm</b>（座深 {seatDepthCm} cm）</span>
                <span>保守整车外宽参考 <b>{estimatedOuterWidth} cm</b></span>
                <label className="ae-door-inline">
                    居家门宽
                    <input
                        type="number"
                        min={55}
                        max={140}
                        value={homeDoorCm}
                        onChange={e => {
                            const v = Number(e.target.value);
                            if (Number.isFinite(v) && v >= 50 && v <= 160) onDoorCmChange(v);
                        }}
                    />
                    cm
                </label>
            </div>

            {doorFit && <p className="ae-summary">{doorFit.note}</p>}

            <div className="ae-action-bar">
                <button type="button" className="ae-btn is-primary" onClick={onOpenTravel}>
                    带此尺寸查高铁/航班
                </button>
                <button
                    type="button"
                    className="ae-btn"
                    onClick={() => void kernel.speakSis(doorFit?.note || `当前座宽 ${seatWidthCm} 厘米，估算外宽 ${estimatedOuterWidth} 厘米，门宽 ${homeDoorCm} 厘米。`)}
                >
                    华为 SIS 播报结论
                </button>
                <button type="button" className="ae-btn is-ghost" onClick={onOpenStudio}>
                    查看 5-Agent 链路
                </button>
            </div>
            {kernel.actionNote && <p className="ae-note" role="status">{kernel.actionNote}</p>}
        </section>
    );
}
