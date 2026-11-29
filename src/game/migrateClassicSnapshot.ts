/**
 * Upgrade a saved Classic run to the current rules before validation.
 *
 * Saved rule-bearing items are copies of catalog definitions, checked against
 * the catalog on load. When the catalog changes (new text, a re-targeted
 * Orb, a pack that now picks two), a run saved earlier would no longer match.
 * This module re-reads each saved item from the current catalog by id and
 * keeps only its runtime fields (instance id, edition, stickers, …). The
 * catalog stays the authority: nothing from the save is trusted as rules.
 *
 * Version 3 (the shared Turns budget) also converts an older run's round
 * resources: its remaining hands and redraws become Turns, its remaining
 * discards become free redraws, and the retired Riichi pledge is dropped.
 * Earned scores are never rewritten.
 *
 * Version 4 retires Stamps and tile Editions: a tile keeps only its Edition
 * (`enhancement`). A Stamp whose effect moved to an Edition becomes it (Gold
 * Stamp → Gold, Blue → Steel, Purple → Glass); the rest are dropped, as is the
 * end-of-round Gold tile payout. The Void Scripts that laid them keep their ids
 * and take their new effects from the catalog like any other saved item.
 *
 * Pure: returns a new value and never touches storage. Unknown future
 * versions are returned unchanged so validation rejects them.
 */

import { ALL_DECREES } from '../systems/DecreeSystem'
import { FATE_SEALS } from '../systems/FateSealSystem'
import { CELESTIAL_ORBS, currentFamilyId } from '../systems/CelestialOrbSystem'
import { VOID_SCRIPTS } from '../systems/VoidScriptSystem'
import { ALL_CHARTERS } from '../config/charterDefinitions'
import { ALL_MANDATES } from '../config/mandateDefinitions'
import { ALL_OMENS } from '../config/omenDefinitions'
import { amberAcornHiddenCount } from '../systems/MandateEffectSystem'
import { BOSS_MANDATES, SHOWDOWN_MANDATES } from '../systems/RoundManager'
import {
  TEA_HOUSE_BASE_CHARTERS,
  TEA_HOUSE_UPGRADED_CHARTERS,
} from '../systems/TeaHouseSystem'
import { PACK_SIZE_DEFINITIONS } from '../config/packDefinitions'
import { calculateCombinedModifiers } from '../config/stakeDefinitions'
import { TURNS_PER_ROUND } from './playRules'

export const CURRENT_SNAPSHOT_VERSION = 4

type Json = Record<string, unknown>

const isRecord = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const DECREE_RUNTIME = new Set([
  'edition',
  'sticker',
  'stickers',
  'isDebuffed',
  'sellValue',
  'instanceId',
  'randomCopyTargetId',
  'acquiredRound',
  'roundsActive',
  'scalingValue',
])
const CONSUMABLE_RUNTIME = new Set([
  'instanceId',
  'isUsed',
  'edition',
  'sellValue',
  'source',
  'currentLevel',
])
const CHARTER_RUNTIME = new Set(['acquiredAct', 'acquiredRound'])
const NO_RUNTIME = new Set<string>()

/** Current definition of `item`, keeping only its runtime fields. */
function refresh(
  item: unknown,
  definitions: readonly { id: string }[],
  runtime: ReadonlySet<string>
): unknown {
  if (!isRecord(item)) return item
  const definition = definitions.find((entry) => entry.id === item.id)
  if (!definition) return item
  const kept = Object.fromEntries(
    Object.entries(item).filter(([key]) => runtime.has(key))
  )
  return { ...structuredClone(definition), ...kept }
}

const consumableCatalogs: Record<string, readonly { id: string }[]> = {
  FateSeal: Object.values(FATE_SEALS),
  CelestialOrb: Object.values(CELESTIAL_ORBS),
  VoidScript: Object.values(VOID_SCRIPTS),
}

function refreshConsumable(item: unknown): unknown {
  if (!isRecord(item) || typeof item.type !== 'string') return item
  const definitions = consumableCatalogs[item.type]
  return definitions ? refresh(item, definitions, CONSUMABLE_RUNTIME) : item
}

function refreshDecree(item: unknown): unknown {
  // The legacy conditional Austerity is accepted as-is by validation.
  if (
    isRecord(item) &&
    item.id === 'closed_hand_austerity' &&
    isRecord(item.effect) &&
    item.effect.type === 'conditional'
  )
    return item
  return refresh(item, ALL_DECREES, DECREE_RUNTIME)
}

/** Extra Arcana Pack choices granted by the saved run's Charters. */
function arcanaChoiceBonus(charterIds: unknown): number {
  if (!Array.isArray(charterIds)) return 0
  return ALL_CHARTERS.filter((charter) => charterIds.includes(charter.id))
    .flatMap((charter) => charter.effects)
    .filter((effect) => effect.type === 'arcana_choices')
    .reduce((sum, effect) => sum + (effect.value as number), 0)
}

function refreshPack(pack: unknown, arcanaBonus: number): unknown {
  if (!isRecord(pack) || typeof pack.size !== 'string') return pack
  const size =
    PACK_SIZE_DEFINITIONS[pack.size as keyof typeof PACK_SIZE_DEFINITIONS]
  if (!size) return pack
  // Keep a Crystal Lens choice the pack already has, up to what the run's
  // Charters grant. A pack stocked before the Lens was bought stays as it was.
  const extra =
    pack.type === 'Arcana' && typeof pack.choiceCount === 'number'
      ? Math.min(Math.max(0, pack.choiceCount - size.choiceCount), arcanaBonus)
      : 0
  // The price paid or quoted stays; only how many rewards it holds changes.
  return {
    ...pack,
    choiceCount: size.choiceCount + extra,
    selectCount: size.selectCount,
  }
}

function refreshReward(reward: unknown): unknown {
  if (!isRecord(reward)) return reward
  if (reward.type === 'Decree')
    return { ...reward, data: refreshDecree(reward.data) }
  if (typeof reward.type === 'string' && reward.type in consumableCatalogs)
    return { ...reward, data: refreshConsumable(reward.data) }
  return reward
}

function refreshOffering(offering: unknown, arcanaBonus: number): unknown {
  if (!isRecord(offering)) return offering
  const item = offering.item
  switch (offering.itemType) {
    case 'Decree':
      return { ...offering, item: refreshDecree(item) }
    case 'FateSeal':
    case 'CelestialOrb':
    case 'VoidScript':
      return { ...offering, item: refreshConsumable(item) }
    case 'BlessingPack':
      return { ...offering, item: refreshPack(item, arcanaBonus) }
    case 'ImperialCharter':
      // Offerings carry the Tea House's own Charter shape, not the catalog's.
      return {
        ...offering,
        item: refresh(
          item,
          [...TEA_HOUSE_BASE_CHARTERS, ...TEA_HOUSE_UPGRADED_CHARTERS],
          NO_RUNTIME
        ),
      }
    default:
      return offering
  }
}

const mapArray = (value: unknown, map: (item: unknown) => unknown) =>
  Array.isArray(value) ? value.map(map) : value

/**
 * Upgrade-family entries saved under a retired family (Riichi, and the Yaku
 * families before the simple-family rework) move to the family the same Orb
 * raises now; two that land on one family keep the higher value. Malformed or
 * unknown entries pass through unchanged for the validator to reject.
 */
const renameRetiredFamilies = (entries: unknown) => {
  if (!Array.isArray(entries)) return entries
  const kept: unknown[] = []
  const merged = new Map<string, number>()
  for (const entry of entries) {
    const family =
      Array.isArray(entry) &&
      entry.length === 2 &&
      typeof entry[0] === 'string' &&
      typeof entry[1] === 'number'
        ? currentFamilyId(entry[0])
        : null
    if (family) merged.set(family, Math.max(merged.get(family) ?? 0, entry[1]))
    else kept.push(entry)
  }
  return [...merged.entries(), ...kept]
}

/** Refresh every saved catalog item to its current definition. */
function refreshContent(snapshot: Json): Json {
  const state = isRecord(snapshot.state) ? { ...snapshot.state } : null
  if (state) {
    if (isRecord(state.decreeSystem))
      state.decreeSystem = {
        ...state.decreeSystem,
        ownedDecrees: mapArray(state.decreeSystem.ownedDecrees, refreshDecree),
      }
    for (const key of ['fateSeals', 'celestialOrbs', 'voidScripts'])
      state[key] = mapArray(state[key], refreshConsumable)
    if (
      isRecord(state.consumableSystem) &&
      isRecord(state.consumableSystem.inventory)
    ) {
      const inventory = { ...state.consumableSystem.inventory }
      for (const key of ['fateSeals', 'celestialOrbs', 'voidScripts'])
        inventory[key] = mapArray(inventory[key], refreshConsumable)
      const system: Json = { ...state.consumableSystem, inventory }
      // Fate Seals and Void Scripts no longer have a per-round use limit.
      for (const key of [
        'sealsUsedThisRound',
        'maxSealsPerRound',
        'scriptsUsedThisRound',
        'maxScriptsPerRound',
      ])
        delete system[key]
      state.consumableSystem = system
    }
    if (isRecord(state.celestialOrbSystem))
      state.celestialOrbSystem = {
        ...state.celestialOrbSystem,
        orbLevels: renameRetiredFamilies(state.celestialOrbSystem.orbLevels),
        yakuTriggerCounts: renameRetiredFamilies(
          state.celestialOrbSystem.yakuTriggerCounts
        ),
        activeOrbs: mapArray(
          state.celestialOrbSystem.activeOrbs,
          refreshConsumable
        ),
      }
    if (isRecord(state.fateSealSystem))
      state.fateSealSystem = {
        ...state.fateSealSystem,
        lastUsedConsumable: refreshConsumable(
          state.fateSealSystem.lastUsedConsumable
        ),
      }
    if (isRecord(state.omenSystem))
      state.omenSystem = {
        ...state.omenSystem,
        pendingOmens: mapArray(state.omenSystem.pendingOmens, (omen) =>
          refresh(omen, ALL_OMENS, NO_RUNTIME)
        ),
      }
    if (isRecord(state.charterSystem))
      state.charterSystem = {
        ...state.charterSystem,
        ownedCharters: mapArray(state.charterSystem.ownedCharters, (charter) =>
          refresh(charter, ALL_CHARTERS, CHARTER_RUNTIME)
        ),
      }
    if (isRecord(state.roundManager)) {
      const manager = { ...state.roundManager }
      const refreshRound = (round: unknown) =>
        isRecord(round) && round.bossMandate
          ? {
              ...round,
              // Rounds carry the shorter Boss shape, not the full catalog entry.
              bossMandate: refresh(
                round.bossMandate,
                [...BOSS_MANDATES, ...SHOWDOWN_MANDATES],
                NO_RUNTIME
              ),
            }
          : round
      if (isRecord(manager.currentAct))
        manager.currentAct = {
          ...manager.currentAct,
          rounds: mapArray(manager.currentAct.rounds, refreshRound),
        }
      manager.currentRound = refreshRound(manager.currentRound)
      // Stake rules are catalog rules too: a run keeps its tier and reads the
      // tier's current modifiers (targets already generated are unchanged).
      if (
        Number.isInteger(manager.stake) &&
        (manager.stake as number) >= 1 &&
        (manager.stake as number) <= 8
      )
        manager.stakeModifiers = calculateCombinedModifiers(
          manager.stake as number
        )
      state.roundManager = manager
    }
    if (isRecord(state.mandateEffectSystem)) {
      const system: Json = {
        ...state.mandateEffectSystem,
        // The Mouth once locked a Yaku; it now locks the first play's hand
        // type, and a Yaku names none, so a run saved mid-round starts afresh.
        lockedPatternId: state.mandateEffectSystem.lockedPatternId ?? null,
        // The Eye once barred repeated Yaku; it now bars repeated hand types,
        // which a Yaku list cannot name, so it too starts afresh.
        playedPatternIds: state.mandateEffectSystem.playedPatternIds ?? [],
        activeMandate: refresh(
          state.mandateEffectSystem.activeMandate,
          ALL_MANDATES,
          NO_RUNTIME
        ),
      }
      delete system.firstYakuType
      delete system.scoredYakuIds
      system.hiddenDecreeIds ??= legacyHiddenDecrees(state.mandateEffectSystem)
      delete system.decreesShuffled
      delete system.shuffledDecreeIds
      state.mandateEffectSystem = system
    }
    // The Ox once counted Yaku; it now counts hand types, which older runs
    // never recorded, so the count starts here.
    state.patternPlayCounts ??= []
    delete state.yakuPlayCounts
    // Extra Turns for a watched ad were retired with the ads.
    delete state.adTurns
  }

  const shop = isRecord(snapshot.shop) ? { ...snapshot.shop } : null
  if (shop) {
    const bonus = arcanaChoiceBonus(
      isRecord(shop.teaHouse) ? shop.teaHouse.purchasedCharterIds : undefined
    )
    const offering = (item: unknown) => refreshOffering(item, bonus)
    if (isRecord(shop.teaHouse))
      shop.teaHouse = {
        ...shop.teaHouse,
        itemOfferings: mapArray(shop.teaHouse.itemOfferings, offering),
        packOfferings: mapArray(shop.teaHouse.packOfferings, offering),
        charterOffering: offering(shop.teaHouse.charterOffering),
      }
    if (isRecord(shop.packs))
      shop.packs = {
        ...shop.packs,
        currentOfferings: mapArray(shop.packs.currentOfferings, (offer) => {
          if (!isRecord(offer)) return offer
          const pack = refreshPack(offer.pack, bonus)
          return {
            ...offer,
            pack,
            contents: mapArray(offer.contents, refreshReward),
            maxSelections: isRecord(pack)
              ? pack.selectCount
              : offer.maxSelections,
          }
        }),
      }
  }
  return {
    ...snapshot,
    ...(state ? { state } : {}),
    ...(shop ? { shop } : {}),
  }
}

/**
 * Amber Acorn once shuffled every Decree face-down without disabling any. A
 * run saved mid-Showdown keeps the first half of that random order (rounded
 * up) as the hidden, disabled half; no randomness is drawn.
 */
function legacyHiddenDecrees(system: Json): string[] {
  if (
    system.decreesShuffled !== true ||
    !Array.isArray(system.shuffledDecreeIds)
  )
    return []
  const order = system.shuffledDecreeIds.filter(
    (id): id is string => typeof id === 'string'
  )
  return order.slice(0, amberAcornHiddenCount(order.length))
}

/** Convert a pre-Turns run's round resources (versions 1 and 2). */
function convertToTurns(snapshot: Json): Json {
  const state = isRecord(snapshot.state) ? { ...snapshot.state } : null
  const config = isRecord(snapshot.config) ? snapshot.config : {}
  if (!state) return snapshot
  const number = (value: unknown) =>
    typeof value === 'number' && Number.isFinite(value) ? value : 0
  const hands = number(state.handsRemaining)
  const allowance = number(state.handsAllowance)
  const redraws = number(state.redrawsRemaining)
  const discards = number(state.discardsRemaining)
  state.playsThisRound = Math.max(0, allowance - hands)
  state.tilesRedrawnThisRound = 0
  // Remaining hands and redraws become Turns; single-tile discards become
  // free redraws. A run between rounds starts its next round fresh anyway.
  state.handsRemaining = hands + redraws
  state.handsAllowance = allowance + number(config.redrawsPerRound)
  state.redrawsRemaining = Math.min(discards, 3)
  state.discardsRemaining = 0
  delete state.riichiStatus
  return {
    ...snapshot,
    state,
    config: {
      ...config,
      handsPerRound: TURNS_PER_ROUND,
      discardsPerRound: 0,
      redrawsPerRound: 0,
    },
  }
}

/** Stamps whose effect an Edition now carries. */
const STAMP_EDITIONS: Readonly<Record<string, string>> = {
  gold: 'gold',
  blue: 'steel',
  purple: 'glass',
}

/** A pre-v4 tile modifier record reduced to the tile's one Edition. */
function foldTileModifiers(modifiers: Json): Json {
  const { seal, ...rest } = modifiers
  delete rest.edition
  const enhancement =
    typeof rest.enhancement === 'string' && rest.enhancement !== 'none'
      ? rest.enhancement
      : typeof seal === 'string'
        ? (STAMP_EDITIONS[seal] ?? 'none')
        : 'none'
  return { ...rest, enhancement }
}

/** Version 4: fold every saved tile's Stamp and Edition into its Edition. */
function retireStampsAndTileEditions(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(retireStampsAndTileEditions)
  if (!isRecord(value)) return value
  const entries = Object.entries(value)
    .filter(([key]) => key !== 'heldGoldMarkReward')
    .map(([key, item]) => [
      key,
      key === 'modifiers' &&
      isRecord(item) &&
      'enhancement' in item &&
      ('seal' in item || 'edition' in item)
        ? foldTileModifiers(item)
        : retireStampsAndTileEditions(item),
    ])
  return Object.fromEntries(entries)
}

/** Upgrade any supported saved run to the current version and catalog. */
export function upgradeClassicRunSnapshot(value: unknown): unknown {
  if (!isRecord(value)) return value
  const version = value.version
  if (version !== 1 && version !== 2 && version !== 3 && version !== 4)
    return value
  const turns = version === 1 || version === 2 ? convertToTurns(value) : value
  const upgraded = refreshContent(
    version === CURRENT_SNAPSHOT_VERSION
      ? turns
      : (retireStampsAndTileEditions(turns) as Json)
  )
  // Version 1 saves predate the earned Bamboo/Summer flag.
  if (version === 1 && isRecord(upgraded.state))
    upgraded.state = {
      ...upgraded.state,
      bambooSummerProtection: upgraded.state.bambooSummerProtection ?? false,
    }
  return { ...upgraded, version: CURRENT_SNAPSHOT_VERSION }
}
