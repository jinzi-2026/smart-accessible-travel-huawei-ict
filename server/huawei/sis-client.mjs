/**
 * Huawei Cloud SIS (Speech Interaction Service) Accessibility TTS Adapter
 * Designed for visually impaired & elderly users: calls Huawei Cloud SIS
 * /v1/{project_id}/tts when IAM Token credentials are configured, and
 * honestly falls back to browser Web Speech API + high-contrast text display.
 */
import { readHuaweiConfig } from './config.mjs'

export async function synthesizeAccessibleSpeech(
  { text, speed = -120, property = 'chinese_xiaoyan_common' } = {},
  { config = readHuaweiConfig(), fetcher = fetch } = {},
) {
  const cleanText = String(text || '').trim().slice(0, 480)
  if (!cleanText) {
    return { ok: false, configured: config.sis.configured, backend: 'invalid', error: '朗读文本不能为空。' }
  }

  if (!config.sis.configured) {
    return {
      ok: true,
      configured: false,
      backend: 'web-speech-fallback',
      text: cleanText,
      note: '当前未配置华为云 SIS 凭证，已由前端自动切换为本机中文语音朗读 + 高对比度大字回退。',
    }
  }

  const url = `${config.sis.endpoint}/v1/${encodeURIComponent(config.sis.projectId)}/tts`
  try {
    const response = await fetcher(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Auth-Token': config.sis.token,
      },
      body: JSON.stringify({
        text: cleanText,
        config: {
          audio_format: 'mp3',
          sample_rate: '16000',
          property: config.sis.voice || property,
          speed: Number.isFinite(Number(speed)) ? Math.max(-500, Math.min(500, Number(speed))) : -120,
          pitch: 0,
          volume: 60,
        },
      }),
      signal: AbortSignal.timeout(12000),
    })

    if (!response.ok) {
      return {
        ok: true,
        configured: true,
        backend: 'web-speech-fallback',
        text: cleanText,
        warning: `华为云 SIS 返回 HTTP ${response.status}，已自动回退本机朗读。`,
      }
    }

    const data = await response.json()
    const audioBase64 = data?.result?.data || ''
    if (!audioBase64) {
      return {
        ok: true,
        configured: true,
        backend: 'web-speech-fallback',
        text: cleanText,
        warning: '华为云 SIS 未返回音频流，已自动回退本机朗读。',
      }
    }

    return {
      ok: true,
      configured: true,
      backend: 'huawei-cloud-sis',
      mimeType: 'audio/mpeg',
      audioBase64,
      text: cleanText,
      traceId: data?.trace_id || '',
    }
  } catch (err) {
    return {
      ok: true,
      configured: true,
      backend: 'web-speech-fallback',
      text: cleanText,
      warning: `华为云 SIS 网络异常（${String(err?.message || err)}），已安全降级为本机朗读。`,
    }
  }
}
