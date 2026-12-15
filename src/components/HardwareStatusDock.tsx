import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icons';
import {
    connectWebBluetoothDevice,
    connectWebSerialDevice,
    createSimulatedDevice,
    evaluateHardwareAlerts,
    type HardwareAnomalyPreset,
    type HardwareDeviceKind,
    type HardwareDeviceSnapshot,
} from '../app/hardwareBus';
import '../hardware-dock.css';

interface HardwareStatusDockProps {
    devices: HardwareDeviceSnapshot[];
    onDevicesChange: (next: HardwareDeviceSnapshot[]) => void;
    onOpenAgentStudio: () => void;
    onOpenHelp: () => void;
    onOpenFamily?: () => void;
    familySyncActive?: boolean;
    compact?: boolean;
}

function formatDeviceChip(dev: HardwareDeviceSnapshot): string {
    const m = dev.metrics;
    if (dev.kind === 'smart-wheelchair') {
        const parts = ['轮椅'];
        if (m.batteryPct !== undefined) parts.push(`${m.batteryPct}%`);
        if (m.batteryWh !== undefined) parts.push(`${m.batteryWh}Wh`);
        if (m.tiltDeg !== undefined) parts.push(`${m.tiltDeg.toFixed(1)}°`);
        return parts.join(' · ');
    }
    if (dev.kind === 'smart-cane') {
        const parts = ['盲杖'];
        if (m.obstacleCm !== undefined) parts.push(`前方 ${m.obstacleCm}cm`);
        if (m.batteryPct !== undefined) parts.push(`${m.batteryPct}%`);
        return parts.join(' · ');
    }
    const parts = ['血氧仪'];
    if (m.spo2Pct !== undefined) parts.push(`SpO₂ ${m.spo2Pct}%`);
    if (m.oxygenRemainMin !== undefined) parts.push(`供氧 ${m.oxygenRemainMin}分`);
    return parts.join(' · ');
}

function transportBadge(transport: HardwareDeviceSnapshot['transport']): string {
    switch (transport) {
        case 'web-bluetooth': return 'BLE 实机';
        case 'web-serial': return '串口实机';
        case 'http-gateway': return '网关/IoTDA';
        case 'simulator': return '演示仿真';
        default: return '未连接';
    }
}

export function HardwareStatusDock({
    devices,
    onDevicesChange,
    onOpenAgentStudio,
    onOpenHelp,
    onOpenFamily,
    familySyncActive = false,
    compact = false,
}: HardwareStatusDockProps) {
    const [open, setOpen] = useState(false);
    const [statusNote, setStatusNote] = useState('');
    const serialCloserRef = useRef<(() => Promise<void>) | null>(null);

    const connected = devices.filter(d => d.connected);
    const alerts = evaluateHardwareAlerts(connected);
    const criticalAlerts = alerts.filter(a => a.severity === 'critical');
    const severityClass = criticalAlerts.length > 0
        ? 'is-critical'
        : alerts.length > 0
            ? 'is-warning'
            : connected.length > 0
                ? 'is-live'
                : 'is-idle';

    useEffect(() => {
        return () => {
            serialCloserRef.current?.().catch(() => {});
        };
    }, []);

    const upsertDevice = (dev: HardwareDeviceSnapshot) => {
        onDevicesChange([
            ...devices.filter(item => item.id !== dev.id),
            dev,
        ]);
    };

    const handleConnectBle = async () => {
        setStatusNote('正在扫描蓝牙外设（Web Bluetooth GATT）…');
        const res = await connectWebBluetoothDevice();
        setStatusNote(res.message);
        if (res.ok && res.device) upsertDevice(res.device);
    };

    const handleConnectSerial = async () => {
        setStatusNote('等待选择开发板串口（ESP32 / Hi3861 / 115200）…');
        const res = await connectWebSerialDevice((packet) => {
            upsertDevice(packet);
            setStatusNote(`已收到串口实时帧：${formatDeviceChip(packet)}`);
        });
        setStatusNote(res.message);
        if (res.ok && res.close) serialCloserRef.current = res.close;
    };

    const handleSyncGateway = async () => {
        setStatusNote('正在从本地/华为 IoTDA 网关拉取遥测…');
        try {
            const res = await fetch('/api/hardware/telemetry');
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            const gwDevices: HardwareDeviceSnapshot[] = Array.isArray(data.devices) ? data.devices : [];
            if (gwDevices.length === 0) {
                setStatusNote('网关已就绪（POST /api/hardware/telemetry），当前暂无外部硬件推送。');
                return;
            }
            const merged = [...devices.filter(d => !gwDevices.some(g => g.id === d.id)), ...gwDevices];
            onDevicesChange(merged);
            setStatusNote(`已从网关同步 ${gwDevices.length} 台外部硬件遥测。`);
        } catch {
            setStatusNote('静态离线模式未启用后端网关，可使用蓝牙/串口或演示仿真器。');
        }
    };

    const handleAttachSimulated = (kind: HardwareDeviceKind, preset: HardwareAnomalyPreset = 'normal') => {
        const sim = createSimulatedDevice(kind, preset);
        upsertDevice(sim);
        setStatusNote(`已挂载${sim.name}（${preset === 'normal' ? '正常工况' : '压力异常注入'}），将实时喂给多 Agent 哨兵。`);
    };

    const handleInjectAnomaly = (preset: HardwareAnomalyPreset) => {
        if (preset === 'normal') {
            const reset = connected.length
                ? connected.map(d => (d.simulated ? createSimulatedDevice(d.kind, 'normal') : d))
                : [createSimulatedDevice('smart-wheelchair', 'normal')];
            onDevicesChange(reset);
            setStatusNote('已恢复正常硬件遥测工况。');
            return;
        }
        if (preset === 'wheelchair-low-battery-320wh' || preset === 'wheelchair-steep-slope') {
            handleAttachSimulated('smart-wheelchair', preset);
        } else if (preset === 'cane-obstacle-near') {
            handleAttachSimulated('smart-cane', preset);
        } else if (preset === 'oximeter-low-spo2') {
            handleAttachSimulated('oxygen-oximeter', preset);
        }
    };

    const handleDisconnectAll = async () => {
        await serialCloserRef.current?.().catch(() => {});
        serialCloserRef.current = null;
        onDevicesChange([]);
        setStatusNote('已断开全部硬件通道。');
    };

    return (
        <aside
            className={`hw-dock ${severityClass}${compact ? ' is-compact' : ''}${open ? ' is-open' : ''}`}
            aria-label="统一无障碍硬件接口与实时遥测栏"
        >
            <div className="hw-dock-bar">
                <button
                    type="button"
                    className="hw-dock-summary"
                    aria-expanded={open}
                    onClick={() => setOpen(prev => !prev)}
                >
                    <i className="hw-dot" aria-hidden="true" />
                    <span className="hw-summary-text">
                        {criticalAlerts.length > 0
                            ? `硬件高危告警 · ${criticalAlerts[0].message}`
                            : connected.length > 0
                                ? connected.map(formatDeviceChip).join(' ｜ ')
                                : '硬件接口就绪 · BLE / 串口 / 网关'}
                    </span>
                </button>

                <div className="hw-dock-quick">
                    {alerts.length > 0 && (
                        <button type="button" className="hw-quick-alert" onClick={onOpenAgentStudio}>
                            哨兵重规划
                        </button>
                    )}
                    <button
                        type="button"
                        className="hw-toggle-btn"
                        aria-expanded={open}
                        onClick={() => setOpen(prev => !prev)}
                    >
                        <span>{open ? '收起' : connected.length > 0 ? `外设(${connected.length})` : '接硬件'}</span>
                        <Icon name="chevron" size={14} />
                    </button>
                </div>
            </div>

            {open && (
                <div className="hw-dock-panel">
                    <div className="hw-panel-group">
                        <small>标准硬件总线（实机接口）</small>
                        <div className="hw-btn-row">
                            <button type="button" onClick={handleConnectBle}>蓝牙 BLE</button>
                            <button type="button" onClick={handleConnectSerial}>串口 Serial</button>
                            <button type="button" onClick={handleSyncGateway}>网关 / IoTDA</button>
                        </div>
                    </div>

                    <div className="hw-panel-group">
                        <small>演示仿真与异常压力注入（Stress Lab · 直驱 Agent 哨兵）</small>
                        <div className="hw-btn-row">
                            <button type="button" onClick={() => handleAttachSimulated('smart-wheelchair')}>仿真轮椅</button>
                            <button type="button" onClick={() => handleAttachSimulated('smart-cane')}>仿真盲杖</button>
                            <button type="button" onClick={() => handleAttachSimulated('oxygen-oximeter')}>仿真血氧仪</button>
                            {connected.length > 0 && (
                                <button type="button" className="is-muted" onClick={handleDisconnectAll}>全部断开</button>
                            )}
                        </div>
                        <div className="hw-btn-row is-stress">
                            <button type="button" onClick={() => handleInjectAnomaly('wheelchair-low-battery-320wh')}>注入 14%低电+320Wh</button>
                            <button type="button" onClick={() => handleInjectAnomaly('wheelchair-steep-slope')}>注入 12.4°陡坡</button>
                            <button type="button" onClick={() => handleInjectAnomaly('cane-obstacle-near')}>注入 35cm障碍</button>
                            <button type="button" onClick={() => handleInjectAnomaly('oximeter-low-spo2')}>注入 血氧89%</button>
                            <button type="button" className="is-ok" onClick={() => handleInjectAnomaly('normal')}>恢复正常</button>
                        </div>
                    </div>

                    {connected.length > 0 && (
                        <div className="hw-device-list">
                            {connected.map(dev => (
                                <div key={dev.id} className="hw-device-card">
                                    <div>
                                        <strong>{dev.name}</strong>
                                        <span>{formatDeviceChip(dev)}</span>
                                    </div>
                                    <em>{transportBadge(dev.transport)}</em>
                                </div>
                            ))}
                        </div>
                    )}

                    {alerts.length > 0 && (
                        <div className="hw-alert-box" role="alert">
                            {alerts.map((a, idx) => (
                                <p key={`${a.code}-${idx}`}>
                                    <strong>[{a.severity === 'critical' ? '高危' : '提示'}] {a.message}</strong>
                                    <span>{a.recommendedAction}</span>
                                </p>
                            ))}
                            <div className="hw-alert-actions">
                                <button type="button" className="is-primary" onClick={onOpenAgentStudio}>
                                    唤醒多 Agent 黑板重规划
                                </button>
                                <button type="button" onClick={onOpenHelp}>
                                    亮屏大字求助卡
                                </button>
                                {onOpenFamily && (
                                    <button type="button" onClick={onOpenFamily}>
                                        {familySyncActive ? '家人看护已同步' : '授权家人实时查看'}
                                    </button>
                                )}
                            </div>
                        </div>
                    )}

                    {onOpenFamily && alerts.length === 0 && (
                        <div className="hw-panel-group">
                            <div className="hw-btn-row">
                                <button type="button" onClick={onOpenFamily}>
                                    {familySyncActive ? '● 家人实时看护同步中（管理权限）' : '家人同步看护（授权后可见）'}
                                </button>
                            </div>
                        </div>
                    )}

                    {statusNote && <p className="hw-status-note" role="status">{statusNote}</p>}
                </div>
            )}
        </aside>
    );
}
