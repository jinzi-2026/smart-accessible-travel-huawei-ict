/**
 * Huawei ICT Dual-Track HTTP Router
 * Exposes:
 *  - GET  /api/huawei/status           (Live MaaS / AgentArts / RDS / Redis / SIS / OBS / MCP telemetry)
 *  - GET  /api/huawei/agents/scenarios (Curated competition scenarios)
 *  - POST /api/huawei/agents/run       (Execute 5-Agent + MCP workflow with Redis/RDS persistence)
 *  - POST /api/huawei/tools/:name      (OpenAPI 3.0 Custom Plugin REST wrapper for AgentArts)
 *  - POST /api/huawei/eval/run         (12-case AgentArts anti-hallucination quantitative benchmark)
 *  - POST /api/huawei/sis/tts          (Huawei Cloud SIS TTS accessibility synthesis + fallback)
 *  - POST /api/huawei/obs/export-report (Huawei Cloud OBS anonymized audit export + local mirror)
 *  - GET  /api/huawei/audits           (Recent multi-agent audit logs from Huawei RDS / mirror)
 *  - GET/POST /mcp                     (Standard MCP Streamable HTTP endpoint for AgentArts)
 */
import { handleMcpHttp } from '../../mcp-server/index.mjs'
import { executeMcpTool } from '../../mcp-server/tools.mjs'
import { publicHuaweiStatus, readHuaweiConfig } from './config.mjs'
import { createHuaweiRdsStore } from './rds-store.mjs'
import { createHuaweiRedisCache } from './redis-cache.mjs'
import { createHuaweiObsClient } from './obs-client.mjs'
import { synthesizeAccessibleSpeech } from './sis-client.mjs'
import { runHuaweiEvaluationSuite } from './eval-runner.mjs'
import { createHardwareGateway } from './hardware-gateway.mjs'
import { DEMO_SCENARIOS, runFiveAgentWorkflow } from './agent-orchestrator.mjs'

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  })
  res.end(JSON.stringify(data))
}

async function readJsonBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 2 * 1024 * 1024) throw Object.assign(new Error('请求体过大'), { status: 413 })
    chunks.push(chunk)
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim()
  if (!raw) return {}
  return JSON.parse(raw)
}

export function createHuaweiApiHandler({ config = readHuaweiConfig(), fetcher = fetch } = {}) {
  const rds = createHuaweiRdsStore(config)
  const redis = createHuaweiRedisCache(config)
  const obs = createHuaweiObsClient(config, { fetcher })
  const hardware = createHardwareGateway()

  return async function handleHuaweiApi(req, res) {
    const pathname = (req.url ?? '').split('?')[0]

    if (pathname === '/mcp') {
      return handleMcpHttp(req, res)
    }

    if (pathname === '/api/hardware/telemetry' || pathname.startsWith('/api/hardware/telemetry/')) {
      try {
        if (pathname === '/api/hardware/telemetry' && req.method === 'GET') {
          sendJson(res, 200, hardware.snapshot())
          return true
        }
        if (pathname === '/api/hardware/telemetry' && req.method === 'POST') {
          const payload = await readJsonBody(req)
          const saved = hardware.ingest(payload)
          sendJson(res, 200, { ok: true, device: saved, snapshot: hardware.snapshot() })
          return true
        }
        if (pathname.startsWith('/api/hardware/telemetry/') && req.method === 'DELETE') {
          const id = decodeURIComponent(pathname.slice('/api/hardware/telemetry/'.length))
          hardware.remove(id)
          sendJson(res, 200, { ok: true, snapshot: hardware.snapshot() })
          return true
        }
        sendJson(res, 405, { error: 'Method Not Allowed' })
        return true
      } catch (error) {
        sendJson(res, error?.status ?? 400, { error: String(error?.message || '硬件遥测请求处理失败') })
        return true
      }
    }

    if (!pathname.startsWith('/api/huawei/')) return false

    try {
      if (pathname === '/api/huawei/status' && req.method === 'GET') {
        const rdsStats = rds.stats()
        const redisStats = redis.stats()
        sendJson(
          res,
          200,
          publicHuaweiStatus(config, {
            rdsMode: rdsStats.mode,
            redisMode: redisStats.mode,
          }),
        )
        return true
      }

      if (pathname === '/api/huawei/agents/scenarios' && req.method === 'GET') {
        sendJson(res, 200, {
          scenarios: DEMO_SCENARIOS.map(({ id, title, tag, prompt }) => ({ id, title, tag, prompt })),
        })
        return true
      }

      if (pathname === '/api/huawei/agents/run' && req.method === 'POST') {
        const payload = await readJsonBody(req)
        const gwSnapshot = hardware.snapshot()
        const mergedPayload = {
          ...payload,
          hardwareDevices: Array.isArray(payload.hardwareDevices) && payload.hardwareDevices.length
            ? payload.hardwareDevices
            : gwSnapshot.devices,
        }
        const result = await runFiveAgentWorkflow(mergedPayload, { config, fetcher, rds, redis })
        sendJson(res, 200, result)
        return true
      }

      if (pathname === '/api/huawei/audits' && req.method === 'GET') {
        const audits = await rds.listRecentAudits(12)
        sendJson(res, 200, audits)
        return true
      }

      if (pathname.startsWith('/api/huawei/tools/') && req.method === 'POST') {
        const toolName = decodeURIComponent(pathname.slice('/api/huawei/tools/'.length))
        const payload = await readJsonBody(req)
        const result = executeMcpTool(toolName, payload)
        sendJson(res, 200, result)
        return true
      }

      if (pathname === '/api/huawei/eval/run' && req.method === 'POST') {
        const useCloud = (req.url ?? '').includes('cloud=1')
        const report = await runHuaweiEvaluationSuite(useCloud ? { config } : {})
        sendJson(res, 200, report)
        return true
      }

      if (pathname === '/api/huawei/sis/tts' && req.method === 'POST') {
        const payload = await readJsonBody(req)
        const speech = await synthesizeAccessibleSpeech(payload, { config, fetcher })
        sendJson(res, speech.ok ? 200 : 400, speech)
        return true
      }

      if (pathname === '/api/huawei/obs/export-report' && req.method === 'POST') {
        const payload = await readJsonBody(req)
        const exported = await obs.exportAuditReport(payload)
        sendJson(res, 200, exported)
        return true
      }

      sendJson(res, 404, { error: '未找到对应的华为云适配接口。' })
      return true
    } catch (error) {
      sendJson(res, error?.status ?? 400, {
        error: String(error?.message || '请求处理失败'),
      })
      return true
    }
  }
}

export const handleHuaweiApi = createHuaweiApiHandler()
