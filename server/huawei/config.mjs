/**
 * Huawei Cloud Configuration & Live Telemetry Resolver
 * Supports both Track 1 (CodeArts + MaaS + RDS + DCS Redis) and
 * Track 2 (AgentArts + Custom MCP Server) with zero-key local fallback.
 * Automatically loads local gitignored `deploy/huawei/.env.huawei` when present.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const LOCAL_ENV_FILE = path.resolve(__dirname, '../../deploy/huawei/.env.huawei')

function loadLocalHuaweiEnvFile() {
  try {
    if (!fs.existsSync(LOCAL_ENV_FILE)) return {}
    const content = fs.readFileSync(LOCAL_ENV_FILE, 'utf8')
    const out = {}
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim()
      if (!line || line.startsWith('#')) continue
      const eq = line.indexOf('=')
      if (eq <= 0) continue
      const key = line.slice(0, eq).trim()
      const val = line.slice(eq + 1).trim().replace(/^(['"])(.*)\1$/, '$2')
      if (key) out[key] = val
    }
    return out
  } catch {
    return {}
  }
}

export function readHuaweiConfig(explicitEnv) {
  const env = explicitEnv !== undefined ? explicitEnv : { ...loadLocalHuaweiEnvFile(), ...process.env }
  const region = (env.HUAWEI_CLOUD_REGION || 'cn-north-4').trim()

  const maasEndpoint = (env.HUAWEI_MAAS_ENDPOINT || '').trim().replace(/\/+$/, '')
  const maasApiKey = (env.HUAWEI_MAAS_API_KEY || '').trim()
  const maasModel = (env.HUAWEI_MAAS_MODEL || 'DeepSeek-V3').trim()
  const maasVisionModel = (env.HUAWEI_MAAS_VISION_MODEL || 'Qwen2.5-VL-72B-Instruct').trim()

  const agentArtsEndpoint = (env.HUAWEI_AGENTARTS_ENDPOINT || '').trim().replace(/\/+$/, '')
  const agentArtsApiKey = (env.HUAWEI_AGENTARTS_API_KEY || '').trim()
  const agentArtsAppId = (env.HUAWEI_AGENTARTS_APP_ID || '').trim()

  const rdsUrl = (env.HUAWEI_RDS_URL || env.DATABASE_URL || '').trim()
  const rdsHost = (env.HUAWEI_RDS_HOST || env.PGHOST || '').trim()
  const rdsPort = Number(env.HUAWEI_RDS_PORT || env.PGPORT || 5432)
  const rdsDatabase = (env.HUAWEI_RDS_DATABASE || env.PGDATABASE || 'smart_accessible_travel').trim()
  const rdsUser = (env.HUAWEI_RDS_USER || env.PGUSER || '').trim()
  const rdsPassword = (env.HUAWEI_RDS_PASSWORD || env.PGPASSWORD || '').trim()

  const redisUrl = (env.HUAWEI_REDIS_URL || env.REDIS_URL || '').trim()
  const redisHost = (env.HUAWEI_REDIS_HOST || '').trim()
  const redisPort = Number(env.HUAWEI_REDIS_PORT || 6379)
  const redisPassword = (env.HUAWEI_REDIS_PASSWORD || '').trim()
  const redisTls = env.HUAWEI_REDIS_TLS === '1' || env.HUAWEI_REDIS_TLS === 'true' || redisUrl.startsWith('rediss://')

  const sisEndpoint = (env.HUAWEI_SIS_ENDPOINT || `https://sis-ext.${region}.myhuaweicloud.com`).trim().replace(/\/+$/, '')
  const sisProjectId = (env.HUAWEI_SIS_PROJECT_ID || '').trim()
  const sisToken = (env.HUAWEI_SIS_TOKEN || '').trim()
  const sisVoice = (env.HUAWEI_SIS_VOICE || 'chinese_xiaoyan_common').trim()

  const obsEndpoint = (env.HUAWEI_OBS_ENDPOINT || `https://obs.${region}.myhuaweicloud.com`).trim().replace(/\/+$/, '')
  const obsBucket = (env.HUAWEI_OBS_BUCKET || '').trim()
  const obsAk = (env.HUAWEI_OBS_AK || env.HW_ACCESS_KEY || '').trim()
  const obsSk = (env.HUAWEI_OBS_SK || env.HW_SECRET_KEY || '').trim()

  return {
    region,
    maas: {
      configured: Boolean(maasEndpoint && maasApiKey),
      endpoint: maasEndpoint,
      apiKey: maasApiKey,
      model: maasModel,
      visionModel: maasVisionModel,
    },
    agentArts: {
      configured: Boolean(agentArtsEndpoint && agentArtsApiKey),
      endpoint: agentArtsEndpoint,
      apiKey: agentArtsApiKey,
      appId: agentArtsAppId,
    },
    rds: {
      configured: Boolean(rdsUrl || (rdsHost && rdsUser)),
      url: rdsUrl,
      host: rdsHost,
      port: rdsPort,
      database: rdsDatabase,
      user: rdsUser,
      password: rdsPassword,
    },
    redis: {
      configured: Boolean(redisUrl || redisHost),
      url: redisUrl,
      host: redisHost,
      port: redisPort,
      password: redisPassword,
      tls: redisTls,
    },
    sis: {
      configured: Boolean(sisProjectId && sisToken),
      endpoint: sisEndpoint,
      projectId: sisProjectId,
      token: sisToken,
      voice: sisVoice,
    },
    obs: {
      configured: Boolean(obsBucket && obsAk && obsSk),
      endpoint: obsEndpoint,
      bucket: obsBucket,
      accessKey: obsAk,
      secretKey: obsSk,
    },
  }
}

export function publicHuaweiStatus(config = readHuaweiConfig(), runtime = {}) {
  return {
    edition: 'huawei-ict-dual-track',
    region: config.region,
    tracks: {
      track1: '基于华为云产品打造AI创新应用（CodeArts + MaaS + RDS + Redis）',
      track2: '基于华为云AgentArts智能体开发平台的5-Agent协同与自研MCP应用',
    },
    services: {
      maas: {
        label: '华为云 MaaS',
        configured: config.maas.configured,
        mode: config.maas.configured ? 'huawei-cloud' : 'local-deterministic-fallback',
        modeLabel: config.maas.configured ? `已连通 · ${config.maas.model}` : '待填凭证 · 本地回退',
        model: config.maas.model,
        visionModel: config.maas.visionModel,
      },
      agentArts: {
        label: '智果 AgentArts',
        configured: config.agentArts.configured,
        mode: config.agentArts.configured ? 'agentarts-cloud' : 'local-5agent-orchestrator',
        modeLabel: config.agentArts.configured ? '云端编排已连通' : '本地 5-Agent 引擎',
        appId: config.agentArts.appId || 'local-orchestrator',
      },
      rds: {
        label: '华为云 RDS',
        configured: config.rds.configured,
        mode: runtime.rdsMode || (config.rds.configured ? 'huawei-rds' : 'local-ndjson-mirror'),
        modeLabel: config.rds.configured ? 'PostgreSQL 已落库' : '本地审计镜像',
        database: config.rds.database,
      },
      redis: {
        label: 'DCS Redis',
        configured: config.redis.configured,
        mode: runtime.redisMode || (config.redis.configured ? 'huawei-dcs-redis' : 'local-ttl-cache'),
        modeLabel: config.redis.configured ? '云端缓存已连通' : '本地 TTL 缓存',
      },
      sis: {
        label: '华为云 SIS 语音',
        configured: config.sis.configured,
        mode: config.sis.configured ? 'huawei-cloud-sis' : 'web-speech-fallback',
        modeLabel: config.sis.configured ? '云端 TTS 已连通' : '本机语音 / 大字回退',
      },
      obs: {
        label: '华为云 OBS 存储',
        configured: config.obs.configured,
        mode: config.obs.configured ? 'huawei-cloud-obs' : 'local-obs-mirror',
        modeLabel: config.obs.configured ? `桶 ${config.obs.bucket}` : '本地脱敏镜像',
        bucket: config.obs.bucket || '',
      },
      mcp: {
        label: '自研无障碍安全 MCP & OpenAPI 3.0',
        configured: true,
        mode: 'active',
        modeLabel: 'JSON-RPC 2.0 + REST 插件已激活 · 5 工具 · /mcp',
        toolsCount: 5,
        endpoint: '/mcp',
      },
    },
  }
}
