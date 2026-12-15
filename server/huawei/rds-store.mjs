/**
 * Huawei Cloud RDS (PostgreSQL) Persistence & Audit Repository
 * Automatically uses Huawei Cloud RDS when `pg` + `HUAWEI_RDS_URL` are configured,
 * and seamlessly mirrors to local NDJSON audit storage for offline/zero-key demos.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readHuaweiConfig } from './config.mjs'

const rootDir = fileURLToPath(new URL('../../', import.meta.url))
const mirrorDir = path.join(rootDir, '.huawei-data')
const auditFile = path.join(mirrorDir, 'agent-audit-runs.ndjson')

export function createHuaweiRdsStore(config = readHuaweiConfig()) {
  let poolPromise = null
  let mode = config.rds.configured ? 'huawei-rds' : 'local-ndjson-mirror'

  async function getPool() {
    if (!config.rds.configured) return null
    if (!poolPromise) {
      poolPromise = import('pg')
        .then(mod => {
          const Pool = mod.Pool || mod.default?.Pool
          if (!Pool) return null
          return new Pool(
            config.rds.url
              ? { connectionString: config.rds.url, ssl: { rejectUnauthorized: false } }
              : {
                  host: config.rds.host,
                  port: config.rds.port,
                  database: config.rds.database,
                  user: config.rds.user,
                  password: config.rds.password,
                  ssl: { rejectUnauthorized: false },
                },
          )
        })
        .catch(() => {
          mode = 'local-ndjson-mirror'
          return null
        })
    }
    return poolPromise
  }

  async function recordAgentAudit(entry) {
    const safeRecord = {
      runId: String(entry.runId || ''),
      scenarioId: String(entry.scenarioId || 'custom'),
      engine: String(entry.engine || 'local-5agent-orchestrator'),
      disabilitySummary: String(entry.disabilitySummary || ''),
      mcpCallsCount: Number(entry.mcpCallsCount || 0),
      verifierBlockedCount: Number(entry.verifierBlockedCount || 0),
      completenessRatio: String(entry.completenessRatio || ''),
      durationMs: Number(entry.durationMs || 0),
      createdAt: entry.createdAt || new Date().toISOString(),
    }

    const pool = await getPool()
    if (pool) {
      try {
        await pool.query(
          `INSERT INTO agent_audit_runs
            (run_id, scenario_id, engine, disability_summary, mcp_calls_count, verifier_blocked_count, completeness_ratio, duration_ms, created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
           ON CONFLICT (run_id) DO NOTHING`,
          [
            safeRecord.runId,
            safeRecord.scenarioId,
            safeRecord.engine,
            safeRecord.disabilitySummary,
            safeRecord.mcpCallsCount,
            safeRecord.verifierBlockedCount,
            safeRecord.completenessRatio,
            safeRecord.durationMs,
            safeRecord.createdAt,
          ],
        )
        mode = 'huawei-rds'
        return { saved: true, backend: mode, record: safeRecord }
      } catch {
        mode = 'local-ndjson-fallback'
      }
    }

    try {
      mkdirSync(mirrorDir, { recursive: true })
      appendFileSync(auditFile, JSON.stringify(safeRecord) + '\n', 'utf8')
    } catch {
      // Ignore read-only environments.
    }
    return { saved: true, backend: mode, record: safeRecord }
  }

  async function listRecentAudits(limit = 12) {
    const pool = await getPool()
    if (pool) {
      try {
        const res = await pool.query(
          `SELECT run_id AS "runId", scenario_id AS "scenarioId", engine, disability_summary AS "disabilitySummary",
                  mcp_calls_count AS "mcpCallsCount", verifier_blocked_count AS "verifierBlockedCount",
                  completeness_ratio AS "completenessRatio", duration_ms AS "durationMs", created_at AS "createdAt"
           FROM agent_audit_runs ORDER BY created_at DESC LIMIT $1`,
          [Math.min(50, Math.max(1, limit))],
        )
        mode = 'huawei-rds'
        return { backend: mode, items: res.rows }
      } catch {
        mode = 'local-ndjson-fallback'
      }
    }

    if (!existsSync(auditFile)) return { backend: mode, items: [] }
    try {
      const lines = readFileSync(auditFile, 'utf8').trim().split('\n').filter(Boolean)
      const items = lines
        .slice(-limit)
        .reverse()
        .map(line => JSON.parse(line))
      return { backend: mode, items }
    } catch {
      return { backend: mode, items: [] }
    }
  }

  function stats() {
    return {
      configured: config.rds.configured,
      mode,
      database: config.rds.database,
    }
  }

  return { recordAgentAudit, listRecentAudits, stats }
}
