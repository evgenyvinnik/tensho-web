/**
 * Game Center in the iOS app: the player signs in once, then every
 * achievement the game unlocks is reported, and the best Act and best single
 * hand go to two leaderboards. The game's own records stay the source of
 * truth, so each sync simply sends everything again; GameKit ignores
 * achievements already earned and keeps the best score.
 * Loaded only by the native build (see main.tsx).
 */
import { registerPlugin } from '@capacitor/core'
import { useAchievementStore } from '../stores/achievementStore'
import { useProgressionStore } from '../stores/progressionStore'

interface GameCenterPlugin {
  authenticate(): Promise<{ authenticated: boolean }>
  reportAchievements(options: {
    ids: string[]
    banner?: boolean
  }): Promise<void>
  submitScores(options: {
    scores: Array<{ leaderboardId: string; value: number }>
  }): Promise<void>
  showDashboard(): Promise<{ shown: boolean }>
}

const GameCenter = registerPlugin<GameCenterPlugin>('GameCenter')

/** App Store Connect identifiers. Never rename one that has shipped. */
export const gameCenterAchievementId = (id: string) =>
  `com.evgenyvinnik.tensho.achievement.${id}`
export const LEADERBOARDS = {
  highestAct: 'com.evgenyvinnik.tensho.leaderboard.highest_act',
  bestHand: 'com.evgenyvinnik.tensho.leaderboard.best_hand',
} as const

/** Achievement ids the player has unlocked, in Game Center form. */
export function unlockedAchievementIds(
  achievements: Record<string, { unlocked: boolean }>
): string[] {
  return Object.entries(achievements)
    .filter(([, progress]) => progress.unlocked)
    .map(([id]) => gameCenterAchievementId(id))
}

/** The player's records, for the leaderboards. Zero means nothing to send. */
export function leaderboardScores(
  stats: { highestActReached: number; highestSingleHandScore: number },
  lifetime: { highestActReached: number; highestSingleHandScore: number }
) {
  return [
    {
      leaderboardId: LEADERBOARDS.highestAct,
      value: Math.max(stats.highestActReached, lifetime.highestActReached),
    },
    {
      leaderboardId: LEADERBOARDS.bestHand,
      value: Math.round(
        Math.max(stats.highestSingleHandScore, lifetime.highestSingleHandScore)
      ),
    },
  ].filter((score) => Number.isFinite(score.value) && score.value > 0)
}

let reported = new Set<string>()
let sentScores = ''

function sync(banner: boolean): void {
  const { achievements, stats } = useAchievementStore.getState()
  const ids = unlockedAchievementIds(achievements).filter(
    (id) => !reported.has(id)
  )
  if (ids.length > 0) {
    ids.forEach((id) => reported.add(id))
    GameCenter.reportAchievements({ ids, banner }).catch((error: unknown) => {
      ids.forEach((id) => reported.delete(id))
      console.warn('Game Center achievements not sent', error)
    })
  }
  const scores = leaderboardScores(stats, useProgressionStore.getState().stats)
  const key = JSON.stringify(scores)
  if (scores.length > 0 && key !== sentScores) {
    sentScores = key
    GameCenter.submitScores({ scores }).catch((error: unknown) => {
      sentScores = ''
      console.warn('Game Center scores not sent', error)
    })
  }
}

/** Sign in, catch Game Center up on past play, then follow new records. */
export async function startGameCenter(): Promise<void> {
  const { authenticated } = await GameCenter.authenticate()
  if (!authenticated) return
  reported = new Set()
  sentScores = ''
  // Earlier unlocks arrive quietly; new ones show Game Center's banner too.
  sync(false)
  useAchievementStore.subscribe(() => sync(true))
  useProgressionStore.subscribe(() => sync(true))
}
