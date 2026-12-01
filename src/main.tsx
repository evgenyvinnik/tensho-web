// Keep first: in the iOS app it reads localStorage before any store does.
import { IS_NATIVE_APP, nativeStorageReady } from './native/nativeStorage'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerUpdates } from './pwa/registerUpdates'
import { registerReloadGuard } from './pwa/reloadGuards'
import {
  isOutsideRunPath,
  setUpdateBoundary,
  useUpdateStore,
} from './pwa/updateStore'
import './index.css'
import { i18nReady } from './i18n' // Initialize i18next
import App from './App.tsx'
import { AppErrorBoundary } from './components/ui/ErrorBoundary'
import { initializeMetaProgressionBridge } from './game/MetaProgressionBridge'
import { initializeClassicPersistence } from './game/classicPersistenceApp'
import { installFloraRevealQueue } from './game/floraRevealQueue'
import { installDecreeRevealQueue } from './game/decreeRevealQueue'
import { installOrbRevealQueue } from './game/orbRevealQueue'
import { nativePlatform } from './native/nativePlatform'
import { IS_APP_CLIP } from './native/appClipAgent'

// Install persisted Archive, lifetime progression, and achievement tracking
// before any run can emit gameplay events.
initializeMetaProgressionBridge()
installFloraRevealQueue()
installDecreeRevealQueue()
installOrbRevealQueue()
const persistence = initializeClassicPersistence()
registerReloadGuard(
  'classic',
  () => !persistence.hasLocalRun || persistence.retrySave()
)

// Updates apply themselves, but only outside a run: never during a hand, a
// scoring reveal, a pack choice or a purchase. Route changes (see the router)
// and backgrounding the tab are the moments an update is retried.
setUpdateBoundary(() => isOutsideRunPath(window.location.pathname))
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden')
    void useUpdateStore.getState().attempt()
})

// The apps behave like a native game: no text selection or callouts. The
// value names the platform for styles that differ, such as the iPhone's top.
if (IS_NATIVE_APP) document.documentElement.dataset.nativeApp = nativePlatform()

// Register service worker for PWA. The apps update through their stores.
if (import.meta.env.PROD && !IS_NATIVE_APP && 'serviceWorker' in navigator) {
  void registerUpdates(
    navigator.serviceWorker,
    import.meta.env.BASE_URL,
    useUpdateStore.getState().announce
  ).catch((error) => console.warn('Offline installation unavailable', error))
}

// Only English is bundled up front; the detected language is fetched first so
// the interface does not render once in English and then again translated.
// The apps first restore saves the OS may have cleared.
void nativeStorageReady
  .then(() => i18nReady)
  .finally(() => {
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <AppErrorBoundary>
          <App />
        </AppErrorBoundary>
      </StrictMode>
    )
  })

// The mode check is spelled out (not IS_NATIVE_APP) so the web build drops
// this import before it splits chunks.
if (import.meta.env.MODE === 'native') {
  // Android's Back button closes what is open, else leaves the game.
  void import('./native/androidBack')
    .then(({ handleBackButton }) => handleBackButton())
    .catch((error: unknown) => console.warn('Back button unavailable', error))
  // The iPhone and iPad app has Game Center. The App Clip cannot use it, so
  // it offers the full game instead.
  if (nativePlatform() === 'ios')
    void (
      IS_APP_CLIP
        ? import('./native/appClip').then(({ startAppClip }) => startAppClip())
        : import('./native/gameCenter').then(({ startGameCenter }) =>
            startGameCenter()
          )
    ).catch((error: unknown) => console.warn('Game Center unavailable', error))
}
