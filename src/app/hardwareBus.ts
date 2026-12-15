/**
 * Unified Assistive Hardware Telemetry Bus
 * Standardizes real physical device transports (Web Bluetooth GATT, Web Serial JSON lines,
 * HTTP/WebSocket IoTDA gateway) and built-in high-fidelity simulation profiles so all app screens
 * and Multi-Agent Blackboard nodes share one consistent hardware truth.
 */

export type HardwareDeviceKind = 'smart-wheelchair' | 'smart-cane' | 'oxygen-oximeter';
export type HardwareTransport = 'none' | 'web-bluetooth' | 'web-serial' | 'http-gateway' | 'simulator';
export type HardwareAlertSeverity = 'info' | 'warning' | 'critical';

export interface HardwareAlert {
  code: string;
  severity: HardwareAlertSeverity;
  deviceId: string;
  deviceName: string;
  message: string;
  recommendedAction: string;
}

export interface HardwareMetrics {
  batteryPct?: number;
  batteryWh?: number;
  widthCm?: number;
  tiltDeg?: number;
  brakeLocked?: boolean;
  obstacleCm?: number;
  waterDetected?: boolean;
  spo2Pct?: number;
  heartRateBpm?: number;
  oxygenRemainMin?: number;
  sosPressed?: boolean;
}

export interface HardwareDeviceSnapshot {
  id: string;
  name: string;
  kind: HardwareDeviceKind;
  transport: HardwareTransport;
  connected: boolean;
  simulated: boolean;
  updatedAt: string;
  metrics: HardwareMetrics;
}

export interface HardwareBusState {
  devices: HardwareDeviceSnapshot[];
  alerts: HardwareAlert[];
  lastEventNote: string;
}

export type HardwareAnomalyPreset =
  | 'normal'
  | 'wheelchair-low-battery-320wh'
  | 'wheelchair-steep-slope'
  | 'cane-obstacle-near'
  | 'oximeter-low-spo2';

export function evaluateHardwareAlerts(devices: HardwareDeviceSnapshot[]): HardwareAlert[] {
  const alerts: HardwareAlert[] = [];
  for (const dev of devices) {
    if (!dev.connected) continue;
    const m = dev.metrics;

    if (m.sosPressed) {
      alerts.push({
        code: 'HARDWARE_SOS_TRIGGERED',
        severity: 'critical',
        deviceId: dev.id,
        deviceName: dev.name,
        message: `${dev.name} 触发了物理紧急求助按键。`,
        recommendedAction: '立即亮屏大字求助卡并优先联系车站/陪同人员。',
      });
    }

    if (typeof m.batteryPct === 'number' && m.batteryPct <= 20) {
      alerts.push({
        code: 'HARDWARE_LOW_BATTERY',
        severity: m.batteryPct <= 15 ? 'critical' : 'warning',
        deviceId: dev.id,
        deviceName: dev.name,
        message: `${dev.name} 当前电量仅 ${m.batteryPct}%，存在中途断电风险。`,
        recommendedAction: '请优先规划就近充电点或预留人工推行/备选接驳方案。',
      });
    }

    if (typeof m.batteryWh === 'number' && m.batteryWh > 300) {
      alerts.push({
        code: 'HARDWARE_BATTERY_OVER_300WH',
        severity: 'critical',
        deviceId: dev.id,
        deviceName: dev.name,
        message: `${dev.name} 读数 ${m.batteryWh} Wh，超过民航可拆卸单块 300 Wh 上限。`,
        recommendedAction: '依据 IATA/FAA 规定，可拆卸单块 >300 Wh 不得随客机携带，请更换原厂合规电池（单块 ≤300 Wh 或双块各 ≤160 Wh）并提前向航司申报。',
      });
    }

    if (typeof m.tiltDeg === 'number' && Math.abs(m.tiltDeg) >= 8) {
      alerts.push({
        code: 'HARDWARE_STEEP_SLOPE',
        severity: Math.abs(m.tiltDeg) >= 10 ? 'critical' : 'warning',
        deviceId: dev.id,
        deviceName: dev.name,
        message: `${dev.name} 实时坡度倾角 ${m.tiltDeg.toFixed(1)}°（无障碍推荐坡度 ≤ 5°），存在侧翻/后倾风险。`,
        recommendedAction: '请减速锁刹并请求工作人员引导改走无障碍直梯或缓坡。',
      });
    }

    if (typeof m.obstacleCm === 'number' && m.obstacleCm <= 60) {
      alerts.push({
        code: 'HARDWARE_OBSTACLE_NEAR',
        severity: m.obstacleCm <= 40 ? 'critical' : 'warning',
        deviceId: dev.id,
        deviceName: dev.name,
        message: `${dev.name} 探测前方 ${m.obstacleCm} cm 存在近距障碍物${m.waterDetected ? '且地面湿滑' : ''}。`,
        recommendedAction: '请放慢步速，配合大字/语音引导确认绕行通道。',
      });
    }

    if (typeof m.spo2Pct === 'number' && m.spo2Pct <= 93) {
      alerts.push({
        code: 'HARDWARE_LOW_SPO2',
        severity: m.spo2Pct <= 90 ? 'critical' : 'warning',
        deviceId: dev.id,
        deviceName: dev.name,
        message: `${dev.name} 监测血氧饱和度 ${m.spo2Pct}%（偏低），请勿强行赶路。`,
        recommendedAction: '立即就近坐下休息并亮出大字求助卡（注意：本提示不替代医疗诊断）。',
      });
    }
  }
  return alerts;
}

export function createSimulatedDevice(
  kind: HardwareDeviceKind,
  preset: HardwareAnomalyPreset = 'normal',
): HardwareDeviceSnapshot {
  const now = new Date().toISOString();
  if (kind === 'smart-wheelchair') {
    const lowBat = preset === 'wheelchair-low-battery-320wh';
    const steep = preset === 'wheelchair-steep-slope';
    return {
      id: 'sim-wheelchair-01',
      name: '智能电动轮椅 BMS+IMU',
      kind,
      transport: 'simulator',
      connected: true,
      simulated: true,
      updatedAt: now,
      metrics: {
        batteryPct: lowBat ? 14 : 84,
        batteryWh: lowBat ? 320 : 240,
        widthCm: 65,
        tiltDeg: steep ? 12.4 : 1.8,
        brakeLocked: false,
      },
    };
  }
  if (kind === 'smart-cane') {
    const near = preset === 'cane-obstacle-near';
    return {
      id: 'sim-cane-01',
      name: '智能超声避障盲杖',
      kind,
      transport: 'simulator',
      connected: true,
      simulated: true,
      updatedAt: now,
      metrics: {
        batteryPct: 79,
        obstacleCm: near ? 35 : 185,
        waterDetected: near,
      },
    };
  }
  const lowSpo2 = preset === 'oximeter-low-spo2';
  return {
    id: 'sim-oximeter-01',
    name: '便携血氧 / 供氧监测仪',
    kind: 'oxygen-oximeter',
    transport: 'simulator',
    connected: true,
    simulated: true,
    updatedAt: now,
    metrics: {
      batteryPct: 91,
      spo2Pct: lowSpo2 ? 89 : 98,
      heartRateBpm: lowSpo2 ? 108 : 74,
      oxygenRemainMin: lowSpo2 ? 25 : 140,
    },
  };
}

export function summarizeHardwareForAgents(devices: HardwareDeviceSnapshot[]) {
  const connected = devices.filter(d => d.connected);
  const alerts = evaluateHardwareAlerts(connected);
  return {
    connectedCount: connected.length,
    alertsCount: alerts.length,
    criticalCount: alerts.filter(a => a.severity === 'critical').length,
    devices: connected.map(d => ({
      id: d.id,
      name: d.name,
      kind: d.kind,
      transport: d.transport,
      simulated: d.simulated,
      metrics: d.metrics,
      updatedAt: d.updatedAt,
    })),
    alerts,
  };
}

/** Real Web Bluetooth GATT Battery Service connection (progressive enhancement in Chrome/Edge) */
export async function connectWebBluetoothDevice(): Promise<{
  ok: boolean;
  device?: HardwareDeviceSnapshot;
  message: string;
}> {
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { bluetooth?: { requestDevice: (opts: unknown) => Promise<{ id?: string; name?: string; gatt?: { connect: () => Promise<{ getPrimaryService: (s: string) => Promise<{ getCharacteristic: (c: string) => Promise<{ readValue: () => Promise<DataView> }> }> }> } }> } }) : undefined;
  if (!nav?.bluetooth) {
    return {
      ok: false,
      message: '当前浏览器未开启 Web Bluetooth（请使用桌面版 Edge / Chrome 或改用下方串口/网关/仿真设备）。',
    };
  }
  try {
    const btDev = await nav.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: ['battery_service'],
    });
    let batteryPct: number | undefined;
    try {
      const server = await btDev.gatt?.connect();
      const service = await server?.getPrimaryService('battery_service');
      const char = await service?.getCharacteristic('battery_level');
      const dv = await char?.readValue();
      if (dv && dv.byteLength > 0) batteryPct = dv.getUint8(0);
    } catch {
      // Paired BLE device may not expose standard 0x180F battery service; still register live connection.
    }
    const name = btDev.name || '蓝牙无障碍外设';
    const kind: HardwareDeviceKind = /cane|盲杖/i.test(name)
      ? 'smart-cane'
      : /oxy|血氧|制氧/i.test(name)
        ? 'oxygen-oximeter'
        : 'smart-wheelchair';
    return {
      ok: true,
      device: {
        id: `ble-${btDev.id || Date.now()}`,
        name,
        kind,
        transport: 'web-bluetooth',
        connected: true,
        simulated: false,
        updatedAt: new Date().toISOString(),
        metrics: { ...(batteryPct !== undefined ? { batteryPct } : {}) },
      },
      message: `已通过 Web Bluetooth 连接实机「${name}」${batteryPct !== undefined ? `（电量 ${batteryPct}%）` : ''}。`,
    };
  } catch (err) {
    return {
      ok: false,
      message: `未完成蓝牙配对：${String((err as Error)?.message || '已取消选择')}。`,
    };
  }
}

/** Real Web Serial JSON-line telemetry connection for ESP32 / STM32 / Hi3861 / NearLink dev boards */
export async function connectWebSerialDevice(
  onPacket: (device: HardwareDeviceSnapshot) => void,
): Promise<{ ok: boolean; close?: () => Promise<void>; message: string }> {
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { serial?: { requestPort: () => Promise<{ open: (opts: { baudRate: number }) => Promise<void>; readable?: ReadableStream<Uint8Array>; close: () => Promise<void> }> } }) : undefined;
  if (!nav?.serial) {
    return {
      ok: false,
      message: '当前浏览器不支持 Web Serial 串口接入（请使用桌面版 Edge / Chrome 或使用 HTTP 硬件网关）。',
    };
  }
  try {
    const port = await nav.serial.requestPort();
    await port.open({ baudRate: 115200 });
    let closed = false;
    const decoder = new TextDecoderStream();
    const pipePromise = port.readable?.pipeTo(decoder.writable as unknown as WritableStream<Uint8Array>).catch(() => {});
    const reader = decoder.readable.getReader();

    (async () => {
      let buffer = '';
      while (!closed) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value || '';
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? '';
        for (const raw of lines) {
          const trimmed = raw.trim();
          if (!trimmed.startsWith('{')) continue;
          try {
            const parsed = JSON.parse(trimmed) as {
              id?: string;
              name?: string;
              kind?: HardwareDeviceKind;
              metrics?: HardwareMetrics;
            } & HardwareMetrics;
            const kind: HardwareDeviceKind = parsed.kind || 'smart-wheelchair';
            onPacket({
              id: parsed.id || 'serial-board-01',
              name: parsed.name || '串口开发板 (Hi3861/ESP32)',
              kind,
              transport: 'web-serial',
              connected: true,
              simulated: false,
              updatedAt: new Date().toISOString(),
              metrics: parsed.metrics || {
                batteryPct: parsed.batteryPct,
                batteryWh: parsed.batteryWh,
                tiltDeg: parsed.tiltDeg,
                obstacleCm: parsed.obstacleCm,
                spo2Pct: parsed.spo2Pct,
                sosPressed: parsed.sosPressed,
              },
            });
          } catch {
            // Ignore partial/non-JSON serial diagnostic lines.
          }
        }
      }
    })().catch(() => {});

    return {
      ok: true,
      close: async () => {
        closed = true;
        await reader.cancel().catch(() => {});
        await pipePromise;
        await port.close().catch(() => {});
      },
      message: '已打开 115200 波特率串口通道，等待开发板推送 JSON 遥测行。',
    };
  } catch (err) {
    return {
      ok: false,
      message: `未完成串口连接：${String((err as Error)?.message || '已取消选择')}。`,
    };
  }
}
