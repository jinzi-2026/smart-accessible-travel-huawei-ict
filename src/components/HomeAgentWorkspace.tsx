import { useEffect, useRef, useState } from 'react';
import { AppMark } from './UI';
import { Icon } from './Icons';
import type {
    AgentKernelApi,
    AgentKernelRun,
    BlackboardSyncPayload,
} from '../app/useAgentKernel';
import type { DisabilitySelection } from '../app/disabilityProfile';
import type { HardwareDeviceSnapshot } from '../app/hardwareBus';
import '../home-agent-workspace.css';

interface AgentConversationEntry {
    id: string;
    question: string;
    run: AgentKernelRun;
}

const STARTER_PROMPTS = [
    {
        id: 'aviation-320wh',
        tag: '乘机红线检查',
        title: '电动轮椅 320Wh 乘国航能带吗？',
        prompt: '我坐电动轮椅准备乘国航从南京禄口飞成都双流，商家说电池 320Wh 拆下来就能直接带上飞机，请帮我检查风险并生成航班方案。',
        scenarioId: 'aviation-320wh-risk-block',
    },
    {
        id: 'door-74-rail',
        tag: '买车过门 + 高铁就医',
        title: '74cm 卫生间门宽，买折叠轮椅坐高铁去协和',
        prompt: '我是肢体二级加视力障碍，家里卫生间门宽74cm，想买折叠电动轮椅并坐高铁从南京南去北京南再去协和医院，请帮我审核能不能买、高铁怎么走。',
        scenarioId: 'dual-wheelchair-rail-hospital',
    },
    {
        id: 'hearing-metro',
        tag: '听障 / 长辈出行',
        title: '听力三级独自坐地铁去医院复诊怎么准备？',
        prompt: '我听力三级、年纪大了怕听不清广播，明天一个人坐地铁从鸡鸣寺站去鼓楼站复诊，请安排清晰步骤和现场大字沟通卡。',
        scenarioId: 'hearing-elder-metro-clinic',
    },
    {
        id: 'hardware-alert',
        tag: '外设异常应急',
        title: '轮椅只剩 14% 电量且遇 12.4° 陡坡怎么办？',
        prompt: '我正在前往南京南站途中，电动轮椅传感器检测到 14% 低电量与 12.4° 陡坡预警，请立即评估风险并给出紧急安全接驳和求助方案。',
        scenarioId: 'hardware-anomaly-steep-lowbat',
    },
] as const;

const AGENT_ROSTER = [
    { id: 'HardwarePerceptionSentinel', short: '感知哨兵' },
    { id: 'PhysicalAidVerifier', short: '空间取证' },
    { id: 'ComplianceVerdictPlanner', short: '合规规划' },
    { id: 'AdversarialSafetyCritic', short: '对抗裁判' },
    { id: 'EmpathyEscortSynthesizer', short: '共情合成' },
] as const;

function verdictTone(run: AgentKernelRun): 'critical' | 'warn' | 'safe' {
    if ((run.blackboard?.hardware?.criticalCount ?? 0) > 0 || run.metrics.verifierIntercepted > 0) {
        return 'critical';
    }
    if (
        run.actionableArtifacts.doorFit?.status === 'blocked' ||
        run.actionableArtifacts.doorFit?.status === 'tight' ||
        run.metrics.conflictsDetected > 0
    ) {
        return 'warn';
    }
    return 'safe';
}

function verdictHeadline(run: AgentKernelRun): string {
    const hwCrit = run.blackboard?.hardware?.criticalCount ?? 0;
    const blocked = run.metrics.verifierIntercepted;
    if (hwCrit > 0) return `检测到 ${hwCrit} 项外设紧急告警 · 已切换安全降级方案`;
    if (blocked > 0) return `安全裁判拦截 ${blocked} 项风险 · 已完成第 ${run.metrics.revisionRounds} 轮修订`;
    if (run.actionableArtifacts.doorFit?.status === 'blocked') return '过门尺寸受阻 · 请先确认门宽与车宽';
    if (run.actionableArtifacts.doorFit?.status === 'tight') return '过门余量偏紧 · 建议现场实测';
    return `${run.metrics.activeAgentsCount} 个专业智能体协同完成`;
}

function engineBadgeText(run?: AgentKernelRun | null, maasConfigured?: boolean, statusMode?: string): string {
    if (run?.engine === 'huawei-modelarts-maas') return '华为云 ModelArts MaaS';
    if (run?.engine === 'huawei-agentarts-cloud') return '华为云 AgentArts';
    if (run?.engine === 'pages-browser-deterministic-kernel' || statusMode === 'pages-static-local-kernel') {
        return '静态体验版 · 本地 5-Agent 安全内核';
    }
    return maasConfigured ? '华为云底座 · 安全内核就绪' : '华为 5-Agent 安全内核';
}

export function HomeAgentWorkspace({
    kernel,
    selections,
    homeDoorCm,
    seatWidthCm,
    hardwareDevices,
    onApplyAndGo,
    onOpenStudio,
    onOpenReservation,
    onOpenHelp,
    onOpenLiving,
    onOpenSupport,
    onToggleEdition,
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
    onOpenLiving: () => void;
    onOpenSupport: () => void;
    onToggleEdition?: () => void;
}) {
    const [draft, setDraft] = useState('');
    const [entries, setEntries] = useState<AgentConversationEntry[]>(() =>
        kernel.lastRun
            ? [{ id: kernel.lastRun.runId, question: kernel.lastRun.prompt, run: kernel.lastRun }]
            : [],
    );
    const [expandedRunId, setExpandedRunId] = useState<string | null>(null);
    const threadEndRef = useRef<HTMLDivElement>(null);
    const connectedHw = hardwareDevices.filter(d => d.connected);

    // Keep thread in sync if a run was executed from Travel / Fitting / Studio
    useEffect(() => {
        if (!kernel.lastRun) return;
        setEntries(current => {
            if (current.some(item => item.id === kernel.lastRun!.runId)) return current;
            return [...current, { id: kernel.lastRun!.runId, question: kernel.lastRun!.prompt, run: kernel.lastRun! }];
        });
    }, [kernel.lastRun]);

    useEffect(() => {
        if (entries.length > 0) {
            threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
        }
    }, [entries.length]);

    const latestRun = entries.at(-1)?.run ?? kernel.lastRun;

    const ask = async (questionText: string, scenarioId?: string) => {
        const clean = questionText.trim();
        if (!clean && !scenarioId) return;
        setDraft('');
        const res = await kernel.run({
            scenarioId,
            triggerSource: 'home',
            prompt: clean || undefined,
            selections: selections.length ? selections : undefined,
            homeDoorCm: homeDoorCm && homeDoorCm > 0 ? homeDoorCm : undefined,
            seatWidthCm,
            hardwareDevices: connectedHw,
        });
        if (res) {
            setEntries(current => {
                if (current.some(item => item.id === res.runId)) return current;
                return [...current, { id: res.runId, question: clean || res.prompt, run: res }];
            });
            if (res.actionableArtifacts?.appSyncPayload) {
                onApplyAndGo(res.actionableArtifacts.appSyncPayload);
            }
        }
    };

    return (
        <section className="screen haw-screen" aria-label="智能无碍行 AI 协同主空间">
            {/* 极简顶部栏：品牌 + 仪表切换 + 协同透视台 */}
            <header className="haw-top-bar">
                <div className="haw-brand">
                    <AppMark />
                    <div className="haw-brand-text">
                        <strong>智能无碍行</strong>
                        <span>{engineBadgeText(latestRun, kernel.status?.maas?.configured, kernel.status?.mode)}</span>
                    </div>
                </div>
                <div className="haw-top-actions">
                    {onToggleEdition && (
                        <button type="button" className="haw-pill-btn" onClick={onToggleEdition}>
                            黑金仪表
                        </button>
                    )}
                    <button type="button" className="haw-pill-btn" onClick={onOpenStudio}>
                        协同透视
                    </button>
                </div>
            </header>

            {/* 单行 5-Agent 实时协同编队状态条 */}
            <div className="haw-roster-bar" aria-label="五个专业智能体状态">
                <span className={`haw-live-dot ${kernel.running ? 'is-busy' : 'is-ready'}`} aria-hidden="true" />
                <div className="haw-roster-pills">
                    {AGENT_ROSTER.map(agent => {
                        const matched = latestRun?.steps.find(s => s.agentId === agent.id);
                        const stateClass = kernel.running
                            ? 'is-running'
                            : matched
                                ? `is-${matched.status}`
                                : 'is-idle';
                        return (
                            <span key={agent.id} className={`haw-agent-pill ${stateClass}`}>
                                {agent.short}
                                {matched?.status === 'skipped' ? '·跳过' : matched?.status === 'intercepted' ? '·拦截' : ''}
                            </span>
                        );
                    })}
                </div>
                {connectedHw.length > 0 && (
                    <span className="haw-hw-chip">已连 {connectedHw.length} 台外设</span>
                )}
            </div>

            {/* 中央核心内容区：空态引导 OR 多轮协同对话流 */}
            <div className="haw-canvas">
                {entries.length === 0 ? (
                    <div className="haw-empty-hero">
                        <h1>有什么出行、辅具或生活问题，直接告诉我</h1>
                        <p className="haw-hero-sub">
                            5 个专业智能体将结合你的身体与设备情况，先查安全红线与门宽，再直接生成可执行的出行清单、3D 试配参考、预约话术和大字求助卡。
                        </p>

                        <div className="haw-starter-grid" aria-label="常见问题一键开始">
                            {STARTER_PROMPTS.map(item => (
                                <button
                                    key={item.id}
                                    type="button"
                                    className="haw-starter-card"
                                    disabled={kernel.running}
                                    onClick={() => void ask(item.prompt, item.scenarioId)}
                                >
                                    <span className="haw-starter-tag">{item.tag}</span>
                                    <strong>{item.title}</strong>
                                </button>
                            ))}
                        </div>

                        <div className="haw-space-guide" aria-label="空间分工说明">
                            <span>想自己按功能浏览？</span>
                            <button type="button" className="haw-inline-link" onClick={onOpenLiving}>
                                出行、3D 试配与生活办事 →
                            </button>
                            <button type="button" className="haw-inline-link" onClick={onOpenSupport}>
                                随身感官与沟通工具 →
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="haw-thread" role="log" aria-live="polite" aria-label="多智能体协同对话记录">
                        <div className="haw-thread-bar">
                            <span>共 {entries.length} 轮协同 · 结果已实时同步到出行与求助卡</span>
                            <button
                                type="button"
                                className="haw-inline-link"
                                onClick={() => {
                                    setEntries([]);
                                    kernel.setLastRun(null);
                                }}
                            >
                                开启新对话
                            </button>
                        </div>

                        {entries.map(entry => {
                            const { run } = entry;
                            const tone = verdictTone(run);
                            const isExpanded = expandedRunId === entry.id;
                            const sync = run.actionableArtifacts.appSyncPayload;
                            return (
                                <article key={entry.id} className="haw-turn">
                                    <div className="haw-user-bubble">
                                        <span>{entry.question}</span>
                                    </div>

                                    <div className={`haw-agent-card is-${tone}`}>
                                        <div className="haw-card-head">
                                            <span className={`haw-verdict-badge is-${tone}`}>
                                                {verdictHeadline(run)}
                                            </span>
                                            <small>
                                                {run.metrics.activeAgentsCount}/{run.metrics.agentsExecuted} 协同体 · {run.durationMs}ms
                                            </small>
                                        </div>

                                        <p className="haw-card-summary">{run.executiveSummary}</p>

                                        {run.actionableArtifacts.blockedAlerts.length > 0 && (
                                            <ul className="haw-alert-box">
                                                {run.actionableArtifacts.blockedAlerts.map((item, idx) => (
                                                    <li key={`${item.rule}-${idx}`}>
                                                        <strong>红线拦截：</strong>
                                                        {item.reason} —— {item.action}
                                                    </li>
                                                ))}
                                            </ul>
                                        )}

                                        {run.revisionLoop?.triggered &&
                                            ((run.revisionLoop.revisedActions?.length ?? 0) > 0 || run.revisionLoop.round2Revision) && (
                                                <div className="haw-revision-box">
                                                    <strong>第 2 轮安全修订：</strong>
                                                    <span>
                                                        {run.revisionLoop.revisedActions?.[0] || run.revisionLoop.round2Revision}
                                                    </span>
                                                </div>
                                            )}

                                        {run.actionableArtifacts.stepByStep.length > 0 && (
                                            <ol className="haw-steps-preview">
                                                {run.actionableArtifacts.stepByStep.slice(0, 3).map((stepText, idx) => (
                                                    <li key={idx}>{stepText}</li>
                                                ))}
                                            </ol>
                                        )}

                                        {/* 一键直达具体业务功能（提问即行动） */}
                                        <div className="haw-action-row">
                                            <button
                                                type="button"
                                                className="haw-btn is-primary"
                                                onClick={() => {
                                                    if (sync) onApplyAndGo(sync, 'travel');
                                                }}
                                            >
                                                进入出行清单
                                            </button>
                                            <button
                                                type="button"
                                                className="haw-btn"
                                                onClick={() => {
                                                    if (sync) onApplyAndGo(sync, 'fitting');
                                                }}
                                            >
                                                打开三维试配
                                            </button>
                                            <button type="button" className="haw-btn" onClick={onOpenReservation}>
                                                预约信息卡
                                            </button>
                                            <button type="button" className="haw-btn" onClick={onOpenHelp}>
                                                大字求助卡
                                            </button>
                                            <button
                                                type="button"
                                                className="haw-btn"
                                                onClick={() => void kernel.speakSis(run.executiveSummary)}
                                            >
                                                SIS 朗读
                                            </button>
                                            <button
                                                type="button"
                                                className="haw-btn is-ghost"
                                                onClick={() => setExpandedRunId(isExpanded ? null : entry.id)}
                                            >
                                                {isExpanded ? '收起分工' : '查看 5-Agent 分工'}
                                            </button>
                                            <button type="button" className="haw-btn is-ghost" onClick={onOpenStudio}>
                                                完整透视与评测
                                            </button>
                                        </div>

                                        {isExpanded && (
                                            <div className="haw-trace-drawer">
                                                {run.steps.map(step => (
                                                    <div key={step.agentId} className={`haw-trace-row is-${step.status}`}>
                                                        <div className="haw-trace-meta">
                                                            <strong>{step.step}. {step.agentName}</strong>
                                                            <span>{step.role} · {step.durationMs}ms</span>
                                                        </div>
                                                        <p>{step.summary}</p>
                                                    </div>
                                                ))}
                                                <div className="haw-trace-foot">
                                                    <button
                                                        type="button"
                                                        className="haw-inline-link"
                                                        onClick={() => void kernel.exportObs()}
                                                    >
                                                        华为 OBS 导出脱敏报告
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="haw-inline-link"
                                                        onClick={onOpenStudio}
                                                    >
                                                        打开 26 用例评测与 RDS 审计 →
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </article>
                            );
                        })}

                        {kernel.running && (
                            <div className="haw-thinking" role="status">
                                正在唤醒 5-Agent 黑板协同（感知 → 取证 → 合规规划 → 安全裁判 → 共情合成）…
                            </div>
                        )}
                        <div ref={threadEndRef} />
                    </div>
                )}

                {kernel.error && <p className="haw-error" role="alert">{kernel.error}</p>}
                {kernel.actionNote && <p className="haw-status-note" role="status">{kernel.actionNote}</p>}
            </div>

            {/* 底部专注提问栏 */}
            <form
                className="haw-composer"
                onSubmit={event => {
                    event.preventDefault();
                    void ask(draft);
                }}
            >
                <input
                    type="text"
                    className="haw-input"
                    value={draft}
                    onChange={e => setDraft(e.target.value)}
                    placeholder="直接说你的情况，例如：电动轮椅 320Wh 乘国航从上海浦东飞成都，门宽 72cm"
                    aria-label="向无障碍多智能体系统提问"
                />
                <button
                    type="submit"
                    className="haw-send-btn"
                    disabled={kernel.running || !draft.trim()}
                    aria-label="发送给多智能体协同处理"
                >
                    <Icon name="send" size={18} strokeWidth={2} />
                    <span>{kernel.running ? '协同中' : '发送'}</span>
                </button>
            </form>
        </section>
    );
}
