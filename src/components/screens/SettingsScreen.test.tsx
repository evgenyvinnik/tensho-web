import { render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { SettingsScreen } from './SettingsScreen'
import { SOUND_EFFECT_CREDITS } from '../../config/creditsDefinitions'

const build = vi.hoisted(() => ({ native: false }))

vi.mock('../../native/nativeStorage', () => ({
  get IS_NATIVE_APP() {
    return build.native
  },
}))
vi.mock('../../router', () => ({
  useAppNavigation: () => ({ goBack: vi.fn() }),
}))
vi.mock('../../game/useClassicPersistence', () => ({
  useClassicPersistence: () => ({ disk: { kind: 'empty' } }),
}))
vi.mock('../ui/LanguageSelector', () => ({ LanguageSelector: () => null }))

const policyLink = () => screen.getByRole('link', { name: 'Privacy Policy' })

// The previous test's screen is unmounted by now, so nothing re-renders.
beforeEach(() => {
  build.native = false
})
afterEach(() => vi.restoreAllMocks())

it('links the website to its own policy', () => {
  render(<SettingsScreen />)

  expect(policyLink()).toHaveAttribute(
    'href',
    `${import.meta.env.BASE_URL}privacy/`
  )
  expect(policyLink()).not.toHaveAttribute('target')
})

it('opens the public policy from the app in the browser', () => {
  build.native = true
  render(<SettingsScreen />)

  expect(policyLink()).toHaveAttribute('href', 'https://tensho.app/privacy/')
  expect(policyLink()).toHaveAttribute('target', '_blank')
})

it('credits every third-party sound with its author, licence and changes', () => {
  render(<SettingsScreen />)
  const panel = screen.getByRole('region', { name: 'Credits' })
  for (const credit of SOUND_EFFECT_CREDITS) {
    const work = within(panel).getByRole('link', { name: credit.title })
    expect(work).toHaveAttribute('href', credit.url)
    expect(work).toHaveAttribute('target', '_blank')
    expect(work).toHaveAttribute('rel', 'noopener noreferrer')
    const item = work.closest('li')!
    expect(item).toHaveTextContent(credit.author)
    expect(
      within(item).getByRole('link', { name: credit.license.name })
    ).toHaveAttribute('href', credit.license.url)
  }
  expect(panel).toHaveTextContent('original sounds synthesized for Tensho')
})
