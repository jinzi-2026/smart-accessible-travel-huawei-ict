/**
 * Huawei Cloud ModelArts Studio (MaaS) OpenAI-Compatible Client
 * Handles text reasoning and multimodal OCR/product spec inspection
 * while preserving strict evidence-grounding guardrails.
 */
import { readHuaweiConfig } from './config.mjs'

export async function callHuaweiMaaS(
  {
    messages,
    model,
    temperature = 0.1,
    maxTokens = 1400,
    responseFormat,
    timeoutMs = 25000,
  },
  { config = readHuaweiConfig(), fetcher = fetch, signal } = {},
) {
  if (!config.maas.configured) {
    return {
      ok: false,
      provider: 'huawei-maas',
      skipped: true,
      reason: 'maas_not_configured',
    }
  }

  const endpoint = config.maas.endpoint.endsWith('/chat/completions')
    ? config.maas.endpoint
    : `${config.maas.endpoint}/chat/completions`

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  const onAbort = () => controller.abort()
  signal?.addEventListener('abort', onAbort, { once: true })

  try {
    const payload = {
      model: model || config.maas.model,
      messages,
      temperature,
      max_tokens: maxTokens,
      ...(responseFormat ? { response_format: responseFormat } : {}),
    }

    const response = await fetcher(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.maas.apiKey}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })

    if (!response.ok) {
      const detail = await response.text().catch(() => '')
      return {
        ok: false,
        provider: 'huawei-maas',
        status: response.status,
        reason: `maas_http_${response.status}`,
        detail: detail.slice(0, 300),
      }
    }

    const data = await response.json()
    const content = data?.choices?.[0]?.message?.content ?? ''
    const reasoningContent = data?.choices?.[0]?.message?.reasoning_content ?? ''
    return {
      ok: true,
      provider: 'huawei-maas',
      model: data?.model || payload.model,
      content: typeof content === 'string' ? content : JSON.stringify(content),
      reasoningContent: typeof reasoningContent === 'string' ? reasoningContent.slice(0, 800) : '',
      usage: data?.usage ?? null,
    }
  } catch (error) {
    return {
      ok: false,
      provider: 'huawei-maas',
      reason: error?.name === 'AbortError' ? 'maas_timeout' : 'maas_network_error',
      detail: String(error?.message || error).slice(0, 200),
    }
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }
}
