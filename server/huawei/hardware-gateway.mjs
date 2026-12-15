/**
 * Unified Hardware Telemetry HTTP Gateway (Ready for Huawei Cloud IoTDA, HarmonyOS, ESP32/Pi bridges)
 * Exposes in-memory latest snapshots via:
 *  - GET  /api/hardware/telemetry  (read all connected gateway hardware snapshots + evaluated alerts)
 *  - POST /api/hardware/telemetry  (push/update a hardware device packet from external IoTDA/board/webhook)
 *  - DELETE /api/hardware/telemetry/:id (disconnect/remove a gateway device)
 */

const VALID_KINDS = new Set(['smart-wheelchair', 'smart-cane', 'oxygen-oximeter'])

export function evaluateServerHardwareAlerts(devices = []) {
  const alerts = []
  for (const dev of devices) {
    if (!dev || !dev.connected) continue
    const m = dev.metrics || {}
    if (m.sosPressed) {
      alerts.push({
        code: 'HARDWARE_SOS_TRIGGERED',
        severity: 'critical',
        deviceId: dev.id,
        deviceName: dev.name,
        message: `${dev.name} 触发了物理紧急求助按键。`,
        recommendedAction: '立即亮屏大字求助卡并优先联系现场工作人员或陪同人员。',
      })
    }
    if (typeof m.batteryPct === 'number' && m.batteryPct <= 20) {
      alerts.push({
        code: 'HARDWARE_LOW_BATTERY',
        severity: m.batteryPct <= 15 ? 'critical' : 'warning',
        deviceId: dev.id,
        deviceName: dev.name,
        message: `${dev.name} 当前电量仅 ${m.batteryPct}%，存在中途断电风险。`,
        recommendedAction: '优先规划沿途充电/换电点或预留人工推行备选方案。',
      })
    }
    if (typeof m.batteryWh === 'number' && m.batteryWh > 300) {
      alerts.push({
        code: 'HARDWARE_BATTERY_OVER_300WH',
        severity: 'critical',
        deviceId: dev.id,
        deviceName: dev.name,
        message: `${dev.name} 读数 ${m.batteryWh} Wh，超过民航可拆卸单块 300 Wh 上限（IATA/FAA 2.3.2.4）。`,
        recommendedAction: '可拆卸单块超过 300 Wh 不得随客机携带，请更换原厂合规电池（单块 ≤300 Wh 或双块各 ≤160 Wh）并提前向航司书面申报。',
      })
    }
    if (typeof m.tiltDeg === 'number' && Math.abs(m.tiltDeg) >= 8) {
      alerts.push({
        code: 'HARDWARE_STEEP_SLOPE',
        severity: Math.abs(m.tiltDeg) >= 10 ? 'critical' : 'warning',
        deviceId: dev.id,
        deviceName: dev.name,
        message: `${dev.name} 实时坡度倾角 ${Number(m.tiltDeg).toFixed(1)}°（无障碍规范 ≤ 5°），存在倾覆风险。`,
        recommendedAction: '请减速驻刹并改走无障碍直梯或请求工作人员协助。',
      })
    }
    if (typeof m.obstacleCm === 'number' && m.obstacleCm <= 60) {
      alerts.push({
        code: 'HARDWARE_OBSTACLE_NEAR',
        severity: m.obstacleCm <= 40 ? 'critical' : 'warning',
        deviceId: dev.id,
        deviceName: dev.name,
        message: `${dev.name} 探测前方 ${m.obstacleCm} cm 存在近距障碍物${m.waterDetected ? '且地面湿滑' : ''}。`,
        recommendedAction: '请放慢步速，结合语音/大字提示绕行。',
      })
    }
    if (typeof m.spo2Pct === 'number' && m.spo2Pct <= 93) {
      alerts.push({
        code: 'HARDWARE_LOW_SPO2',
        severity: m.spo2Pct <= 90 ? 'critical' : 'warning',
        deviceId: dev.id,
        deviceName: dev.name,
        message: `${dev.name} 监测血氧 ${m.spo2Pct}%（偏低），请立即停止赶路休息。`,
        recommendedAction: '就近坐下休息并出示大字求助卡（不替代临床医疗诊断）。',
      })
    }
  }
  return alerts
}

export function createHardwareGateway() {
  const devices = new Map()

  return {
    ingest(payload = {}) {
      const id = String(payload.id || `iot-${Date.now()}`).slice(0, 64)
      const kind = VALID_KINDS.has(payload.kind) ? payload.kind : 'smart-wheelchair'
      const name = String(
        payload.name ||
          (kind === 'smart-cane'
            ? '网关接入盲杖'
            : kind === 'oxygen-oximeter'
              ? '网关接入血氧/制氧仪'
              : '网关接入智能轮椅'),
      ).slice(0, 80)

      const rawMetrics = payload.metrics && typeof payload.metrics === 'object' ? payload.metrics : payload
      const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)

      const snapshot = {
        id,
        name,
        kind,
        transport: String(payload.transport || 'http-gateway'),
        connected: payload.connected !== false,
        simulated: Boolean(payload.simulated),
        updatedAt: new Date().toISOString(),
        metrics: {
          ...(num(rawMetrics.batteryPct) !== undefined ? { batteryPct: num(rawMetrics.batteryPct) } : {}),
          ...(num(rawMetrics.batteryWh) !== undefined ? { batteryWh: num(rawMetrics.batteryWh) } : {}),
          ...(num(rawMetrics.widthCm) !== undefined ? { widthCm: num(rawMetrics.widthCm) } : {}),
          ...(num(rawMetrics.tiltDeg) !== undefined ? { tiltDeg: num(rawMetrics.tiltDeg) } : {}),
          ...(typeof rawMetrics.brakeLocked === 'boolean' ? { brakeLocked: rawMetrics.brakeLocked } : {}),
          ...(num(rawMetrics.obstacleCm) !== undefined ? { obstacleCm: num(rawMetrics.obstacleCm) } : {}),
          ...(typeof rawMetrics.waterDetected === 'boolean' ? { waterDetected: rawMetrics.waterDetected } : {}),
          ...(num(rawMetrics.spo2Pct) !== undefined ? { spo2Pct: num(rawMetrics.spo2Pct) } : {}),
          ...(num(rawMetrics.heartRateBpm) !== undefined ? { heartRateBpm: num(rawMetrics.heartRateBpm) } : {}),
          ...(num(rawMetrics.oxygenRemainMin) !== undefined ? { oxygenRemainMin: num(rawMetrics.oxygenRemainMin) } : {}),
          ...(typeof rawMetrics.sosPressed === 'boolean' ? { sosPressed: rawMetrics.sosPressed } : {}),
        },
      }
      devices.set(id, snapshot)
      return snapshot
    },

    remove(id) {
      return devices.delete(String(id || ''))
    },

    snapshot() {
      const list = Array.from(devices.values())
      const alerts = evaluateServerHardwareAlerts(list)
      return {
        protocol: 'smart-travel-hardware-bus.v1',
        transportsSupported: ['web-bluetooth', 'web-serial', 'http-gateway', 'huawei-iotda-webhook'],
        updatedAt: new Date().toISOString(),
        devices: list,
        alerts,
      }
    },
  }
}
