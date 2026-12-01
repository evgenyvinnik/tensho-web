# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Tensho (天翔) Mahjong Roguelike** — A web-based React game reinterpreting Riichi Mahjong as a scoring optimization roguelike (inspired by Balatro).

- **Framework:** React 19 (React Compiler installed but off; see `vite.config.ts`)
- **Language:** TypeScript (strict mode)
- **Build:** Vite 8 (Rolldown)
- **Runtime:** Bun
- **Styling:** Tailwind CSS v4
- **State:** Zustand + GameOrchestrator pattern
- **Animations:** React Spring
- **Routing:** React Router v7
- **i18n:** i18next (13 languages)
- **Testing:** Vitest 5 (unit), Playwright (E2E)
- **PWA:** vite-plugin-pwa

See [ARCHITECTURE.MD](ARCHITECTURE.MD) for detailed game design and [ITEM_LIBRARIES.md](ITEM_LIBRARIES.md) for complete item/effect lists.

## Build & Development Commands

```bash
bun install          # Install dependencies
bun run dev          # Start development server (Vite)
bun run build        # TypeScript check + production build
bun run lint         # Run Oxlint
bun run format       # Format code with Prettier
bun run preview      # Preview production build locally
bun run sloc         # Count source lines of code
bun run build:ios    # Build the iOS app's web layer (--mode native) and sync it into ios/
bun run ios:open     # Open the Capacitor Xcode project (ios/App)
bun run build:android  # The same web layer, synced into android/
bun run android:open   # Open the Android project in Android Studio
```

The iOS and Android apps wrap `dist-native` with Capacitor 8 (iOS: Swift
Package Manager, no CocoaPods). That build has no service worker and drops the
original illustration PNGs. `prepare-native-build.mjs <ios|android>` stamps the
package version into the Xcode or Gradle project (`scripts/lib/native-versions.mjs`).
`src/native/` mirrors localStorage into Preferences, because iOS can clear
WebView storage, and restores it before the stores hydrate. Both apps send
`appinactive`/`appactive` (`SceneDelegate.swift`, `MainActivity.java`) so the
music stops on lock. Android's Back (`src/native/androidBack.ts`) closes the top
dialog or popover, else backgrounds the app. The iOS status bar is hidden
through Info.plist. Keep `UIViewControllerBasedStatusBarAppearance` off,
because Capacitor's SystemBars plugin shows the bar again at launch otherwise.
For top spacing, use `var(--safe-top)` and not `env(safe-area-inset-top)`: on
iPhones with a notch or Dynamic Island, the app adds room below the camera
(`src/index.css`). The game is free and shows no ads anywhere: no ad SDK, no
tracking prompt, no consent form. See `docs/ANDROID_RELEASE.md` for Google Play.
The iOS app reports achievements and two leaderboards to Game Center
(`GameCenterPlugin.swift`, `src/native/gameCenter.ts`; IDs are
`com.evgenyvinnik.tensho.achievement.<id>` and never change once shipped). It
embeds an App Clip (`ios/App/AppClip`, bundle `com.evgenyvinnik.tensho.Clip`,
iOS 17+) built from the same sources with `APP_CLIP`: its build phase copies
the web layer without music to stay under 100 MB, it tags its user agent
(`src/native/appClipAgent.ts`), hides the music controls and offers the full
game through SKOverlay. `scripts/compose-store-creatives.mjs` renders the
store header, search and App Clip card art and the Game Center images.

## Testing

### Unit Tests (Vitest)

```bash
bun run test              # Run tests in watch mode
bun run test:run          # Run tests once
bun run test:ui           # Run tests with Vitest UI
bun run test:coverage     # Run tests with coverage report

# Run a single test file
bun run test src/core/Tile.test.ts

# Run tests matching a pattern
bun run test -- --grep "Tile"
```

### E2E Tests (Playwright)

```bash
bun run test:e2e          # Run E2E tests headless
bun run test:e2e:ui       # Run with Playwright UI
bun run test:e2e:headed   # Run in visible browser

# Run a single E2E test file
bunx playwright test e2e/app.spec.ts

# Skip auto-starting dev server (if already running)
SKIP_WEB_SERVER=1 bun run test:e2e
```

Test files: Unit tests use `*.test.ts` in `src/`, E2E tests use `*.spec.ts` in `e2e/`.

## Code Architecture

### Directory Structure

```
src/
├── core/           # Tile, Hand, Meld, Wall, DeadPool, TileModifier - game primitives
├── rules/          # HandValidator, ShantenCalculator, YakuDetector, ScoringEngine
├── systems/        # 22 game systems + RoundManager, PricingCalculator, ShopGenerator
├── config/         # Definition files (charters, mandates, omens, packs, stakes)
├── game/           # GameOrchestrator, ActionProcessor, EventBus, DebuffSystem
├── stores/         # 17 Zustand stores (game, hand, wall, decree, flora, shop, stake, etc.)
├── components/     # React components (tiles/, ui/, effects/, screens/, hand/)
├── animations/     # React Spring animation hooks
├── hooks/          # Custom React hooks
├── router/         # React Router with i18n language-prefixed routes
├── i18n/           # Internationalization configuration
├── styles/         # Theme configuration
└── utils/          # Helpers and asset paths
```

### Import Patterns

Prefer direct imports from individual files over barrel exports (`index.ts` files). Direct imports improve tree-shaking, reduce circular dependency issues, and make the codebase easier to navigate:

```typescript
// Preferred - import from individual files
import { Tile } from './core/Tile'
import { Meld } from './core/Meld'
import { useGameStore } from './stores/gameStore'
import { DecreeSystem } from './systems/DecreeSystem'

// Avoid - importing from barrel files (index.ts)
import { Tile, Meld, Hand, Wall } from './core'
```

### Game Loop Architecture: GameOrchestrator

The game uses a dual-state pattern:

1. **GameOrchestrator** (`src/game/GameOrchestrator.ts`) — Central game loop controller that owns:
   - Complete game state (`OrchestratorState`)
   - Action validation and execution via `ActionProcessor`
   - System integration (DecreeSystem, FlowerSystem, SeasonSystem, RoundManager)
   - Wall/hand management and scoring

2. **Zustand Stores** (`src/stores/`) — UI-focused state slices synced from orchestrator:
   - `gameStore` — Session state (act, round, score, gold, phase)
   - `handStore` — Current hand tiles and melds
   - `wallStore` — Wall and dead wall state
   - `decreeStore` — Active decrees
   - `floraStore` — Collected flowers and active seasons
   - `settingsStore`, `achievementStore`, `stakeStore` — Persisted user data
   - Plus more specialized stores for charters, omens, packs, shop, consumables, progression, table style, and archive

The orchestrator is the source of truth for game logic; stores may reflect orchestrator state for UI binding.

```typescript
import { gameOrchestrator } from './game/GameOrchestrator'

// Start a new run
gameOrchestrator.startNewRun(seed, stake)

// Process player actions
const result = gameOrchestrator.processAction({ type: 'play', tileIds: [...] })

// Get current state
const state = gameOrchestrator.getState()
```

### Core Layers

**Core Layer (`src/core/`)** — Foundation primitives:
- `Tile` class with factory methods for all tile types (suited, honors, bonus)
- `Meld` class for sequences, triplets, quads, pairs
- `Hand` class and `ParsedHand` interface for validated winning hands
- `Wall` class managing draw pile with dead wall

**Rules Layer (`src/rules/`)** — Scoring and validation:
- `YakuDetector` — Pattern matching for 21 yaku definitions
- `ShantenCalculator` — Distance-to-tenpai computation
- `HandValidator` — Legal hand validation
- `ScoringEngine` — Implements the formula: `Final = (Base + Additive) × Multipliers`

**Config Layer (`src/config/`)** — Game content definitions:
- `charterDefinitions` — 32 Imperial Charter definitions (base + upgraded pairs)
- `mandateDefinitions` — 27 Boss Mandate effects and restrictions
- `omenDefinitions` — 23 Omen Tag rewards for skipping rounds
- `packDefinitions` — Blessing Pack types, sizes, and appearance rates
- `stakeDefinitions` — 8 Table Stake tiers with cumulative modifiers

**Systems Layer (`src/systems/`)** — 27 game systems for rule modifiers and roguelike mechanics. Key systems:
- `RoundManager` — Act/Round progression, boss mandates, score targets
- `DecreeSystem` — Rule-bending modifiers (Joker equivalent)
- `FlowerSystem` / `SeasonSystem` — Run-wide and round-scoped effects
- `TeaHouseSystem` / `ShopGenerator` / `PricingCalculator` — Shop mechanics
- `TileModifierSystem` — scores tile Editions (Points, Mult, Lucky ×Mult, Gold, Glass/Steel makes and breaks)
- `FateSealSystem` / `CelestialOrbSystem` / `VoidScriptSystem` — Consumables
- `CharterSystem` / `BlessingPackSystem` / `OmenTagSystem` — Permanent upgrades and rewards
- `TableStakeSystem` / `MandateEffectSystem` — Difficulty and boss restrictions

### Event Bus Pattern

Decoupled communication between game systems:

```typescript
import { eventBus } from './game/EventBus'

eventBus.on('roundStart', (data) => { ... })
eventBus.emit('roundStart', { roundNumber: 1 })
eventBus.once('gameOver', (data) => { ... })
```

Key events: `runStart`, `roundStart`, `roundEnd`, `handPlayed`, `tileDrawn`, `scoreUpdate`, `yakuScored`, `decreeAcquired`, `phaseChanged`, `shopEntered`, `gameOver`.

### Routing

Language-prefixed routes using React Router:
- Pattern: `/:lang/[route]` (e.g., `/en/play`, `/ja/shop`)
- `useAppNavigation()` provides language-aware navigation
- `buildPath(route, lang?)` constructs full paths
- Routes: menu, play, shop, game-over, tutorial, collection, settings, achievements

### Internationalization

- **13 languages:** en, ja, ko, zh-Hans, zh-Hant, es, fr, it, ru, tr, id, th, tl
- Translation files in `src/i18n/locales/`
- `useTranslation()` hook for translated strings
- `changeLanguage(lang)` updates both i18n and URL

### TypeScript Configuration

Strict mode with enhanced linting:
- `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, `noUncheckedSideEffectImports`
- Target: ES2020
- Module: ESNext with bundler resolution

## Key Game Patterns

### Scoring Formula

```
Score  = Points × Mult
Points = tile points + group bonuses + additive bonuses
Mult   = (Yaku or 1) + Orb levels + pattern Mult + 2 per Dragon (4 grouped)
         + Edition +Mult, then Decrees in order (+N adds, ×N
         multiplies), then ×-layers (each Lucky tile's ×1.25–×2 roll)
```

Tile points: suited 5, terminals (1, 9) 10, Winds 50 (100 inside a group),
Dragons 15.
Group bonuses: Pair +15, Sequence +30, Triplet +40, Straight +45 (four) / +60
(five) / +75 (six), Quad +65, Five of a Kind +100, Six of a Kind +150.

A play holds up to six tiles (`MAX_TACTICAL_PLAY_TILES`) unless it is a complete
Mahjong hand. `parsePlay` splits it into the disjoint groups that pay the most,
and `classifyPlay` (`src/rules/PlayPattern.ts`) names the pattern: Pattern Mult
= (groups − 1) + Triplet/Straight-of-four 1, Quad/Straight-of-five 2,
Straight-of-six 3, Five of a Kind 3, Six of a Kind 4; a complete Mahjong hand
adds a flat +4. Five and Six of a Kind are `MeldType.Quad` groups of five or six
tiles (the Wall holds four of each, so they need bought or copied tiles, or a
Wild one). A numbered tile that belongs to no group scores half its tile points;
Honors pay in full loose and double inside a group (`playedTilePoints` /
`dragonMultFor`). `STRUCTURE_POINTS_BY_TYPE` in `ScoringEngine` is the single
source for group values — `PartialHandParser` searches with them and the coach
ranks with them, so do not copy the table.

Secret hands: Three Dragons (one of each Dragon, +60) and Four Winds (one of
each Wind, +65) are `MeldType.Honors` groups with group bonus 2. Only
`parsePlay` finds them (never `parsePartialHand`, so rack groups and the coach
stay quiet), and a play holding one is named after it. The guide lists one
only once `MetaProgressionBridge` records its first play in
`progressionStore.discoveredPatterns`.

### Turns

Each round grants a shared budget of Turns (`TURNS_PER_ROUND` in
`src/game/playRules.ts`, stored as `handsRemaining`). Play hand and REDRAW each
spend one; free redraws (`redrawsRemaining`) are spent first, and the last Turn
is always a play. REDRAW sends any number of selected tiles to the river.
A complete Mahjong hand clears the round at once, whatever it scores, unless a
Boss Mandate blocks the play; Hand Hints point one out in the rack, Wild tiles
included (`findCompleteHandSelection`). There
is no Skip and no single-tile Discard: a Small or Large round cleared with two
Turns to spare earns its Omen. On Stake 2+ from Act 2, the last Turn can be
extended with Gold (`buyTurn`, offered in REDRAW's slot; price
`emergencyTurnCost` in `playRules.ts`: 10 × Act, doubling per purchase in the
round). See `docs/RULE_RESOLUTION.md`.

### Five-Layer Authority Hierarchy

```
Heaven (Seasons) > Court (Decrees) > Nature (Flowers) > Table (Tiles) > Grammar (Yaku)
```

Higher layers override lower in conflict resolution.

### Round Structure

Each Act has 3 rounds: Small (1.0×), Large (1.5×), Boss (2.0×). Boss rounds have mandates (special restrictions). From Red Stake up, Boss targets are 20% higher from Act 2 (`bossTargetMultiplier` in `stakeDefinitions.ts`). Acts 1-8 have defined targets (`BASE_SCORE_TARGETS`); Act 9+ uses endless mode scaling. Saved runs carry a snapshot version; `migrateClassicSnapshot.ts` upgrades older saves and re-reads every saved item from the catalog, so content edits need no per-item migration.

## Domain Terminology

| Balatro | Tensho |
|---------|--------|
| Joker | Decree |
| Blind | Round Mandate |
| Ante | Act |
| Deck | Wall |
| Run | Session |
| Tarot | Fate Seal |
| Planet | Celestial Orb |
| Spectral | Void Script |
| Voucher | Imperial Charter |
| Enhanced card | Special tile |
| Enhancement | Edition |
| Edition (on a Joker) | Finish (on a Decree) |

Player-facing text never says "enhanced", "enhancement", "modifier", "Mark" or
"Stamp" for tiles, and "Seal" alone means a Fate Seal. A special tile holds one
Edition; "Glass tile" / "Stone tile" is the short form for a tile with that
Edition. In code, Editions are still `EnhancementType` (locale keys
`tileMarks.*`), while a Decree's Foil/Holographic/Polychrome/Negative Finish is
`DecreeEdition` (locale keys `editions.*`). Stamps and tile Editions were
retired in snapshot v4 (`migrateClassicSnapshot.ts` folds old tiles).

### Tile Editions

Bonus +30 Points per Act; Mult +4 Mult; Wild counts as every suit; Stone +100
Points, no rank or suit; Gold +3 Gold each time it scores; Lucky rolls ×1.25–×2
Mult and +20–100 Points per round (rolled from the run's `modifiers` stream when
the round starts, or right after the action that made a tile Lucky, and saved
as `state.luckyRolls`; never rolled by a preview, so a seed replays them; the
table shows them through `TileRoundContext`); Glass makes a random
Fate Seal and Steel a random Celestial Orb when played, then each has a 1 in 4
chance to break (shatter / rust away), announced by `TileBrokenToast` from the
`tilesBroken` event.

## UI Design

- **Mobile-first (portrait):** 1080×1920 reference resolution
- **Touch targets:** Minimum 44×44 pixels
- **Hand area:** Bottom-aligned for thumb accessibility
- **Color theme:** Forest green (`#2D5F4A`) primary, orange (`#FF5722`) CTA, golden yellow (`#FFD54F`) accents

## Tailwind CSS v4

This project uses Tailwind CSS v4, which has different import syntax than v3:

```css
/* index.css - v4 uses @import instead of @tailwind directives */
@import "tailwindcss";
```

Configuration is in `tailwind.config.ts`. The v4 API uses CSS-first configuration with `@theme` blocks when needed.

## Adding Game Content

Decrees reward simple plays (pairs, sequences, Triplets, Quads, Straights,
groups); none pays on a Yaku or needs a complete hand. Their play conditions
are `GateCondition`s in `src/systems/types.ts`, checked in `gateAllows`
(`DecreeSystem.ts`).

To add new items (decrees, seals, orbs, etc.), follow the data-driven pattern:

1. **Add definition** to the appropriate config file in `src/config/` (e.g., `decreeDefinitions.ts`)
2. **Add translations** to all 13 locale files in `src/i18n/locales/`
3. **Update the system** if new effect types are needed (e.g., `DecreeSystem.ts`)
4. **Add tests** in corresponding `*.test.ts` files

The item libraries in [ITEM_LIBRARIES.md](ITEM_LIBRARIES.md) serve as the canonical reference for all game content.

