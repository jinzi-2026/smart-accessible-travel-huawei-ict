import { copyDictionary } from "../app/copyDictionary.ts";
import { useEffect, useState } from 'react';
import { isStudio } from '../app/deployment';
import { fieldLabels, formatCardValue } from '../app/journey';
import type { CardField, ChecklistItem, DailyStatus, EmergencyProfile, LocalShare, OfflinePacket } from '../app/types';
import { copyText, phoneLink } from '../app/accessibility';
import { prepareService, service } from '../app/service';
import { PrimaryButton } from '../components/UI';
import type { HardwareAlert, HardwareDeviceSnapshot } from '../app/hardwareBus';
import '../family-health.css';

export interface SharedHealthPayload {
    devices: HardwareDeviceSnapshot[];
    alerts: HardwareAlert[];
    daily?: DailyStatus;
    emergency?: {
        caregiver?: string;
        phone?: string;
        helpText?: string;
    };
    reportedAt: string;
    reportedAtMs: number;
    nonMedicalNotice?: string;
}

interface HealthFreshness {
    status: 'live' | 'stale' | 'no-data';
    ageSeconds: number | null;
    staleAfterSeconds: number;
    reportedAt: string | null;
}

interface ShareRecord {
    id: string;
    scopes?: LocalShare['scopes'];
    expiresAt: number;
    revision: number;
    updatedAt: string;
    permissions: 'view' | 'suggest';
    healthFreshness?: HealthFreshness;
    payload: {
        devices?: {
            id: string;
            name: string;
            values: Record<string, string>;
            evidence: Record<string, {
                confirmed: boolean;
            }>;
        }[];
        records?: {
            id: string;
            carrier: string;
            itinerary: string;
            date: string;
            reply: string;
        }[];
        checklist?: ChecklistItem[];
        health?: SharedHealthPayload;
    };
    proposals: {
        itemId: string;
        checked: boolean;
        at: string;
    }[];
    ownerToken?: string;
    viewToken?: string;
}

const energyLabels: Record<DailyStatus['energy'], string> = {
    good: '精力尚可',
    limited: '精力有限',
    rest: '需要休息',
};
const painLabels: Record<DailyStatus['pain'], string> = {
    none: '无明显不适',
    mild: '轻度不适',
    strong: '不适较强',
};

function buildHealthInput(
    hardwareDevices?: HardwareDeviceSnapshot[],
    daily?: DailyStatus,
    emergency?: EmergencyProfile,
) {
    return {
        devices: (hardwareDevices ?? []).filter(d => d.connected),
        daily,
        emergency: emergency
            ? {
                caregiver: emergency.caregiver,
                phone: emergency.phone,
                helpText: emergency.helpText,
            }
            : undefined,
    };
}

const payloadOf = (
    packet: OfflinePacket,
    hardwareDevices?: HardwareDeviceSnapshot[],
    daily?: DailyStatus,
    emergency?: EmergencyProfile,
) => ({
    devices: packet.cards,
    records: packet.records,
    checklist: packet.checklist,
    health: buildHealthInput(hardwareDevices, daily, emergency),
});

function FamilyHealthDashboard({
    health,
    freshness,
    streamState,
}: {
    health?: SharedHealthPayload;
    freshness?: HealthFreshness;
    streamState?: 'sse' | 'poll' | 'idle';
}) {
    const [nowMs, setNowMs] = useState(() => Date.now());
    useEffect(() => {
        const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
        return () => window.clearInterval(timer);
    }, []);

    const staleAfter = freshness?.staleAfterSeconds ?? 60;
    const reportedAtMs = health?.reportedAtMs;
    const liveAgeSec = typeof reportedAtMs === 'number'
        ? Math.max(0, Math.round((nowMs - reportedAtMs) / 1000))
        : freshness?.ageSeconds ?? null;
    const status: 'live' | 'stale' | 'no-data' = liveAgeSec === null
        ? 'no-data'
        : liveAgeSec <= staleAfter
            ? 'live'
            : 'stale';

    const devices = health?.devices ?? [];
    const alerts = health?.alerts ?? [];
    const criticalAlerts = alerts.filter(a => a.severity === 'critical');
    const isCritical = status === 'live' && criticalAlerts.length > 0;
    const emergencyPhone = health?.emergency?.phone ? phoneLink(health.emergency.phone) : '';

    return (
        <section
            className={`family-health-board ${isCritical ? 'is-critical' : ''} ${status === 'stale' ? 'is-stale' : ''}`}
            aria-label="本人实时健康与设备安全状态"
        >
            <div className="family-health-head">
                <h3>实时健康与设备安全状态</h3>
                <span className={`family-freshness-pill is-${status === 'no-data' ? 'nodata' : status}`}>
                    {status === 'live' && `● 实时在线 · ${liveAgeSec} 秒前更新${streamState === 'sse' ? '（实时推送）' : ''}`}
                    {status === 'stale' && `○ 数据已过期（已 ${liveAgeSec} 秒未上报，请勿视作当前状态）`}
                    {status === 'no-data' && '○ 暂未收到外设或健康状态上报'}
                </span>
            </div>

            {status === 'stale' && (
                <p className="prototype-note" role="status">
                    超过 {staleAfter} 秒未收到新数据，以下历史读数已自动灰显，仅作最近一次参考。
                </p>
            )}

            {alerts.length > 0 && (
                <div className="family-alert-banner" role="alert">
                    <strong>
                        {isCritical ? '⚠ 检测到高危安全/健康提醒，请尽快联系确认本人状态' : '提示：设备或状态有待关注提醒'}
                    </strong>
                    <ul>
                        {alerts.map((alert, idx) => (
                            <li key={`${alert.code}-${idx}`}>
                                <strong>{alert.message}</strong> —— {alert.recommendedAction}
                            </li>
                        ))}
                    </ul>
                    <div className="family-alert-actions">
                        {emergencyPhone && (
                            <a className="family-call-btn" href={emergencyPhone}>
                                立即致电 {health?.emergency?.caregiver || '本人 / 紧急联系人'}（{health?.emergency?.phone}）
                            </a>
                        )}
                    </div>
                </div>
            )}

            {devices.length > 0 ? (
                <div className="family-device-grid">
                    {devices.map(dev => {
                        const m = dev.metrics;
                        return (
                            <article className="family-device-card" key={dev.id}>
                                <div className="family-device-top">
                                    <strong>{dev.name}</strong>
                                    <span className={`family-source-tag ${dev.simulated ? 'is-sim' : ''}`}>
                                        {dev.simulated ? '演示仿真' : '实机遥测'}
                                    </span>
                                </div>
                                <div className="family-vitals-row">
                                    {m.spo2Pct !== undefined && (
                                        <div className={`family-vital-tile ${m.spo2Pct <= 93 ? 'is-danger' : ''}`}>
                                            <small>血氧 SpO₂</small>
                                            <strong>{m.spo2Pct}%</strong>
                                        </div>
                                    )}
                                    {m.heartRateBpm !== undefined && (
                                        <div className="family-vital-tile">
                                            <small>心率</small>
                                            <strong>{m.heartRateBpm} bpm</strong>
                                        </div>
                                    )}
                                    {m.oxygenRemainMin !== undefined && (
                                        <div className="family-vital-tile">
                                            <small>余氧参考</small>
                                            <strong>{m.oxygenRemainMin} 分</strong>
                                        </div>
                                    )}
                                    {m.batteryPct !== undefined && (
                                        <div className={`family-vital-tile ${m.batteryPct <= 20 ? 'is-danger' : ''}`}>
                                            <small>设备电量</small>
                                            <strong>{m.batteryPct}%</strong>
                                        </div>
                                    )}
                                    {m.batteryWh !== undefined && (
                                        <div className={`family-vital-tile ${m.batteryWh > 300 ? 'is-danger' : ''}`}>
                                            <small>电池能量</small>
                                            <strong>{m.batteryWh} Wh</strong>
                                        </div>
                                    )}
                                    {m.tiltDeg !== undefined && (
                                        <div className={`family-vital-tile ${Math.abs(m.tiltDeg) >= 8 ? 'is-danger' : ''}`}>
                                            <small>实时坡度</small>
                                            <strong>{m.tiltDeg.toFixed(1)}°</strong>
                                        </div>
                                    )}
                                    {m.obstacleCm !== undefined && (
                                        <div className={`family-vital-tile ${m.obstacleCm <= 60 ? 'is-danger' : ''}`}>
                                            <small>前方障碍</small>
                                            <strong>{m.obstacleCm} cm</strong>
                                        </div>
                                    )}
                                    {m.sosPressed && (
                                        <div className="family-vital-tile is-danger">
                                            <small>紧急按键</small>
                                            <strong>已触发 SOS</strong>
                                        </div>
                                    )}
                                </div>
                            </article>
                        );
                    })}
                </div>
            ) : (
                <p className="prototype-note">
                    本人端当前未挂载蓝牙/串口/仿真外设；当本人连接血氧仪、轮椅或盲杖后，读数会自动出现在这里。
                </p>
            )}

            {health?.daily && (
                <div className="family-daily-strip">
                    <span>今日体感：<strong>{energyLabels[health.daily.energy]}</strong></span>
                    <span>疼痛/不适：<strong>{painLabels[health.daily.pain]}</strong></span>
                    <span>出行陪同：<strong>{health.daily.companion ? '有陪同人员' : '独自出行'}</strong></span>
                    {health.daily.note && <span>本人备注：{health.daily.note}</span>}
                </div>
            )}

            {health?.emergency?.helpText && (
                <div className="family-help-card-box">
                    <small>本人预设的大字求助沟通内容</small>
                    <div>{health.emergency.helpText}</div>
                </div>
            )}

            <p className="family-boundary-note">
                {health?.nonMedicalNotice || '安全边界说明：本看护看板仅客观同步设备读数与安全提醒，不替代医生临床诊断或用药指导；若本人持续身体不适，请立即联系本人或拨打 120。'}
            </p>
        </section>
    );
}

function Content({ record, onSuggest, streamState }: {
    record: ShareRecord;
    onSuggest?: (id: string, checked: boolean) => void;
    streamState?: 'sse' | 'poll' | 'idle';
}) {
    const showHealth = Boolean(record.scopes?.includes('health') || record.payload.health);
    return (
        <>
            <p>{copyDictionary.cb6eb0a56169232ae}{new Date(record.updatedAt).toLocaleString('zh-CN')}{copyDictionary.c33ba2aacc7d33d48}{record.revision}</p>
            {showHealth && (
                <FamilyHealthDashboard
                    health={record.payload.health}
                    freshness={record.healthFreshness}
                    streamState={streamState}
                />
            )}
            {record.payload.devices && (
                <section>
                    <h3>{copyDictionary.c81e6da31ca2cd7cf}</h3>
                    {record.payload.devices.map(card => (
                        <article className="record-row" key={card.id}>
                            <strong>{card.name}</strong>
                            {Object.entries(card.values).map(([key, value]) => (
                                <p key={key}>
                                    {fieldLabels[key as CardField] ?? key}：{formatCardValue(key as CardField, value)}（{card.evidence[key]?.confirmed ? copyDictionary.cf469a927b1bcdb32 : copyDictionary.c803aed43a6c2e9e6}）
                                </p>
                            ))}
                        </article>
                    ))}
                </section>
            )}
            {record.payload.records && (
                <section>
                    <h3>{copyDictionary.c560ecf8a6465932e}</h3>
                    {record.payload.records.map(item => (
                        <article key={item.id}>
                            <h4>{item.carrier} · {item.itinerary}</h4>
                            <p>{item.date} · {item.reply}</p>
                        </article>
                    ))}
                </section>
            )}
            {record.payload.checklist && (
                <section>
                    <h3>{copyDictionary.ca9b6b5eae663376a}</h3>
                    {record.payload.checklist.map(item => (
                        <article className="record-row" key={item.id}>
                            <p>{item.checked ? copyDictionary.c856989a3e63f11cb : copyDictionary.ca92e3ad66e20e7b7}：{item.label}</p>
                            <p>{item.detail}</p>
                            {onSuggest && record.permissions === 'suggest' && (
                                <button onClick={() => onSuggest(item.id, !item.checked)}>
                                    {copyDictionary.c0114a4a07879b15b}{item.checked ? copyDictionary.c7f750504c5bac7d8 : copyDictionary.cf28461bb49c85647}{copyDictionary.c421c00ca0cc3270e}
                                </button>
                            )}
                        </article>
                    ))}
                </section>
            )}
        </>
    );
}

export function LiveFamilyPanel({ snapshot, shares, onShares, onChecklist, hardwareDevices, daily, emergency }: {
    snapshot: OfflinePacket;
    shares: LocalShare[];
    onShares: (shares: LocalShare[]) => void;
    onChecklist?: (items: ChecklistItem[]) => void;
    hardwareDevices?: HardwareDeviceSnapshot[];
    daily?: DailyStatus;
    emergency?: EmergencyProfile;
}) {
    const [shareBase, setShareBase] = useState(location.origin), [addresses, setAddresses] = useState<{
        name: string;
        url: string;
    }[]>([]);
    useEffect(() => {
        if (isStudio || !['localhost', '127.0.0.1'].includes(location.hostname)) return;
        service<{ addresses: { name: string; url: string }[] }>('connection').then(value => {
            setAddresses(value.addresses);
            const preferred = value.addresses.find(item => /wlan|wi-fi|无线/i.test(item.name)) ?? value.addresses[0];
            if (preferred) setShareBase(preferred.url);
        }).catch(() => {});
    }, []);
    const [scopes, setScopes] = useState<LocalShare['scopes']>(['checklist']), [days, setDays] = useState(1), [allow, setAllow] = useState(false), [consent, setConsent] = useState(false), [status, setStatus] = useState(''), [active, setActive] = useState<ShareRecord | null>(null), [selected, setSelected] = useState<LocalShare | null>(null), [busy, setBusy] = useState(false);

    const activeHealthShares = shares.filter(s => s.serverId && !s.revoked && s.expiresAt > Date.now() && s.scopes.includes('health'));

    const load = async (item: LocalShare) => {
        try {
            setActive(await service<ShareRecord>('shares/' + item.serverId + '/owner', undefined, item.ownerToken));
            setSelected(item);
        } catch (error) {
            setStatus((error as Error).message);
        }
    };
    useEffect(() => {
        if (!selected) return;
        const timer = setInterval(() => void load(selected), 15000);
        return () => clearInterval(timer);
    }, [selected?.id]);

    const perform = async (task: () => Promise<void>) => {
        if (busy) return;
        setBusy(true);
        try {
            await task();
        } catch (error) {
            setStatus((error as Error).message);
        } finally {
            setBusy(false);
        }
    };

    const scopeOptions: readonly [LocalShare['scopes'][number], string][] = [
        ['devices', copyDictionary.ce161143f3ee2bc33],
        ['records', copyDictionary.c560ecf8a6465932e],
        ['checklist', copyDictionary.cc74033cb2a72d370],
        ['health', '实时健康与设备状态（血氧 / 心率 / 电量 / 坡度 / SOS，60 秒未上报自动灰显）'],
    ];

    return (
        <section className="task-panel">
            <h2>{copyDictionary.c8716bd6629c88b04}</h2>
            {activeHealthShares.length > 0 && (
                <div className="family-live-sync-pill" role="status">
                    ● 家人实时健康看护已开启（{activeHealthShares.length} 条有效授权）：血氧、电量、坡度与 SOS 变化将自动推送给家人，随时可一键撤销
                </div>
            )}
            {addresses.length > 0 && (
                <label>
                    {copyDictionary.c109e8f3bc80d2958}
                    <select value={shareBase} onChange={e => setShareBase(e.target.value)}>
                        {addresses.map(item => <option key={item.url} value={item.url}>{item.name} · {item.url}</option>)}
                    </select>
                </label>
            )}
            {['localhost', '127.0.0.1'].some(item => shareBase.includes(item)) && <p>{copyDictionary.ceba627ab8411994e}</p>}
            <p>{copyDictionary.cb8b7b50ecfeeb658}{isStudio ? copyDictionary.ca04b2a001e4df75d : copyDictionary.c3b2b91444866aa48}</p>
            {scopeOptions.map(([key, label]) => (
                <label className="switch-line" key={key}>
                    <input
                        type="checkbox"
                        checked={scopes.includes(key)}
                        onChange={e => setScopes(e.target.checked ? [...scopes, key] : scopes.filter(item => item !== key))}
                    />
                    {label}
                </label>
            ))}
            <label>
                {copyDictionary.c9c2a28e8f98fb5df}
                <select value={days} onChange={e => setDays(Number(e.target.value))}>
                    <option value={1}>{copyDictionary.c7abd0228507e36a3}</option>
                    <option value={3}>{copyDictionary.ca03ff7dac33c833f}</option>
                    <option value={7}>{copyDictionary.cfbe4336d91e5da43}</option>
                </select>
            </label>
            <label className="switch-line">
                <input type="checkbox" checked={allow} onChange={e => setAllow(e.target.checked)} />
                {copyDictionary.c6877c4f46a4e5efa}
            </label>
            <label className="switch-line">
                <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
                {copyDictionary.c7933372a009bc8e4}
            </label>
            <p>{copyDictionary.cb060fb4e5f4b0640}</p>
            <PrimaryButton
                disabled={!consent || !scopes.length || busy}
                onClick={() => void perform(async () => {
                    await prepareService();
                    const record = await service<ShareRecord>('shares', {
                        scopes,
                        days,
                        allowSuggestions: allow,
                        consent: true,
                        payload: payloadOf(snapshot, hardwareDevices, daily, emergency),
                    });
                    const item: LocalShare = {
                        id: record.id,
                        serverId: record.id,
                        ownerToken: record.ownerToken,
                        viewToken: record.viewToken,
                        expiresAt: record.expiresAt,
                        revoked: false,
                        scopes,
                        revision: record.revision,
                        url: shareBase + location.pathname + '#family/' + record.id + '/' + record.viewToken,
                    };
                    onShares([...shares, item]);
                    setSelected(item);
                    setActive(record);
                    setStatus(scopes.includes('health') ? '已生成带实时健康看护的家人只读链接，复制发给家人即可同步查看。' : copyDictionary.c9f0b82539e449a44);
                })}
            >
                {copyDictionary.c89c473b21b24a465}
            </PrimaryButton>
            {shares.filter(item => item.serverId).map(item => (
                <article className="record-row" key={item.id}>
                    <p>
                        {item.revoked ? copyDictionary.cfef96e34f77b742b : Date.now() >= item.expiresAt ? copyDictionary.cb9d8853e0ce7e6ea : copyDictionary.c1761319287e97c1a}
                        {' · '}
                        {new Date(item.expiresAt).toLocaleString('zh-CN')}
                        {item.scopes.includes('health') && !item.revoked ? ' · 含实时健康看护' : ''}
                    </p>
                    <button disabled={busy || item.revoked} onClick={() => void load(item)}>{copyDictionary.c0f8e1fd728043d6d}</button>
                    <button onClick={async () => setStatus(await copyText(item.url ?? '') ? copyDictionary.c8a132e28468c0517 : copyDictionary.cd665b7c78c04cd77)}>{copyDictionary.cfb9727ebf6dd8606}</button>
                    <button
                        disabled={busy}
                        onClick={() => void perform(async () => {
                            await service('shares/' + item.serverId + '/owner', undefined, item.ownerToken, undefined, 'DELETE');
                            onShares(shares.filter(row => row.id !== item.id));
                            if (selected?.id === item.id) {
                                setSelected(null);
                                setActive(null);
                            }
                            setStatus(copyDictionary.c6dea3ab43e825bc6);
                        })}
                    >
                        {copyDictionary.c04027cb234595160}
                    </button>
                </article>
            ))}
            {active && selected && (
                <>
                    <Content record={active} streamState="idle" />
                    {selected.scopes.includes('health') && (
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => void perform(async () => {
                                const updated = await service<ShareRecord>(
                                    'shares/' + selected.serverId + '/health',
                                    buildHealthInput(hardwareDevices, daily, emergency),
                                    selected.ownerToken,
                                );
                                setActive(updated);
                                setStatus('已将当前血氧、设备电量、坡度与求助卡实时推送给家人页面。');
                            })}
                        >
                            立刻推送一次实时健康与设备状态
                        </button>
                    )}
                    <PrimaryButton
                        disabled={busy}
                        onClick={() => void perform(async () => {
                            const updated = await service<ShareRecord>(
                                'shares/' + selected.serverId + '/owner',
                                { revision: active.revision, payload: payloadOf(snapshot, hardwareDevices, daily, emergency) },
                                selected.ownerToken,
                            );
                            setActive(updated);
                            setStatus(copyDictionary.c2a9c326b6fb13c78);
                        })}
                    >
                        {copyDictionary.c067cbec20947450f}
                    </PrimaryButton>
                    <button
                        disabled={busy}
                        onClick={() => void perform(async () => {
                            await service('shares/' + selected.serverId + '/owner', { revision: active.revision, revoke: true }, selected.ownerToken);
                            onShares(shares.map(item => item.id === selected.id ? { ...item, revoked: true } : item));
                            setActive(null);
                            setSelected(null);
                            setStatus(copyDictionary.c782ad627a1d21d57);
                        })}
                    >
                        {copyDictionary.cf51eeade1aa02c9b}
                    </button>
                    {active.proposals.map(proposal => (
                        <article key={proposal.itemId}>
                            <p>{copyDictionary.c043ec60a3d249a9e}{active.payload.checklist?.find(item => item.id === proposal.itemId)?.label} → {proposal.checked ? copyDictionary.cf28461bb49c85647 : copyDictionary.c7f750504c5bac7d8}</p>
                            <button
                                disabled={busy || !onChecklist}
                                onClick={() => void perform(async () => {
                                    const items = snapshot.checklist.map(item => item.id === proposal.itemId ? { ...item, checked: proposal.checked } : item);
                                    const updated = await service<ShareRecord>(
                                        'shares/' + selected.serverId + '/owner',
                                        { revision: active.revision, payload: { ...payloadOf(snapshot, hardwareDevices, daily, emergency), checklist: items }, acceptedIds: [proposal.itemId] },
                                        selected.ownerToken,
                                    );
                                    onChecklist?.(items);
                                    setActive(updated);
                                    setStatus(copyDictionary.cdc5139535ff9ad40);
                                })}
                            >
                                {copyDictionary.c72e420f2539d1f36}
                            </button>
                        </article>
                    ))}
                </>
            )}
            <p role="status">{status}</p>
        </section>
    );
}

export function FamilyViewer({ id, token }: {
    id: string;
    token: string;
}) {
    const [record, setRecord] = useState<ShareRecord | null>(null);
    const [status, setStatus] = useState(copyDictionary.c8b045d1e65e2ee01);
    const [streamState, setStreamState] = useState<'sse' | 'poll' | 'idle'>('idle');

    const refresh = async () => {
        try {
            const value = await service<ShareRecord>('shares/' + id, undefined, token);
            setRecord(value);
            setStatus(copyDictionary.c44ba1326869f4566);
        } catch (error) {
            setRecord(null);
            setStatus((error as Error).message);
        }
    };

    useEffect(() => {
        void refresh();
        let es: EventSource | null = null;
        let pollTimer: number | null = null;

        const startPolling = () => {
            if (pollTimer !== null) return;
            setStreamState('poll');
            pollTimer = window.setInterval(() => void refresh(), 5000);
        };

        if (typeof window !== 'undefined' && typeof EventSource !== 'undefined') {
            try {
                es = new EventSource(`/api/shares/${encodeURIComponent(id)}/stream?token=${encodeURIComponent(token)}`);
                es.addEventListener('share', ev => {
                    try {
                        const data = JSON.parse((ev as MessageEvent).data) as ShareRecord;
                        setRecord(data);
                        setStreamState('sse');
                        setStatus('已连接实时看护通道，数据将自动更新。');
                    } catch {}
                });
                es.addEventListener('health', ev => {
                    try {
                        const data = JSON.parse((ev as MessageEvent).data) as ShareRecord;
                        setRecord(data);
                        setStreamState('sse');
                        setStatus('已收到本人最新的实时健康与设备状态。');
                    } catch {}
                });
                es.addEventListener('revoked', () => {
                    setRecord(null);
                    setStreamState('idle');
                    setStatus('本人已撤销本次共享，已立即停止同步健康与设备状态。');
                    es?.close();
                });
                es.onerror = () => {
                    es?.close();
                    es = null;
                    startPolling();
                };
            } catch {
                startPolling();
            }
        } else {
            startPolling();
        }

        return () => {
            es?.close();
            if (pollTimer !== null) clearInterval(pollTimer);
        };
    }, [id, token]);

    return (
        <main className="app-shell">
            <section className="app-frame screen">
                <h1>{copyDictionary.c399dca3bf5c25cc6}</h1>
                <p>{copyDictionary.c428f3c44da8c2772}</p>
                <button onClick={() => void refresh()}>{copyDictionary.cd4f1dfe69b992741}</button>
                <p role="status">{status}</p>
                {record && (
                    <Content
                        record={record}
                        streamState={streamState}
                        onSuggest={async (itemId, checked) => {
                            try {
                                setRecord(await service<ShareRecord>('shares/' + id + '/suggest', { revision: record.revision, itemId, checked }, token));
                                setStatus(copyDictionary.cbc516a1c9f88de12);
                            } catch (error) {
                                setStatus((error as Error).message);
                            }
                        }}
                    />
                )}
                <button onClick={() => { location.hash = ''; location.reload(); }}>{copyDictionary.c6a1c265f632627ef}</button>
            </section>
        </main>
    );
}
