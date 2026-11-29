import { expect, test, type Page } from '@playwright/test'
import es from '../src/i18n/locales/es.json' with { type: 'json' }
import type { ClassicRunSnapshot } from '../src/game/ClassicRunSnapshot'
import { buyOffer, packModal } from './helpers/shop'
import {
  clearReveals,
  continueToNextRound,
  openTable,
  settleReveals,
} from './helpers/table'

async function checkpoint(page: Page) {
  await page.evaluate(async () => {
    const path = '/src/game/classicPersistenceApp.ts'
    const { initializeClassicPersistence } = await import(path)
    await initializeClassicPersistence().flush()
  })
  await expect(page.locator('[data-classic-save-status="saved"]')).toBeVisible()
  return page.evaluate(
    () =>
      JSON.parse(localStorage.getItem('tensho-classic-run-v1')!) as {
        runId: string
        snapshot: ClassicRunSnapshot
      }
  )
}

test('a failed random pack combination keeps the paid choices and resumes without duplicate rewards', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openTable(page, '/es/play')
  await checkpoint(page)

  // Dev-only transaction fixture. The first round is actually won; purchase,
  // failed confirmation, recovery, reload and the next round use real paths.
  const fixture = await page.evaluate(async () => {
    const gamePath = '/src/game/GameOrchestrator.ts'
    const savePath = '/src/game/classicPersistenceApp.ts'
    const decreePath = '/src/systems/DecreeSystem.ts'
    const sealPath = '/src/systems/FateSealSystem.ts'
    const eventPath = '/src/game/EventBus.ts'
    const { gameOrchestrator: game } = await import(gamePath)
    const { initializeClassicPersistence } = await import(savePath)
    const { ALL_DECREES } = await import(decreePath)
    const { FateSealSystem, FATE_SEALS } = await import(sealPath)
    const { eventBus } = await import(eventPath)
    const service = initializeClassicPersistence()
    const raw = service.getSnapshot().disk.raw
    game.startNewRun(7)
    const state = game.getState()
    state.gold = 100
    state.targetScore = 1
    state.roundManager.getCurrentRound().scoreTarget = 1
    state.handsRemaining = 2
    if (!(await service.saveNewRun(raw))) throw new Error('Fixture save failed')
    if (
      !game.processAction({
        type: 'play',
        tileIds: game
          .getHandTiles()
          .slice(0, 2)
          .map((tile: { id: string }) => tile.id),
      }).success
    )
      throw new Error('Fixture play failed')
    game.shop.open()
    const catalog = ALL_DECREES.filter(
      (decree: { flowerRequirement?: number }) => !decree.flowerRequirement
    )
    while (state.decreeSystem.getAvailableSlots() > 1) {
      const decree = catalog.shift()
      if (!decree) throw new Error('Could not fill fixture Decree slots')
      state.decreeSystem.acquireDecree(decree)
    }
    const offer = game.shop.state.packOfferings[0]
    const pack = game.shop.packOfferings.find(
      (entry: { pack: { id: string } }) => entry.pack.id === offer.item.id
    )
    for (const definition of [offer.item, pack.pack])
      Object.assign(definition, {
        type: 'Arcana',
        size: 'Mega',
        choiceCount: 2,
        selectCount: 2,
      })
    offer.finalCost = 8
    pack.contents = ['seal_of_the_emperor', 'seal_of_judgment'].map((id) => {
      const data = FateSealSystem.createFateSealInstance(FATE_SEALS[id])
      return {
        id: data.instanceId,
        type: 'FateSeal',
        name: data.name,
        description: data.description,
        rarity: 'common',
        data,
      }
    })
    pack.maxSelections = 2
    eventBus.emit('shopUpdated', { isOpen: true })
    await service.flush()
    return {
      offerId: offer.id as string,
      packId: pack.pack.id as string,
      gold: state.gold as number,
      choices: pack.contents.map(
        (content: { id: string }) => content.id
      ) as string[],
    }
  })
  await clearReveals(page)
  await expect(page).toHaveURL(/\/es\/shop$/)
  await buyOffer(page, fixture.offerId)
  const dialog = packModal(page)
  await expect(dialog).toBeVisible()
  await expect(dialog.locator('[data-pack-choice]')).toHaveCount(2)
  const before = await checkpoint(page)
  expect(before.snapshot.state.gold).toBe(fixture.gold - 8)
  expect(before.snapshot.shop.pendingPackId).toBe(fixture.packId)
  expect(before.snapshot.shop.purchases).toBe(1)

  // Emperor's generated Judgment takes the last slot before the selected
  // Judgment can use it. Restore the normal random picker automatically on
  // reload; no production debug hook or alternate settlement implementation.
  await page.evaluate(async () => {
    const path = '/src/systems/FateSealSystem.ts'
    const { FateSealSystem, FATE_SEALS } = await import(path)
    const original = FateSealSystem.getRandomFateSeal
    const generated = [
      FATE_SEALS.seal_of_judgment,
      FATE_SEALS.seal_of_the_hermit,
    ]
    FateSealSystem.getRandomFateSeal = (...args: unknown[]) =>
      generated.shift() ?? original.apply(FateSealSystem, args)
  })
  for (const id of fixture.choices) {
    const choice = dialog.locator(`[data-pack-choice="${id}"]`)
    await choice.click()
    await expect(choice).toHaveAttribute('aria-pressed', 'true')
  }
  await dialog
    .getByRole('button', { name: es.shop.confirmSelection, exact: true })
    .click()
  await expect(dialog.getByRole('status')).toHaveText(es.shop.purchaseFailed)
  // Exact equality also checks that Hermit's gold, generated inventory,
  // counters, random streams and the pack's resolution flag were rolled back.
  expect((await checkpoint(page)).snapshot).toEqual(before.snapshot)

  await page.reload()
  await expect(page).toHaveURL(/\/es\/shop$/)
  await expect(dialog).toBeVisible()
  const resumed = await checkpoint(page)
  expect(resumed.runId).toBe(before.runId)
  expect(resumed.snapshot).toEqual(before.snapshot)
  await dialog.locator(`[data-pack-choice="${fixture.choices[1]}"]`).click()
  await dialog
    .getByRole('button', { name: es.shop.confirmSelection, exact: true })
    .click()
  await expect(dialog).toHaveCount(0)
  await settleReveals(page)
  const claimed = await checkpoint(page)
  expect(claimed.snapshot.shop.pendingPackId).toBeNull()
  expect(claimed.snapshot.shop.purchases).toBe(before.snapshot.shop.purchases)
  expect(claimed.snapshot.shop.spent).toBe(before.snapshot.shop.spent)
  expect(claimed.snapshot.state.gold).toBe(before.snapshot.state.gold)
  expect(claimed.snapshot.state.decreeSystem.ownedDecrees).toHaveLength(
    before.snapshot.state.decreeSystem.ownedDecrees.length + 1
  )
  expect(
    claimed.snapshot.shop.packs.currentOfferings.find(
      (pack) => pack.pack.id === fixture.packId
    )?.isResolved
  ).toBe(true)

  // Loading a settled pack must not replay its reward or ask for payment.
  await page.reload()
  await expect(page.locator('[data-shop-continue]')).toBeVisible()
  await expect(dialog).toHaveCount(0)
  expect((await checkpoint(page)).snapshot).toEqual(claimed.snapshot)
  await continueToNextRound(page)
  const next = await checkpoint(page)
  expect(next.snapshot.state.phase).toBe('gameplay')
  expect(next.snapshot.state.currentRound).toBe(2)
  expect(next.snapshot.shop.pendingPackId).toBeNull()
})
