import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.restoreAllMocks()
  window.history.replaceState(null, '', '/')
})

it.each([
  ['zh-CN', 'zh-Hans'],
  ['zh-SG', 'zh-Hans'],
  ['zh', 'zh-Hans'],
  ['zh-TW', 'zh-Hant'],
  ['zh-HK', 'zh-Hant'],
  ['zh-MO', 'zh-Hant'],
  ['zh-Hans-TW', 'zh-Hans'],
  ['zh-Hant-CN', 'zh-Hant'],
  ['es-MX', 'es'],
  ['fil', 'tl'],
  ['fil-PH', 'tl'],
  ['tl-PH', 'tl'],
])('opens a %s browser in %s', async (browserLanguage, expected) => {
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue([browserLanguage])
  vi.spyOn(navigator, 'language', 'get').mockReturnValue(browserLanguage)
  vi.resetModules()

  const { default: i18n, i18nReady, getCurrentLanguage } = await import('.')
  await i18nReady

  expect(i18n.language).toBe(expected)
  expect(i18n.resolvedLanguage).toBe(expected)
  expect(getCurrentLanguage()).toBe(expected)
})

it('preserves an explicit language link over the browser preference', async () => {
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['zh-CN'])
  window.history.replaceState(null, '', '/zh-Hant/play')
  vi.resetModules()

  const { default: i18n, i18nReady } = await import('.')
  await i18nReady

  expect(i18n.language).toBe('zh-Hant')
  expect(i18n.resolvedLanguage).toBe('zh-Hant')
})
