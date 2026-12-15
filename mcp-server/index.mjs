/**
 * Smart Accessible Travel · Standard MCP Server (JSON-RPC 2.0)
 * Supports BOTH:
 *  - STDIO transport: `node mcp-server/index.mjs` (for Huawei CodeArts / local MCP hosts)
 *  - Streamable HTTP transport: mounted at `/mcp` (for Huawei Cloud AgentArts remote MCP integration)
 */
import readline from 'node:readline'
import { fileURLToPath } from 'node:url'
import { MCP_TOOLS, executeMcpTool } from './tools.mjs'

const SERVER_INFO = {
  name: 'smart-accessible-travel-mcp',
  version: '1.0.0-huawei-ict',
  protocolVersion: '2025-03-26',
}

export function handleMcpJsonRpc(payload) {
  if (!payload || typeof payload !== 'object' || payload.jsonrpc !== '2.0') {
    return {
      jsonrpc: '2.0',
      id: payload?.id ?? null,
      error: { code: -32600, message: 'Invalid JSON-RPC 2.0 request' },
    }
  }

  const { id, method, params } = payload
  try {
    if (method === 'initialize') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: SERVER_INFO.protocolVersion,
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: SERVER_INFO.name, version: SERVER_INFO.version },
        },
      }
    }

    if (method === 'notifications/initialized' || method === 'ping') {
      return id !== undefined ? { jsonrpc: '2.0', id, result: {} } : null
    }

    if (method === 'tools/list') {
      return {
        jsonrpc: '2.0',
        id,
        result: { tools: MCP_TOOLS },
      }
    }

    if (method === 'tools/call') {
      const toolName = params?.name
      const toolArgs = params?.arguments ?? {}
      const output = executeMcpTool(toolName, toolArgs)
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
          structuredContent: output,
          isError: false,
        },
      }
    }

    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    }
  } catch (error) {
    return {
      jsonrpc: '2.0',
      id,
      error: {
        code: typeof error?.code === 'number' ? error.code : -32000,
        message: String(error?.message || error),
      },
    }
  }
}

export async function handleMcpHttp(req, res) {
  const pathname = (req.url ?? '').split('?')[0]
  if (pathname !== '/mcp') return false

  if (req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(
      JSON.stringify({
        server: SERVER_INFO,
        transport: 'streamable-http',
        tools: MCP_TOOLS.map(t => ({ name: t.name, description: t.description })),
      }),
    )
    return true
  }

  if (req.method !== 'POST') {
    res.writeHead(405, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ error: 'Method not allowed; use GET for manifest or POST for JSON-RPC 2.0' }))
    return true
  }

  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  let payload
  try {
    payload = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }))
    return true
  }

  const response = handleMcpJsonRpc(payload)
  if (!response) {
    res.writeHead(204)
    res.end()
    return true
  }
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(response))
  return true
}

// Run as STDIO MCP server when invoked directly (`node mcp-server/index.mjs`)
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity })
  rl.on('line', line => {
    const trimmed = line.trim()
    if (!trimmed) return
    try {
      const msg = JSON.parse(trimmed)
      const reply = handleMcpJsonRpc(msg)
      if (reply) process.stdout.write(JSON.stringify(reply) + '\n')
    } catch {
      process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }) + '\n')
    }
  })
}
