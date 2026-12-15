import { useCallback, useEffect, useRef, useState } from 'react';
import { downloadText, readText } from './accessibility';
import { isPages } from './deployment';
import { getPagesStaticStatus, runBrowserLocalFiveAgentWorkflow } from './localAgentEngine';
import type { HardwareDeviceSnapshot } from './hardwareBus';
import type { DisabilitySelection } from './disabilityProfile';

export interface BlackboardSyncPayload {
    homeDoorCm?: number;
    seatWidthCm?: number;
    mode?: string;
    carrier?: string;
    from?: string;
    to?: string;
    date?: string;
    batteryWh?: number;
    wheelchairWidthCm?: number;
    signboardText?: string;
    reservationBrief?: string;
    emergencyRecommended?: boolean;
    triggerSource?: string;
}

export interface AgentKernelStatus {
    mode: string;
    region: string;
    maas: { configured: boolean; model: string; endpointHost: string };
    agentArts: { configured: boolean; appIdConfigured: boolean };
    mcp: { enabled: boolean; endpoint: string; toolsCount: number };
    rds: { mode: string };
    redis: { mode: string };
    sis?: { configured: boolean; region: string };
    obs?: { configured: boolean; bucket: string };
}

export interface AgentKernelStep {
    step: number;
    agentId: string;
    agentName: string;
    role: string;
    purpose: string;
    activationReason: string;
    writesToBlackboard: string[];
    handoffTo: string;
    mcpTool: string;
    status: 'completed' | 'flagged' | 'intercepted' | 'skipped';
    durationMs: number;
    summary: string;
}

export interface AgentKernelRun {
    runId: string;
    scenarioId: string;
    triggerSource?: string;
    prompt: string;
    engine: string;
    createdAt: string;
    durationMs: number;
    maasUsage?: { total_tokens?: number; prompt_tokens?: number; completion_tokens?: number } | null;
    maasAudit?: { audited: boolean; blockedCount: number; blockedRules: string[]; replacedWithSafeFallback: boolean };
    metrics: {
        agentsExecuted: number;
        activeAgentsCount: number;
        skippedAgentsCount: number;
        revisionRounds: number;
        mcpToolsCalled: number;
        kbHits: number;
        conflictsDetected: number;
        hardwareAlertsCount: number;
        verifierIntercepted: number;
        completenessRatio: string;
    };
    executiveSummary: string;
    blackboard?: {
        schema: string;
        disability: { names: string[]; multiple: boolean; overallGrade: string; adaptations: string[] };
        hardware: { connectedCount: number; alertsCount: number; criticalCount: number; interrupted: boolean; simulatedOnly?: boolean };
        aidTruth: { evaluated: boolean; factsCount: number; conflictsCount: number; doorFit: { status: string; note: string } };
        verdictTiers?: Array<{ deviceName: string; tier: string; confidence: string; summary: string }>;
        reservationBrief?: string;
        safetyGate: {
            verdict: string;
            blockedCount: number;
            warningCount: number;
            round2Verify?: { verdict: string; blockedCount: number; warningCount: number } | null;
        };
    };
    revisionLoop?: {
        triggered: boolean;
        rounds: number;
        round1Proposal?: string;
        criticDecision?: string;
        vetoDirectives?: string[];
        round2Revision?: string;
        revisedActions?: string[];
        round2Verify?: {
            reverified?: boolean;
            textOutputClean?: boolean;
            textViolationsRemaining?: number;
            physicalBlockersRemaining?: string[];
            finalGateStatus?: string;
        } | null;
    };
    steps: AgentKernelStep[];
    actionableArtifacts: {
        seatWidthCm: number;
        doorFit: { status: string; note: string };
        sellerQuestions: string[];
        signboardText: string;
        stepByStep: string[];
        verdictTiers?: Array<{ deviceName: string; tier: string; confidence: string; summary: string }>;
        reservationBrief?: string;
        hardwareAlerts?: Array<{ deviceId: string; severity: string; code: string; message: string; recommendedAction: string }>;
        blockedAlerts: Array<{ rule: string; severity: string; reason: string; action: string }>;
        appSyncPayload?: BlackboardSyncPayload;
    };
    persistence?: { redisBackend: string; rdsBackend: string };
}

export interface AgentDeviceSpecsInput {
    name?: string;
    type?: string;
    widthCm?: number;
    lengthCm?: number;
    heightCm?: number;
    weightKg?: number;
    batteryType?: string;
    batteryWh?: number;
    batteryConfirmed?: boolean;
    removable?: string;
}

export interface AgentKernelRequest {
    scenarioId?: string;
    triggerSource?: string;
    prompt?: string;
    mode?: string;
    carrier?: string;
    from?: string;
    to?: string;
    date?: string;
    destination?: string;
    homeDoorCm?: number;
    seatWidthCm?: number;
    selections?: DisabilitySelection[];
    hardwareDevices?: HardwareDeviceSnapshot[];
    deviceSpecs?: AgentDeviceSpecsInput;
    productSources?: Array<{ id: string; name: string; kind: string; text: string }>;
    draftClaims?: string[];
}

export interface AgentKernelApi {
    status: AgentKernelStatus | null;
    lastRun: AgentKernelRun | null;
    running: boolean;
    error: string;
    actionNote: string;
    run: (request: AgentKernelRequest) => Promise<AgentKernelRun | null>;
    setLastRun: (run: AgentKernelRun | null) => void;
    speakSis: (text: string) => Promise<boolean>;
    exportObs: (override?: { title?: string; summary?: string }) => Promise<boolean>;
    clearNote: () => void;
}

export function useAgentKernel(): AgentKernelApi {
    const [status, setStatus] = useState<AgentKernelStatus | null>(null);
    const [lastRun, setLastRun] = useState<AgentKernelRun | null>(null);
    const [running, setRunning] = useState(false);
    const [error, setError] = useState('');
    const [actionNote, setActionNote] = useState('');
    const seqRef = useRef(0);

    useEffect(() => {
        if (isPages) {
            setStatus(getPagesStaticStatus());
            return;
        }
        let active = true;
        fetch('/api/huawei/status')
            .then(r => (r.ok ? r.json() : null))
            .then(data => {
                if (active) setStatus(data || getPagesStaticStatus());
            })
            .catch(() => {
                if (active) setStatus(getPagesStaticStatus());
            });
        return () => {
            active = false;
        };
    }, []);

    const run = useCallback(async (request: AgentKernelRequest): Promise<AgentKernelRun | null> => {
        const seq = ++seqRef.current;
        setRunning(true);
        setError('');
        try {
            if (isPages) {
                const localResult = runBrowserLocalFiveAgentWorkflow(request);
                if (seq === seqRef.current) setLastRun(localResult);
                return localResult;
            }
            const response = await fetch('/api/huawei/agents/run', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(request),
            });
            if (!response.ok) {
                // Static host or backend offline: fall back honestly to local deterministic kernel
                const localResult = runBrowserLocalFiveAgentWorkflow(request);
                if (seq === seqRef.current) setLastRun(localResult);
                return localResult;
            }
            const data = await response.json();
            if (seq === seqRef.current) {
                setLastRun(data);
            }
            return data as AgentKernelRun;
        } catch {
            const localResult = runBrowserLocalFiveAgentWorkflow(request);
            if (seq === seqRef.current) {
                setLastRun(localResult);
            }
            return localResult;
        } finally {
            if (seq === seqRef.current) {
                setRunning(false);
            }
        }
    }, []);

    const speakSis = useCallback(async (text: string): Promise<boolean> => {
        const clean = text.trim();
        if (!clean) return false;
        if (isPages) {
            const ok = Boolean(await readText(clean));
            setActionNote(ok ? '静态体验版已使用本机中文语音朗读（部署至华为云可直连 SIS）。' : '当前浏览器不支持语音朗读。');
            return ok;
        }
        setActionNote('正在请求华为云 SIS 语音合成…');
        try {
            const res = await fetch('/api/huawei/sis/tts', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text: clean.slice(0, 480) }),
            });
            const data = await res.json();
            if (data.backend === 'huawei-cloud-sis' && data.audioBase64) {
                const audio = new Audio(`data:audio/mp3;base64,${data.audioBase64}`);
                await audio.play();
                setActionNote('已通过华为云 SIS 语音播报。');
                return true;
            }
            const ok = Boolean(await readText(clean));
            setActionNote(
                ok
                    ? data.fallbackReason === 'sis_not_configured'
                        ? '华为云 SIS 未填密钥，已自动回退本机中文语音朗读。'
                        : '已使用本机中文语音朗读。'
                    : '当前浏览器不支持语音播报。',
            );
            return ok;
        } catch {
            const ok = Boolean(await readText(clean));
            setActionNote(ok ? '已回退本机中文语音朗读。' : '语音播报暂不可用。');
            return ok;
        }
    }, []);

    const exportObs = useCallback(
        async (override?: { title?: string; summary?: string }): Promise<boolean> => {
            const target = lastRun;
            if (!target && !override?.summary) return false;
            const reportPayload = {
                runId: target?.runId || `report-${Date.now()}`,
                scenarioId: target?.scenarioId || 'embedded',
                engine: target?.engine || 'pages-browser-deterministic-kernel',
                summary: override?.summary || target?.executiveSummary || '',
                metrics: target?.metrics || {},
                doorFit: target?.actionableArtifacts.doorFit,
                blockedAlerts: target?.actionableArtifacts.blockedAlerts || [],
                signboardText: target?.actionableArtifacts.signboardText || '',
            };
            if (isPages) {
                downloadText(JSON.stringify(reportPayload, null, 2), `smart-travel-audit-${reportPayload.runId}.json`, 'application/json');
                setActionNote('静态体验版已导出本地脱敏 JSON 安全报告（全栈部署可直传华为云 OBS）。');
                return true;
            }
            setActionNote('正在导出脱敏安全报告至华为云 OBS…');
            try {
                const res = await fetch('/api/huawei/obs/export-report', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(reportPayload),
                });
                const data = await res.json();
                setActionNote(
                    data.backend === 'huawei-cloud-obs'
                        ? `已直传华为云 OBS：${data.objectKey}`
                        : `已按 OBS 脱敏格式归档（本地镜像）：${data.objectKey}`,
                );
                return true;
            } catch {
                downloadText(JSON.stringify(reportPayload, null, 2), `smart-travel-audit-${reportPayload.runId}.json`, 'application/json');
                setActionNote('已导出本地脱敏安全报告副本。');
                return true;
            }
        },
        [lastRun],
    );

    const clearNote = useCallback(() => setActionNote(''), []);

    return {
        status,
        lastRun,
        running,
        error,
        actionNote,
        run,
        setLastRun,
        speakSis,
        exportObs,
        clearNote,
    };
}
