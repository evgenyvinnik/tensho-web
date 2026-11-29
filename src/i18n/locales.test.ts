/**
 * Locale integrity tests.
 *
 * These guard the two failure modes that are invisible at runtime, because
 * i18next falls back to English rather than erroring:
 *
 *  - a translation keyed to an item id that no longer exists (dead weight that
 *    silently never resolves), and
 *  - an item library shipping without an English entry, which leaves every
 *    language showing whatever the config happens to hold.
 */

import { describe, it, expect } from 'vitest'
import en from './locales/en.json'
import es from './locales/es.json'
import fr from './locales/fr.json'
import idID from './locales/id.json'
// `it` would shadow Vitest's test function, so locale imports are suffixed.
import itIT from './locales/it.json'
import ja from './locales/ja.json'
import ko from './locales/ko.json'
import ru from './locales/ru.json'
import th from './locales/th.json'
import tl from './locales/tl.json'
import tr from './locales/tr.json'
import zhHans from './locales/zh-Hans.json'
import zhHant from './locales/zh-Hant.json'

import { ALL_DECREES, STARTER_DECREES } from '../systems/DecreeSystem'
import { ALL_CHARTERS } from '../config/charterDefinitions'
import { ALL_OMENS } from '../config/omenDefinitions'
import { ALL_MANDATES } from '../config/mandateDefinitions'
import { getAllFateSeals } from '../systems/FateSealSystem'
import { getAllCelestialOrbs } from '../systems/CelestialOrbSystem'
import { getAllVoidScripts } from '../systems/VoidScriptSystem'
import {
  ARCHIVE_CATEGORIES,
  LEGACY_WALL_DEFINITIONS,
  TILE_MARK_DEFINITIONS,
  EDITION_DEFINITIONS_ARCHIVE,
  PACK_VARIANT_DEFINITIONS,
} from '../config/archiveDefinitions'
import { TABLE_STYLE_DEFINITIONS } from '../config/tableStyleDefinitions'
import { STAKE_NAME_KEYS } from './stakeRules'

it('supplies distinct compact Dragon hints in every locale', () => {
  for (const [language, locale] of Object.entries(LOCALES)) {
    const copy = locale.tileDetails as typeof en.tileDetails
    const hints = [copy.whiteIndex, copy.greenIndex, copy.redIndex]
    expect(new Set(hints).size, language).toBe(3)
    for (const label of hints) {
      expect(label.trim(), language).toBe(label)
      expect(label.length, language).toBeGreaterThan(0)
      expect(label.length, language).toBeLessThanOrEqual(5)
    }
  }
})

it('supplies the implemented Autumn rule in all thirteen languages', () => {
  for (const [language, locale] of Object.entries(LOCALES)) {
    const details = (locale.flora as typeof en.flora).details
    expect(Object.prototype.hasOwnProperty.call(details, 'autumn')).toBe(true)
    expect(details.autumn, language).toContain('1')
    expect(details.autumn).toContain('20')
    if (language !== 'en')
      expect(details.autumn).not.toBe(en.flora.details.autumn)
  }
})

it('supplies the implemented Spring rule in all thirteen languages', () => {
  for (const [language, locale] of Object.entries(LOCALES)) {
    const details = (locale.flora as typeof en.flora).details
    expect(Object.prototype.hasOwnProperty.call(details, 'spring')).toBe(true)
    expect(details.spring, language).toBeTruthy()
    expect(details.spring).toContain('2')
    expect(details.spring).toContain('3')
    if (language !== 'en')
      expect(details.spring).not.toBe(en.flora.details.spring)
  }
})

it('supplies the Yaku upgrade ledger and its placeholders in every locale', () => {
  for (const [language, locale] of Object.entries(LOCALES)) {
    const ledger = locale.yakuUpgrades as typeof en.yakuUpgrades
    for (const [key, english] of Object.entries(en.yakuUpgrades)) {
      expect(Object.prototype.hasOwnProperty.call(ledger, key)).toBe(true)
      const translated = ledger[key as keyof typeof ledger]
      expect(translated, `${language}: ${key}`).toBeTruthy()
      expect(translated.match(/{{\w+}}/g)?.sort() ?? []).toEqual(
        english.match(/{{\w+}}/g)?.sort() ?? []
      )
      // "Level" is also the natural Indonesian term; literal identity is not
      // evidence of fallback. Require distinct prose, with own keys for all.
      if (language !== 'en' && ['title', 'triggers'].includes(key))
        expect(translated).not.toBe(english)
    }
  }
})

it('localizes complete-hand readiness without a fallback in every language', () => {
  for (const [language, locale] of Object.entries(LOCALES)) {
    const gameplay = locale.gameplay as typeof en.gameplay
    expect(gameplay.completeHand, language).toBeTruthy()
    if (language !== 'en')
      expect(gameplay.completeHand).not.toBe(en.gameplay.completeHand)
  }
})

it('names and explains every play pattern without English fallback', () => {
  const { toast, ...patterns } = en.patterns
  expect(toast).toContain('{{name}}')
  for (const [language, locale] of Object.entries(LOCALES)) {
    const translated = locale.patterns as typeof en.patterns
    expect(translated.toast, language).toContain('{{name}}')
    for (const [id, english] of Object.entries(patterns)) {
      const copy = translated[id as keyof typeof patterns]
      expect(copy?.name, `${language}: ${id}.name`).toBeTruthy()
      expect(copy?.explain, `${language}: ${id}.explain`).toBeTruthy()
      if (language !== 'en') expect(copy.explain).not.toBe(english.explain)
    }
  }
})

it('retires the Riichi pledge, hand builder, Table Loop and update prompt copy', () => {
  for (const [language, locale] of Object.entries(LOCALES)) {
    const root = locale as Record<string, unknown>
    for (const key of ['handInterpretation', 'appUpdate', 'tableLoop'])
      expect(root[key], `${language}: ${key}`).toBeUndefined()
    const menu = locale.menu as Record<string, unknown>
    expect(menu.tableLoop, language).toBeUndefined()
  }
})

it('supplies the confirmed Cerulean Bell rule without English fallback in every locale', () => {
  for (const [language, locale] of Object.entries(LOCALES)) {
    const bell = (locale.mandates as typeof en.mandates).items.cerulean_bell
    expect(bell.name).toBeTruthy()
    expect(bell.description).toBeTruthy()
    if (language !== 'en')
      expect(bell.description).not.toBe(
        en.mandates.items.cerulean_bell.description
      )
  }
  expect(en.mandates.items.cerulean_bell.description).toContain(
    'previous lock is released'
  )
})

it('localizes all five Showdown identities and rules in every locale', () => {
  for (const [language, locale] of Object.entries(LOCALES)) {
    const items = (locale.mandates as typeof en.mandates).items
    for (const id of [
      'amber_acorn',
      'verdant_leaf',
      'violet_vessel',
      'crimson_heart',
      'cerulean_bell',
    ] as const) {
      expect(items[id]?.name, `${language}: ${id} name`).toBeTruthy()
      expect(items[id]?.description, `${language}: ${id} rule`).toBeTruthy()
      if (language !== 'en')
        expect(items[id].description).not.toBe(
          en.mandates.items[id].description
        )
    }
  }
})

it('localizes final-round scores and defeat settlement in every locale', () => {
  for (const [language, locale] of Object.entries(LOCALES)) {
    const results = locale.results as typeof en.results
    for (const key of [
      'roundDetails',
      'roundScore',
      'roundTarget',
      'shortfall',
      'remainingGold',
      'rentalPaid',
      'defeatIncome',
    ] as const) {
      expect(results[key], `${language}: results.${key}`).toBeTruthy()
      if (language !== 'en' && key === 'defeatIncome')
        expect(results[key]).not.toBe(en.results[key])
    }
  }
})

it('supplies Decree sticker explanations and matching placeholders in every locale', () => {
  for (const [language, locale] of Object.entries(LOCALES)) {
    for (const [key, english] of Object.entries(en.decreeModifiers)) {
      const translated = (locale.decreeModifiers as typeof en.decreeModifiers)[
        key as keyof typeof en.decreeModifiers
      ]
      expect(translated, `${language}: decreeModifiers.${key}`).toBeTruthy()
      expect(translated.match(/{{\w+}}/g)?.sort() ?? []).toEqual(
        english.match(/{{\w+}}/g)?.sort() ?? []
      )
      if (language !== 'en' && key.endsWith('Description'))
        expect(translated).not.toBe(english)
    }
  }
})

it('provides names and rules for every illustrated starter in every locale', () => {
  for (const [language, locale] of Object.entries(LOCALES)) {
    const items = (locale.decrees as typeof en.decrees).items as Record<
      string,
      { name: string; description: string }
    >
    for (const { id } of STARTER_DECREES) {
      expect(items[id]?.name, `${language}: ${id}.name`).toBeTruthy()
      expect(
        items[id]?.description,
        `${language}: ${id}.description`
      ).toBeTruthy()
      if (language !== 'en') {
        expect(items[id].description).not.toBe(
          en.decrees.items[id as keyof typeof en.decrees.items].description
        )
      }
    }
    expect(items.extended_hand_grant.description).toContain('3')
  }
  expect(en.decrees.items.extended_hand_grant.description).toBe(
    '+3 Turns per round.'
  )
})

it('supplies table accessibility and cumulative stake rules in every locale', () => {
  for (const [language, locale] of Object.entries(LOCALES)) {
    const stakes = locale.stakes as typeof en.stakes
    for (const key of [
      ...STAKE_NAME_KEYS,
      'rulesTitle',
      'cumulative',
      'locked',
      'progression',
      'finalTier',
    ] as const)
      expect(stakes[key], `${language}: stakes.${key}`).toBeTruthy()
    for (const [key, english] of Object.entries(en.stakes.rules)) {
      const translated = stakes.rules[key as keyof typeof stakes.rules]
      expect(translated, `${language}: stakes.rules.${key}`).toBeTruthy()
      expect(translated.match(/{{\w+}}/g)?.sort() ?? []).toEqual(
        english.match(/{{\w+}}/g)?.sort() ?? []
      )
    }
    for (const key of [
      'optionLabel',
      'lockedOptionLabel',
      'unlockProgress',
      'unlock',
    ] as const) {
      const translated = (locale.tableStyle as typeof en.tableStyle)[key]
      expect(translated, `${language}: tableStyle.${key}`).toBeTruthy()
      expect(translated.match(/{{\w+}}/g)?.sort()).toEqual(
        en.tableStyle[key].match(/{{\w+}}/g)?.sort()
      )
    }
  }
})

type Locale = Record<string, unknown>

it('localizes purchase blockers and preserves the Flower counts in every locale', () => {
  for (const [language, locale] of Object.entries(LOCALES)) {
    const copy = (locale.shop as typeof en.shop).availability
    expect(Object.keys(copy).sort()).toEqual(
      Object.keys(en.shop.availability).sort()
    )
    for (const [key, english] of Object.entries(en.shop.availability)) {
      const value = copy[key as keyof typeof copy]
      expect(value, `${language}: ${key}`).toBeTruthy()
      expect(value.match(/{{\w+}}/g)?.sort() ?? []).toEqual(
        english.match(/{{\w+}}/g)?.sort() ?? []
      )
      if (language !== 'en') expect(value).not.toBe(english)
    }
  }
})

it('localizes owned-build actions and keeps Polished Stone aligned with its chip rule', () => {
  const definition = ALL_DECREES.find((d) => d.id === 'decree-polished-stone')!
  expect(definition.effect).toMatchObject({
    type: 'additive_score',
    basePoints: 60,
  })
  for (const [language, locale] of Object.entries(LOCALES)) {
    const shop = locale.shop as typeof en.shop
    expect(Object.keys(shop.build).sort()).toEqual(
      Object.keys(en.shop.build).sort()
    )
    for (const [key, english] of Object.entries(en.shop.build)) {
      const value = shop.build[key as keyof typeof en.shop.build]
      expect(value, `${language}: ${key}`).toBeTruthy()
      expect(value.match(/{{\w+}}/g)?.sort() ?? []).toEqual(
        english.match(/{{\w+}}/g)?.sort() ?? []
      )
      if (language !== 'en') expect(value).not.toBe(english)
    }
    const text = (locale.decrees as typeof en.decrees).items[
      'decree-polished-stone'
    ].description
    expect(text).toContain('+60')
    expect(text).not.toContain('0.3')
  }
})

const LOCALES: Record<string, Locale> = {
  en,
  es,
  fr,
  id: idID,
  it: itIT,
  ja,
  ko,
  ru,
  th,
  tl,
  tr,
  'zh-Hans': zhHans,
  'zh-Hant': zhHant,
}

it('localizes journey and synergy guidance without losing placeholders', () => {
  for (const [language, locale] of Object.entries(LOCALES)) {
    const copy = locale.runJourney as typeof en.runJourney
    expect(Object.keys(copy).sort(), language).toEqual(
      Object.keys(en.runJourney).sort()
    )
    for (const [key, english] of Object.entries(en.runJourney)) {
      const value = copy[key as keyof typeof en.runJourney]
      expect(value.trim(), `${language}: ${key}`).not.toBe('')
      expect(value.match(/{{\w+}}/g)?.sort() ?? []).toEqual(
        english.match(/{{\w+}}/g)?.sort() ?? []
      )
      if (language !== 'en') expect(value).not.toBe(english)
    }
  }
})

it('prices Decree sales, shop amounts and Decree income in one currency label', () => {
  // Price tags and the cash-out render amounts as "{n}G" in every language, so
  // a number-attached currency in these strings must be that same G.
  const strings = (value: unknown, path: string): [string, string][] =>
    typeof value === 'string'
      ? [[path, value]]
      : value && typeof value === 'object'
        ? Object.entries(value).flatMap(([key, child]) =>
            strings(child, `${path}.${key}`)
          )
        : []
  for (const [language, locale] of Object.entries(LOCALES)) {
    const gameplay = locale.gameplay as Record<string, string>
    expect(gameplay.sellFor, language).toContain('{{value}}G')
    const shop = locale.shop as Record<string, unknown>
    expect(shop.rerollCost, language).toContain('{{cost}}G')
    for (const [path, text] of [
      ...strings(gameplay, 'gameplay'),
      ...strings(shop, 'shop'),
      ...strings((locale.decrees as Record<string, unknown>).items, 'decrees'),
    ]) {
      expect(text, `${language}:${path}`).not.toContain('¥')
      // Abbreviations a translation once used beside a "G" price tag.
      expect(text, `${language}:${path}`).not.toMatch(
        /(\}\}|\d)(O|E|З|A|ท)(?![\p{L}\p{M}])/u
      )
    }
  }
})

it('provides every Classic save/recovery message and its placeholders in all locales', () => {
  for (const [language, locale] of Object.entries(LOCALES)) {
    const copy = locale.classicSave as Record<string, string>
    expect(Object.keys(copy).sort(), language).toEqual(
      Object.keys(en.classicSave).sort()
    )
    for (const [key, english] of Object.entries(en.classicSave)) {
      expect(copy[key]?.trim(), `${language}: ${key}`).toBeTruthy()
      expect(copy[key].match(/{{\w+}}/g)?.sort() ?? []).toEqual(
        english.match(/{{\w+}}/g)?.sort() ?? []
      )
    }
  }
})

it('provides tile identity, teaching and action copy in all locales without losing placeholders', () => {
  for (const [language, locale] of Object.entries(LOCALES)) {
    const copy = locale.tileDetails as Record<string, string>
    expect(Object.keys(copy).sort(), language).toEqual(
      Object.keys(en.tileDetails).sort()
    )
    for (const [key, english] of Object.entries(en.tileDetails)) {
      expect(copy[key]?.trim(), `${language}: ${key}`).toBeTruthy()
      expect(copy[key].match(/{{\w+}}/g)?.sort() ?? []).toEqual(
        english.match(/{{\w+}}/g)?.sort() ?? []
      )
    }
    for (const namespace of ['tileMarks', 'editions'] as const) {
      const catalog = locale[namespace] as {
        items: Record<string, { name: string; description: string }>
      }
      for (const id of Object.keys(en[namespace].items)) {
        expect(
          catalog.items[id]?.name?.trim(),
          `${language}: ${namespace}.${id}.name`
        ).toBeTruthy()
        expect(
          catalog.items[id]?.description?.trim(),
          `${language}: ${namespace}.${id}.description`
        ).toBeTruthy()
      }
    }
  }
})

it('explains guide bonuses in every language without baking in balance values', () => {
  for (const [language, locale] of Object.entries(LOCALES)) {
    const gameplay = locale.gameplay as Record<string, string>
    expect(gameplay.beginnerShapeBonus, language).toContain('{{points}}')
    expect(
      gameplay.beginnerShapeBonus.match(/\{\{points\}\}/g),
      language
    ).toHaveLength(1)
    expect(gameplay.beginnerBonusHelp?.trim().length, language).toBeGreaterThan(
      0
    )
  }
})

it('supplies the shared mobile/desktop play labels in every locale', () => {
  for (const [language, locale] of Object.entries(LOCALES)) {
    const gameplay = locale.gameplay as Record<string, string>
    const scoring = locale.scoring as Record<string, string>
    for (const key of [
      'basePoints',
      'subtotal',
      'totalMultiplier',
      'exactValues',
      'lastPlay',
      'adjustments',
    ]) {
      expect(
        scoring[key]?.trim().length,
        `${language}: scoring.${key}`
      ).toBeGreaterThan(0)
    }
    for (const key of [
      'selectExact',
      'stageHand',
      'selectRange',
      'selectMore',
      'returnTiles',
      'confirmHand',
      'notComplete',
      'playCount',
      'deadDraw',
      'winsRound',
    ]) {
      expect(
        gameplay[key]?.trim().length,
        `${language}: ${key}`
      ).toBeGreaterThan(0)
    }
    for (const key of [
      'selectExact',
      'selectMore',
      'returnTiles',
      'playCount',
    ]) {
      expect(gameplay[key], `${language}: ${key}`).toContain('{{count}}')
    }
    expect(gameplay.selectRange).toContain('{{min}}')
    expect(gameplay.selectRange).toContain('{{max}}')
  }
})

it('localizes the reset scope and storage failure outcomes in every language', () => {
  for (const [lang, locale] of Object.entries(LOCALES)) {
    const settings = locale.settings as Record<string, string>
    for (const key of ['resetProgressScope', 'resetFailed', 'resetPartial']) {
      expect(settings[key], `${lang}: ${key}`).toBeTypeOf('string')
      expect(settings[key].trim().length).toBeGreaterThan(0)
    }
  }
})

it('localizes Full Unlock consent, consequences and failure feedback in every language', () => {
  for (const [language, locale] of Object.entries(LOCALES)) {
    const copy = (locale.settings as { fullUnlock: Record<string, string> })
      .fullUnlock
    for (const key of [
      'title',
      'description',
      'confirm',
      'active',
      'error',
    ] as const) {
      expect(copy[key], `${language}: ${key}`).toBeTypeOf('string')
      expect(copy[key].trim().length).toBeGreaterThan(0)
    }
  }
})

it('localizes shop settlement, capacity feedback and pack selection controls in every language', () => {
  for (const [language, locale] of Object.entries(LOCALES)) {
    const shop = locale.shop as Record<string, string>
    for (const key of [
      'inventoryFull',
      'packInventoryFull',
      'purchaseFailed',
      'packSelected',
      'packChoices',
      'confirmSelection',
      'selectItems',
      'skipRewards',
    ]) {
      expect(shop[key], `${language}: shop.${key}`).toBeTypeOf('string')
      expect(shop[key].length).toBeGreaterThan(0)
    }
    for (const key of ['packSelected', 'packChoices']) {
      expect(shop[key]).toContain('{{count}}')
      expect(shop[key]).toContain('{{max}}')
    }
  }
})

it('localizes the complete payout receipt and preserves every interpolation token', () => {
  for (const [lang, locale] of Object.entries(LOCALES)) {
    const shop = locale.shop as typeof en.shop
    expect(Object.keys(shop.payout).sort(), lang).toEqual(
      Object.keys(en.shop.payout).sort()
    )
    for (const key of Object.keys(
      en.shop.payout
    ) as (keyof typeof en.shop.payout)[]) {
      expect(shop.payout[key].trim().length, `${lang}: ${key}`).toBeGreaterThan(
        0
      )
      expect(
        shop.payout[key].match(/\{\{\w+\}\}/g)?.sort(),
        `${lang}: ${key}`
      ).toEqual(en.shop.payout[key].match(/\{\{\w+\}\}/g)?.sort())
    }
    for (const round of ['small', 'large', 'boss'])
      expect(
        (locale.rounds as Record<string, string>)[round].trim().length,
        lang
      ).toBeGreaterThan(0)
  }
})

it('localizes every shop navigation and Charter presentation label with matching tokens', () => {
  for (const [lang, locale] of Object.entries(LOCALES)) {
    const shop = locale.shop as typeof en.shop
    expect(Object.keys(shop.ui).sort(), lang).toEqual(
      Object.keys(en.shop.ui).sort()
    )
    for (const key of Object.keys(en.shop.ui) as (keyof typeof en.shop.ui)[]) {
      expect(shop.ui[key].trim().length, `${lang}: ${key}`).toBeGreaterThan(0)
      expect(
        shop.ui[key].match(/\{\{\w+\}\}/g)?.sort(),
        `${lang}: ${key}`
      ).toEqual(en.shop.ui[key].match(/\{\{\w+\}\}/g)?.sort())
    }
    for (const key of ['upgraded', 'buy', 'reroll', 'rerollCost']) {
      expect(
        (shop as Record<string, unknown>)[key],
        `${lang}: ${key}`
      ).toBeTypeOf('string')
    }
  }
})

it('drops the retired Stamp, tile-Edition and held-Gold copy from every locale', () => {
  const retired = [
    'archiveSeals',
    'archiveCategories.items.seals',
    'guide.marks',
    'guide.seals',
    'guide.editions',
    'tiles.enhancement',
    'tiles.stamp',
    'tiles.edition',
    'tiles.tileModifiers',
    'runOwnership.negativeTile',
    'shop.payout.goldTiles',
  ]
  for (const [lang, locale] of Object.entries(LOCALES))
    for (const path of retired)
      expect(
        path
          .split('.')
          .reduce<unknown>(
            (node, key) => (node as Record<string, unknown> | undefined)?.[key],
            locale
          ),
        `${lang}: ${path}`
      ).toBeUndefined()
})

it('provides the complete consumable picker language contract in every locale', () => {
  for (const [lang, locale] of Object.entries(LOCALES)) {
    const labels = locale.consumableUse as Record<string, string>
    expect(Object.keys(labels).sort(), lang).toEqual(
      Object.keys(en.consumableUse).sort()
    )
    for (const value of Object.values(labels))
      expect(value.trim().length, lang).toBeGreaterThan(0)
    expect(labels.count).toContain('{{selected}}')
    expect(labels.count).toContain('{{required}}')
    expect(labels.available).toContain('{{name}}')
    expect(labels.available).toContain('{{count}}')
    expect(labels.copyResult).toContain('{{name}}')
    expect(labels.errorNoPrevious).toContain('{{seals}}')
    expect(labels.errorNoPrevious).toContain('{{orbs}}')
    for (const script of getAllVoidScripts()) {
      expect(
        labels[`penalty_${script.penalty.type}`],
        `${lang}: ${script.id} penalty`
      ).toBeTypeOf('string')
    }
  }
})

it('localizes Unity and every Wind in its conversion legend in all locales', () => {
  for (const [lang, locale] of Object.entries(LOCALES)) {
    const seals = locale.seals as typeof en.seals
    const labels = locale.consumableUse as Record<string, string>
    const tiles = locale.tiles as Record<string, string>
    expect(seals.items.seal_of_unity.name.trim().length, lang).toBeGreaterThan(
      0
    )
    expect(
      seals.items.seal_of_unity.description.trim().length,
      lang
    ).toBeGreaterThan(0)
    expect(labels.unityMapping.trim().length, lang).toBeGreaterThan(0)
    for (const wind of ['east', 'south', 'west', 'north'] as const)
      expect(tiles[wind].trim().length, lang).toBeGreaterThan(0)
  }
})

/** The item libraries that carry per-item translations, with their real ids. */
it('localizes victory, defeat, and Endless result controls without fallback', () => {
  for (const [lang, locale] of Object.entries(LOCALES)) {
    const results = locale.results as Record<string, string>
    for (const key of [
      'endlessComplete',
      'victorySubtitle',
      'endlessSubtitle',
      'defeatSubtitle',
      'showdownCleared',
      'continueEndless',
    ]) {
      expect(results[key], `${lang}: results.${key}`).toBeTypeOf('string')
      expect(
        results[key]?.trim().length,
        `${lang}: results.${key}`
      ).toBeGreaterThan(0)
    }
  }
})

const LIBRARIES: Record<string, string[]> = {
  decrees: ALL_DECREES.map((d) => d.id),
  charters: ALL_CHARTERS.map((c) => c.id),
  omens: ALL_OMENS.map((o) => o.id),
  mandates: ALL_MANDATES.map((m) => m.id),
  seals: getAllFateSeals().map((s) => s.id),
  orbs: getAllCelestialOrbs().map((o) => o.id),
  scripts: getAllVoidScripts().map((s) => s.id),
  archiveCategories: Object.values(ARCHIVE_CATEGORIES).map((c) => c.id),
  // Historical records retain their old names; playable tables use tableStyles.
  walls: LEGACY_WALL_DEFINITIONS.map((w) => w.id),
  tileMarks: TILE_MARK_DEFINITIONS.map((m) => m.id),
  editions: EDITION_DEFINITIONS_ARCHIVE.map((e) => e.id),
  packs: PACK_VARIANT_DEFINITIONS.map((p) => p.id),
  tableStyles: TABLE_STYLE_DEFINITIONS.map((t) => t.id),
}

function itemsOf(locale: Locale, kind: string): Record<string, unknown> {
  const group = locale[kind] as { items?: Record<string, unknown> } | undefined
  return group?.items ?? {}
}

it('supplies every interface string and interpolation token in every locale', () => {
  const entries: [string[], string][] = []
  const visit = (value: Record<string, unknown>, path: string[] = []) => {
    for (const [key, child] of Object.entries(value)) {
      // Catalog identity/completeness is checked against the runtime libraries
      // below. Item prose need not literally duplicate English sentence shapes.
      if (key === 'items') continue
      const next = [...path, key]
      if (typeof child === 'string') entries.push([next, child])
      else if (child && typeof child === 'object')
        visit(child as Record<string, unknown>, next)
    }
  }
  visit(en)
  const tokens = (text: string) =>
    [...new Set(text.match(/\{\{[^}]+\}\}/g) ?? [])].sort()
  const problems: string[] = []
  for (const [language, locale] of Object.entries(LOCALES)) {
    for (const [path, english] of entries) {
      const translated = path.reduce<unknown>(
        (value, key) => (value as Record<string, unknown> | undefined)?.[key],
        locale
      )
      const label = `${language}:${path.join('.')}`
      if (typeof translated !== 'string' || !translated.trim()) {
        problems.push(`${label} is missing or empty`)
      } else if (
        JSON.stringify(tokens(translated)) !== JSON.stringify(tokens(english))
      ) {
        problems.push(`${label} has different interpolation values`)
      }
    }
  }
  expect(problems).toEqual([])
})

describe('locale item translations', () => {
  it('localizes each playable table rule and unlock condition in every language', () => {
    for (const [lang, locale] of Object.entries(LOCALES)) {
      const tables = itemsOf(locale, 'tableStyles')
      for (const table of TABLE_STYLE_DEFINITIONS) {
        const entry = tables[table.id] as Record<string, unknown>
        for (const field of ['name', 'description', 'theme', 'unlock']) {
          expect(entry?.[field], `${lang}:${table.id}.${field}`).toBeTypeOf(
            'string'
          )
        }
        expect(
          Object.keys(entry.modifiers as object),
          `${lang}:${table.id}.modifiers`
        ).toEqual(table.startingModifiers.map((_, i) => String(i)))
      }
    }
  })
  it('gives every locale its own entry for every item the game can show', () => {
    const missing: string[] = []

    for (const [lang, locale] of Object.entries(LOCALES)) {
      for (const [kind, realIds] of Object.entries(LIBRARIES)) {
        const translated = new Set(Object.keys(itemsOf(locale, kind)))
        for (const itemId of realIds) {
          if (!translated.has(itemId)) missing.push(`${lang}:${kind}.${itemId}`)
        }
      }
    }

    expect(missing).toEqual([])
  })

  it('carries no translation for an item that does not exist', () => {
    const stale: string[] = []

    for (const [lang, locale] of Object.entries(LOCALES)) {
      for (const [kind, realIds] of Object.entries(LIBRARIES)) {
        const known = new Set(realIds)
        for (const itemId of Object.keys(itemsOf(locale, kind))) {
          if (!known.has(itemId)) stale.push(`${lang}:${kind}.${itemId}`)
        }
      }
    }

    expect(stale).toEqual([])
  })

  it('gives every item entry both a name and a description', () => {
    const incomplete: string[] = []

    for (const [lang, locale] of Object.entries(LOCALES)) {
      for (const kind of Object.keys(LIBRARIES)) {
        for (const [itemId, value] of Object.entries(itemsOf(locale, kind))) {
          const entry = value as { name?: unknown; description?: unknown }
          if (
            typeof entry?.name !== 'string' ||
            typeof entry?.description !== 'string' ||
            !entry.name.trim() ||
            !entry.description.trim()
          ) {
            incomplete.push(`${lang}:${kind}.${itemId}`)
          }
        }
      }
    }

    expect(incomplete).toEqual([])
  })
})

/**
 * Tutorial copy goes through <Trans>, where each element in a sentence is
 * addressed by index (`<0>`, `<3>`). A translation that drops or renumbers a
 * tag silently loses the highlighted words - the sentence renders with gaps
 * rather than throwing - so the tag set is compared against English here.
 */
describe('tutorial <Trans> markup', () => {
  const tagsOf = (value: string): string =>
    (value.match(/<\/?\d+\/?>/g) ?? []).sort().join('')

  const tutorialKeys = (locale: Locale): Record<string, string> => {
    const group = (locale.tutorial ?? {}) as Record<string, unknown>
    const out: Record<string, string> = {}
    for (const [step, entries] of Object.entries(group)) {
      if (typeof entries !== 'object' || entries === null) continue
      for (const [name, value] of Object.entries(
        entries as Record<string, unknown>
      )) {
        if (typeof value === 'string' && /^(p|li|note)\d+$/.test(name)) {
          out[`${step}.${name}`] = value
        }
      }
    }
    return out
  }

  it('gives English a source string for every Trans block', () => {
    // 108 since the Discard, Shanten and Skip steps were retired (October
    // 2026); their replacements use plain keys rather than <Trans> markup.
    expect(Object.keys(tutorialKeys(en)).length).toBeGreaterThanOrEqual(108)
  })

  it('keeps every translation on the same tag indices as English', () => {
    const source = tutorialKeys(en)
    const mismatched: string[] = []

    for (const [lang, locale] of Object.entries(LOCALES)) {
      if (lang === 'en') continue
      for (const [key, value] of Object.entries(tutorialKeys(locale))) {
        const expected = source[key]
        if (expected === undefined) {
          mismatched.push(`${lang}:${key} (no English source)`)
        } else if (tagsOf(value) !== tagsOf(expected)) {
          mismatched.push(`${lang}:${key}`)
        }
      }
    }

    expect(mismatched).toEqual([])
  })
})

/**
 * Translations are written per language, and a stray word from the wrong
 * language is invisible in review - it renders as ordinary text. These checks
 * catch the two ways that happens: a character from a script the language
 * never uses, and an untranslated English word left behind mid-sentence.
 */
describe('translation script purity', () => {
  const CYRILLIC = /[\u0400-\u04FF]/
  const CJK = /[\u3040-\u30FF\u4E00-\u9FFF]/
  // Lowercase runs only: an uppercase UI label such as PLAY is a deliberate
  // reference to a button, while "competing" left mid-sentence is a mistake.
  const STRAY_ENGLISH = /\b[a-z]{3,}\b/
  // Interpolation slots and the known Trans component names are markup, not
  // prose. Strip only tags, retaining their content so actual English leaks
  // inside a translated sentence are still rejected.
  const withoutPlaceholders = (value: string): string =>
    value
      .replace(/\{\{[^}]*\}\}/g, '')
      .replace(/<\/?(?:strong|melds|pair|tiles)>/g, '')

  const stringsOf = (locale: Locale): Array<[string, string]> => {
    const out: Array<[string, string]> = []
    const walk = (node: unknown, path: string) => {
      if (typeof node === 'string') out.push([path, node])
      else if (node && typeof node === 'object') {
        for (const [k, v] of Object.entries(node))
          walk(v, path ? `${path}.${k}` : k)
      }
    }
    walk(locale, '')
    return out
  }

  it('never leaks Cyrillic into a language that does not use it', () => {
    const leaks: string[] = []
    for (const [lang, locale] of Object.entries(LOCALES)) {
      if (lang === 'ru') continue
      for (const [key, value] of stringsOf(locale)) {
        if (CYRILLIC.test(value)) leaks.push(`${lang}:${key}`)
      }
    }
    expect(leaks).toEqual([])
  })

  it('never leaves an English word inside CJK copy', () => {
    const leaks: string[] = []
    for (const lang of ['ja', 'ko', 'zh-Hans', 'zh-Hant']) {
      for (const [key, value] of stringsOf(LOCALES[lang])) {
        if (!CJK.test(value)) continue
        if (STRAY_ENGLISH.test(withoutPlaceholders(value))) {
          leaks.push(`${lang}:${key}`)
        }
      }
    }
    expect(leaks).toEqual([])
  })

  it('ignores named translation markup without hiding English prose', () => {
    expect(
      STRAY_ENGLISH.test(withoutPlaceholders('牌<strong>{{points}}</strong>'))
    ).toBe(false)
    expect(
      STRAY_ENGLISH.test(withoutPlaceholders('牌<strong>competing</strong>'))
    ).toBe(true)
    expect(
      STRAY_ENGLISH.test(withoutPlaceholders('牌<unexpected>文字</unexpected>'))
    ).toBe(true)
  })
})

// =============================================================================
// FULL-COVERAGE NAMESPACES
// =============================================================================

/**
 * Namespaces where English falling back is a bug rather than a stopgap.
 *
 * Most of the interface tolerates a missing key: i18next quietly shows English.
 * For a screen that was translated in full, that silence is what lets coverage
 * rot, so these namespaces are held to exact parity with English.
 */
const FULLY_TRANSLATED_PATHS = [
  'errors',
  'gameplay.coach',
  'flora',
  'patterns',
  'guide',
  'mandateConsequence',
  'floraReveal',
  'decreeReveal',
  'omenReveal',
  'upgradeFamilies',
]

function readPath(locale: Locale, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>(
      (node, part) =>
        node && typeof node === 'object'
          ? (node as Record<string, unknown>)[part]
          : undefined,
      locale
    )
}

function leafKeys(node: unknown, prefix = ''): string[] {
  if (node === null || typeof node !== 'object') return [prefix]
  return Object.entries(node).flatMap(([key, value]) =>
    leafKeys(value, prefix ? `${prefix}.${key}` : key)
  )
}

describe('fully translated namespaces', () => {
  it.each(FULLY_TRANSLATED_PATHS)(
    'gives every language the same %s keys as English',
    (path) => {
      const expected = leafKeys(readPath(en, path)).sort()
      expect(expected.length).toBeGreaterThan(0)

      const problems: string[] = []
      for (const [lang, locale] of Object.entries(LOCALES)) {
        if (lang === 'en') continue
        const actual = leafKeys(readPath(locale, path) ?? {}).sort()
        const missing = expected.filter((key) => !actual.includes(key))
        // A language may need plural forms English lacks (Russian `_few`,
        // `_many`) for a key English already pluralizes.
        const pluralOfExpected = (key: string) => {
          const match = /^(.*)_(zero|two|few|many)$/.exec(key)
          return match !== null && expected.includes(`${match[1]}_other`)
        }
        const stale = actual.filter(
          (key) => !expected.includes(key) && !pluralOfExpected(key)
        )
        if (missing.length)
          problems.push(`${lang} missing ${missing.join(', ')}`)
        if (stale.length) problems.push(`${lang} stale ${stale.join(', ')}`)
      }
      expect(problems).toEqual([])
    }
  )

  it('never leaves a translation identical to the English string', () => {
    // A handful of names are the same word in several languages; the check is
    // for whole namespaces copied over untranslated, so it allows a few.
    const copied: string[] = []
    for (const path of FULLY_TRANSLATED_PATHS) {
      const source = readPath(en, path)
      for (const [lang, locale] of Object.entries(LOCALES)) {
        if (lang === 'en') continue
        const target = readPath(locale, path)
        const keys = leafKeys(source)
        const same = keys.filter((key) => {
          const a = readPath(source as Locale, key)
          const b = readPath((target ?? {}) as Locale, key)
          return typeof a === 'string' && a === b && a.length > 12
        })
        if (same.length > keys.length / 4) {
          copied.push(`${lang}.${path} (${same.length}/${keys.length})`)
        }
      }
    }
    expect(copied).toEqual([])
  })
})
