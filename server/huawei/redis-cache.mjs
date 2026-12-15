/**
 * Huawei Cloud DCS Redis Cache Adapter (Zero-Dependency RESP2 Client + Local TTL Fallback)
 * Used for:
 *  1. High-frequency travel compliance plan caching
 *  2. Capability-token TTL & instant revocation for LiveHelp / FamilyShare
 *  3. Multi-agent execution audit replay cache
 */
import net from 'node:net'
import tls from 'node:tls'
import { readHuaweiConfig } from './config.mjs'

function encodeRespCommand(args) {
  const parts = [`*${args.length}\r\n`]
  for (const arg of args) {
    const str = String(arg)
    parts.push(`$${Buffer.byteLength(str, 'utf8')}\r\n${str}\r\n`)
  }
  return parts.join('')
}

function parseRedisTarget(config) {
  if (config.redis.url) {
    const parsed = new URL(config.redis.url)
    return {
      host: parsed.hostname,
      port: Number(parsed.port || 6379),
      password: decodeURIComponent(parsed.password || config.redis.password || ''),
      tls: parsed.protocol === 'rediss:' || config.redis.tls,
    }
  }
  return {
    host: config.redis.host,
    port: config.redis.port || 6379,
    password: config.redis.password || '',
    tls: config.redis.tls,
  }
}

function sendRespOnce(target, commands, timeoutMs = 2500) {
  return new Promise((resolve, reject) => {
    const socket = target.tls
      ? tls.connect({ host: target.host, port: target.port, servername: target.host })
      : net.connect({ host: target.host, port: target.port })

    let buffer = ''
    const timer = setTimeout(() => {
      socket.destroy()
      reject(new Error('redis_timeout'))
    }, timeoutMs)

    socket.on('error', err => {
      clearTimeout(timer)
      reject(err)
    })

    socket.on('connect', () => {
      const pipeline = []
      if (target.password) pipeline.push(encodeRespCommand(['AUTH', target.password]))
      for (const cmd of commands) pipeline.push(encodeRespCommand(cmd))
      pipeline.push(encodeRespCommand(['QUIT']))
      socket.write(pipeline.join(''))
    })

    socket.on('data', chunk => {
      buffer += chunk.toString('utf8')
    })

    socket.on('end', () => {
      clearTimeout(timer)
      resolve(buffer)
    })
  })
}

export function createHuaweiRedisCache(config = readHuaweiConfig()) {
  const memory = new Map()
  let lastBackendMode = config.redis.configured ? 'huawei-dcs-redis' : 'local-ttl-cache'

  const gc = () => {
    const now = Date.now()
    for (const [key, entry] of memory.entries()) {
      if (entry.expiresAt <= now) memory.delete(key)
    }
  }

  async function setJson(key, value, ttlSeconds = 600) {
    gc()
    const payload = JSON.stringify(value)
    memory.set(key, { payload, expiresAt: Date.now() + ttlSeconds * 1000 })

    if (!config.redis.configured) {
      lastBackendMode = 'local-ttl-cache'
      return { stored: true, backend: lastBackendMode }
    }
    try {
      const target = parseRedisTarget(config)
      await sendRespOnce(target, [['SET', key, payload, 'EX', String(ttlSeconds)]])
      lastBackendMode = 'huawei-dcs-redis'
      return { stored: true, backend: lastBackendMode }
    } catch {
      lastBackendMode = 'local-ttl-fallback'
      return { stored: true, backend: lastBackendMode }
    }
  }

  async function getJson(key) {
    gc()
    if (config.redis.configured) {
      try {
        const target = parseRedisTarget(config)
        const raw = await sendRespOnce(target, [['GET', key]])
        const lines = raw.split('\r\n')
        const idx = lines.findIndex(line => line.startsWith('$') && line !== '$-1')
        if (idx >= 0 && lines[idx + 1]) {
          lastBackendMode = 'huawei-dcs-redis'
          return JSON.parse(lines[idx + 1])
        }
      } catch {
        lastBackendMode = 'local-ttl-fallback'
      }
    }
    const local = memory.get(key)
    if (!local || local.expiresAt <= Date.now()) return null
    try {
      return JSON.parse(local.payload)
    } catch {
      return null
    }
  }

  async function del(key) {
    memory.delete(key)
    if (!config.redis.configured) return { deleted: true, backend: 'local-ttl-cache' }
    try {
      const target = parseRedisTarget(config)
      await sendRespOnce(target, [['DEL', key]])
      lastBackendMode = 'huawei-dcs-redis'
      return { deleted: true, backend: lastBackendMode }
    } catch {
      lastBackendMode = 'local-ttl-fallback'
      return { deleted: true, backend: lastBackendMode }
    }
  }

  function stats() {
    gc()
    return {
      configured: config.redis.configured,
      mode: lastBackendMode,
      cachedKeys: memory.size,
    }
  }

  return { setJson, getJson, del, stats }
}
