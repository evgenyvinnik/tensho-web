/**
 * The App Clip runs the same game without its music (see the clip's
 * "Copy web layer" build phase). At natural stops it shows Apple's banner
 * for installing the full game: when the first Tea House opens and when a
 * run ends. Loaded only by the native build (see main.tsx).
 */
import { registerPlugin } from '@capacitor/core'
import { eventBus } from '../game/EventBus'

const AppClip = registerPlugin<{ showFullApp(): Promise<{ shown: boolean }> }>(
  'AppClip'
)

export function startAppClip(): void {
  const offer = () => {
    AppClip.showFullApp().catch((error: unknown) =>
      console.warn('Full game offer unavailable', error)
    )
  }
  let offeredInShop = false
  eventBus.on('shopEntered', () => {
    if (offeredInShop) return
    offeredInShop = true
    offer()
  })
  eventBus.on('runEnd', offer)
}
