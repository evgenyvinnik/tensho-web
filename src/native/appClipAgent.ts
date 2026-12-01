import { IS_NATIVE_APP } from './nativeStorage'

/** The App Clip appends this to its user agent (TenshoBridgeViewController). */
const CLIP_AGENT = 'TenshoAppClip'

export function isAppClipAgent(userAgent: string): boolean {
  return userAgent.includes(CLIP_AGENT)
}

/** True in the iOS App Clip, which ships the game without its music. */
export const IS_APP_CLIP =
  IS_NATIVE_APP &&
  typeof navigator !== 'undefined' &&
  isAppClipAgent(navigator.userAgent)
