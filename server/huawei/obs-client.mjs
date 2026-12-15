/**
 * Huawei Cloud OBS (Object Storage Service) Anonymized Artifact Exporter
 * Persists privacy-stripped 5-Agent audit reports & offline checklists to Huawei Cloud OBS
 * using native OBS HMAC-SHA1 signing when configured, or writes to local `.huawei-data/obs-mirror/`.
 */
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { readHuaweiConfig } from './config.mjs'

const MIRROR_DIR = path.resolve(process.cwd(), '.huawei-data', 'obs-mirror')

function buildObsAuthorization({ method, contentType, dateHeader, bucket, objectKey, ak, sk }) {
  const canonicalResource = `/${bucket}/${objectKey}`
  const stringToSign = `${method}\n\n${contentType}\n${dateHeader}\n${canonicalResource}`
  const signature = crypto.createHmac('sha1', sk).update(stringToSign, 'utf8').digest('base64')
  return `OBS ${ak}:${signature}`
}

export function sanitizeAuditReport(payload = {}) {
  return {
    schema: 'smart-accessible-travel.huawei-audit-report.v1',
    exportedAt: new Date().toISOString(),
    privacyStatement: '不含姓名、手机号、证件号或未授权个人健康证明；仅保留无障碍合规审计摘要与安全守门记录。',
    runId: String(payload.runId || 'unknown'),
    scenarioId: String(payload.scenarioId || 'custom'),
    engine: String(payload.engine || 'local-5agent-mcp-orchestrator'),
    metrics: payload.metrics || {},
    executiveSummary: String(payload.executiveSummary || '').slice(0, 600),
    doorFit: payload.actionableArtifacts?.doorFit || null,
    blockedAlerts: Array.isArray(payload.actionableArtifacts?.blockedAlerts)
      ? payload.actionableArtifacts.blockedAlerts
      : [],
    steps: Array.isArray(payload.steps)
      ? payload.steps.map(s => ({
          step: s.step,
          agentId: s.agentId,
          mcpTool: s.mcpTool,
          status: s.status,
          kbDoc: s.kbDoc || null,
          summary: s.summary,
          durationMs: s.durationMs,
        }))
      : [],
  }
}

export function createHuaweiObsClient(config = readHuaweiConfig(), { fetcher = fetch } = {}) {
  async function writeLocalMirror(objectKey, bodyText) {
    const safeFile = objectKey.replace(/[^a-zA-Z0-9._/-]/g, '_')
    const fullPath = path.join(MIRROR_DIR, safeFile)
    await fs.mkdir(path.dirname(fullPath), { recursive: true })
    await fs.writeFile(fullPath, bodyText, 'utf8')
    return fullPath
  }

  return {
    async exportAuditReport(runResult) {
      const sanitized = sanitizeAuditReport(runResult)
      const bodyText = JSON.stringify(sanitized, null, 2)
      const safeRunId = sanitized.runId.replace(/[^a-zA-Z0-9_-]/g, '') || 'run'
      const objectKey = `audits/${safeRunId}-${Date.now()}.json`

      const localPath = await writeLocalMirror(objectKey, bodyText)

      if (!config.obs.configured) {
        return {
          ok: true,
          backend: 'local-obs-mirror',
          objectKey,
          localPath,
          bytes: Buffer.byteLength(bodyText, 'utf8'),
          note: '未配置华为云 OBS 凭证，脱敏审计报告已保存至本地镜像目录 .huawei-data/obs-mirror/。',
        }
      }

      const dateHeader = new Date().toUTCString()
      const contentType = 'application/json; charset=utf-8'
      const auth = buildObsAuthorization({
        method: 'PUT',
        contentType,
        dateHeader,
        bucket: config.obs.bucket,
        objectKey,
        ak: config.obs.accessKey,
        sk: config.obs.secretKey,
      })

      const hostBase = config.obs.endpoint.replace(/^https?:\/\//, '').replace(/\/+$/, '')
      const url = `https://${config.obs.bucket}.${hostBase}/${objectKey}`

      try {
        const res = await fetcher(url, {
          method: 'PUT',
          headers: {
            Date: dateHeader,
            'Content-Type': contentType,
            Authorization: auth,
          },
          body: bodyText,
          signal: AbortSignal.timeout(10000),
        })
        if (!res.ok) {
          return {
            ok: true,
            backend: 'local-obs-mirror',
            objectKey,
            localPath,
            warning: `华为云 OBS 上传返回 HTTP ${res.status}，已保留本地镜像备份。`,
          }
        }
        return {
          ok: true,
          backend: 'huawei-cloud-obs',
          bucket: config.obs.bucket,
          objectKey,
          bytes: Buffer.byteLength(bodyText, 'utf8'),
        }
      } catch (err) {
        return {
          ok: true,
          backend: 'local-obs-mirror',
          objectKey,
          localPath,
          warning: `华为云 OBS 网络异常（${String(err?.message || err)}），已保留本地镜像备份。`,
        }
      }
    },
  }
}
