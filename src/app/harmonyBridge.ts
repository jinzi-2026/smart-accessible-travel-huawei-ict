/**
 * HarmonyOS ArkWeb / OpenHarmony Accessibility Runtime Bridge
 * Detects HarmonyOS ArkWeb container cleanly and bridges:
 *  - Mechanical Astrolabe detent haptic feedback (vibration / native tick)
 *  - HarmonyOS native TTS / screen-reader announcement
 *  - Meta-Service FormExtension card state sync (2x2 SOS card & 2x4 travel checklist card)
 * Safely degrades to standard Web APIs in desktop/mobile browsers.
 */

interface HarmonyNativeBridge {
  vibrateTick?: (intensity?: 'light' | 'medium') => void
  speak?: (text: string, rate?: number) => boolean
  syncMetaCard?: (payloadJson: string) => void
  getCapabilities?: () => { platform?: string; screenReader?: boolean }
}

declare global {
  interface Window {
    harmonyAccessibleBridge?: HarmonyNativeBridge
  }
}

export interface HarmonyEnvironment {
  isHarmonyOS: boolean
  hasNativeBridge: boolean
  platformLabel: string
}

export function detectHarmonyEnvironment(): HarmonyEnvironment {
  if (typeof window === 'undefined') {
    return { isHarmonyOS: false, hasNativeBridge: false, platformLabel: 'Server' }
  }
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
  const hasNativeBridge = Boolean(window.harmonyAccessibleBridge)
  const isHarmonyOS = hasNativeBridge || /OpenHarmony|HarmonyOS|ArkWeb/i.test(ua)
  return {
    isHarmonyOS,
    hasNativeBridge,
    platformLabel: hasNativeBridge
      ? 'HarmonyOS 原生'
      : isHarmonyOS
        ? 'HarmonyOS'
        : '鸿蒙就绪',
  }
}

export function triggerMechanicalDetentHaptic(intensity: 'light' | 'medium' = 'light'): void {
  if (typeof window === 'undefined') return
  try {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    if (window.harmonyAccessibleBridge?.vibrateTick) {
      window.harmonyAccessibleBridge.vibrateTick(intensity)
      return
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(intensity === 'medium' ? 14 : 7)
    }
  } catch {
    // Haptics are strictly progressive enhancement; never interrupt navigation.
  }
}

export function speakViaHarmonyOrWeb(text: string): 'harmony-bridge' | 'web-speech' | 'text-only' {
  const clean = text.trim()
  if (!clean || typeof window === 'undefined') return 'text-only'
  try {
    if (window.harmonyAccessibleBridge?.speak?.(clean, 0.92)) {
      return 'harmony-bridge'
    }
    if ('speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined') {
      window.speechSynthesis.cancel()
      const utter = new SpeechSynthesisUtterance(clean)
      utter.lang = 'zh-CN'
      utter.rate = 0.92
      window.speechSynthesis.speak(utter)
      return 'web-speech'
    }
  } catch {
    // Fall back to visual text display cleanly.
  }
  return 'text-only'
}

export function syncHarmonyMetaCard(summary: {
  cardType: 'sos-signboard' | 'travel-checklist'
  title: string
  detail: string
  routeHash: string
}): boolean {
  if (typeof window === 'undefined') return false
  try {
    if (window.harmonyAccessibleBridge?.syncMetaCard) {
      window.harmonyAccessibleBridge.syncMetaCard(JSON.stringify(summary))
      return true
    }
  } catch {
    // Ignore when outside HarmonyOS ArkWeb host.
  }
  return false
}
