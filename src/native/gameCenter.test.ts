import { describe, expect, it } from 'vitest'
import {
  gameCenterAchievementId,
  LEADERBOARDS,
  leaderboardScores,
  unlockedAchievementIds,
} from './gameCenter'
import { ACHIEVEMENT_DEFINITIONS } from '../stores/achievementStore'
import { isAppClipAgent } from './appClipAgent'

describe('Game Center', () => {
  it('reports only unlocked achievements, under stable identifiers', () => {
    expect(
      unlockedAchievementIds({
        first_steps: { unlocked: true },
        ascending: { unlocked: false },
      })
    ).toEqual(['com.evgenyvinnik.tensho.achievement.first_steps'])
  })

  it('keeps every achievement identifier within Game Center limits', () => {
    for (const { id } of ACHIEVEMENT_DEFINITIONS) {
      const gameCenterId = gameCenterAchievementId(id)
      expect(gameCenterId).toMatch(/^[A-Za-z0-9._]+$/)
      expect(gameCenterId.length).toBeLessThanOrEqual(100)
    }
  })

  it('sends the better of the run and lifetime records, and skips zeros', () => {
    expect(
      leaderboardScores(
        { highestActReached: 3, highestSingleHandScore: 0 },
        { highestActReached: 2, highestSingleHandScore: 0 }
      )
    ).toEqual([{ leaderboardId: LEADERBOARDS.highestAct, value: 3 }])
    expect(
      leaderboardScores(
        { highestActReached: 0, highestSingleHandScore: 1200.4 },
        { highestActReached: 0, highestSingleHandScore: 4500 }
      )
    ).toEqual([{ leaderboardId: LEADERBOARDS.bestHand, value: 4500 }])
  })

  it('recognises the App Clip by its user agent', () => {
    expect(isAppClipAgent('Mozilla/5.0 (iPhone) TenshoAppClip')).toBe(true)
    expect(isAppClipAgent('Mozilla/5.0 (iPhone) AppleWebKit')).toBe(false)
  })
})
