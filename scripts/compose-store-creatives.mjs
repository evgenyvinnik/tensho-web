/** Compose the App Store header and search-results artwork.
 * Renders HTML with Playwright's Chromium, then flattens each frame with
 * ImageMagick 7 (`magick`), because App Store Connect rejects alpha.
 * Run from the repo root: node scripts/compose-store-creatives.mjs
 *
 * Sizes and art safe areas follow Apple's creative-asset specifications:
 * header 21:9 at 3840 × 1646 (safe 1646 × 661, centred) and search results
 * 3:2 at 3840 × 2560 (safe 2168 × 1030, centred). Everything that must read
 * on every device sits inside the safe area; the rest is scenery that only
 * wider placements (iPad, Mac) reveal.
 *
 * It also renders the App Clip card (1800 × 1200, no text: the card prints the
 * clip's title and subtitle) and a 512 × 512 Game Center image for each
 * achievement, framed for Game Center's circular crop.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'

const out = resolve('app-store/creatives/en-US')
const assets = resolve('public/assets')
const url = (path) => pathToFileURL(resolve(assets, path)).href
const tile = (name) => url(`Mahjong/file/png/tiles/${name}.png`)
const fonts = `
  @font-face { font-family: 'LongCang'; src: url('${url('LongCang-Regular.ttf')}'); }
  @font-face { font-family: 'Noto Sans JP'; src: url('${url('NotoSansJP-Regular.ttf')}'); }
`

// A seeded stream keeps the gold dust identical from run to run.
function random(seed) {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 2 ** 32
  }
}

// The table's seigaiha waves, drawn as one repeatable tile.
const waves = (() => {
  const r = 90
  const arcs = []
  for (const [cx, cy] of [
    [0, r], [2 * r, r], [r, 2 * r], [-r, 2 * r], [3 * r, 2 * r],
  ])
    for (const k of [1, 0.78, 0.56, 0.34])
      arcs.push(
        `<circle cx="${cx}" cy="${cy}" r="${r * k}" fill="${k === 1 ? '#0b2a1f' : 'none'}" stroke="#d9b968" stroke-opacity=".07" stroke-width="3"/>`
      )
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${2 * r}" height="${r}" viewBox="0 ${r} ${2 * r} ${r}">${arcs.join('')}</svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
})()

function dust(width, height, count, seed) {
  const next = random(seed)
  let dots = ''
  for (let i = 0; i < count; i++) {
    const size = 1.5 + next() ** 3 * 9
    dots += `<circle cx="${(next() * width).toFixed(0)}" cy="${(next() * height).toFixed(0)}" r="${size.toFixed(1)}" fill="#f2d38a" opacity="${(0.2 + next() * 0.6).toFixed(2)}"/>`
  }
  return dots
}

/** Jade felt, waves, a gold moon arc, red ink in the corners and gold dust. */
function backdrop(width, height, seed) {
  const moon = Math.round(height * 0.62)
  return `
  <div class="felt"></div>
  <div class="waves"></div>
  <svg class="layer" viewBox="0 0 ${width} ${height}">
    <defs>
      <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#fff0b8"/>
        <stop offset=".45" stop-color="#e2b65a"/>
        <stop offset="1" stop-color="#9a6a22"/>
      </linearGradient>
      <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="${Math.round(height / 140)}" result="b"/>
        <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
    </defs>
    <circle cx="${width / 2}" cy="${height * 0.5}" r="${moon}" fill="none"
      stroke="url(#gold)" stroke-width="${Math.round(height / 120)}" stroke-linecap="round"
      stroke-dasharray="${moon * 2.1} ${moon * 4.2}" transform="rotate(-128 ${width / 2} ${height * 0.5})"
      filter="url(#glow)" opacity=".9"/>
    <circle cx="${width / 2}" cy="${height * 0.5}" r="${moon * 1.06}" fill="none"
      stroke="url(#gold)" stroke-width="${Math.round(height / 420)}"
      stroke-dasharray="${moon * 1.2} ${moon * 6}" transform="rotate(20 ${width / 2} ${height * 0.5})"
      opacity=".55"/>
    ${dust(width, height, Math.round((width * height) / 60000), seed)}
  </svg>
  <div class="ink left"></div><div class="ink right"></div>
  <div class="vignette"></div>`
}

const css = (width, height) => `
  ${fonts}
  * { box-sizing: border-box; }
  html, body { margin: 0; width: ${width}px; height: ${height}px; overflow: hidden; background: #04150f; }
  body { position: relative; font-family: 'Noto Sans JP', sans-serif; }
  .felt { position: absolute; inset: 0;
    background: radial-gradient(ellipse 60% 72% at 50% 46%, #1a5640 0%, #0f3828 40%, #071d15 76%, #030e09 100%); }
  .waves { position: absolute; inset: 0; background-image: ${waves}; background-size: 240px 120px;
    mix-blend-mode: screen; opacity: .9;
    -webkit-mask-image: radial-gradient(ellipse 75% 80% at 50% 50%, #000 30%, transparent 100%); }
  .layer { position: absolute; inset: 0; width: 100%; height: 100%; }
  .ink { position: absolute; bottom: -${height * 0.18}px; width: ${height * 0.9}px; height: ${height * 0.5}px;
    background: radial-gradient(ellipse at center, rgba(160, 28, 18, .55), rgba(120, 18, 10, 0) 70%); filter: blur(${height / 60}px); }
  .ink.left { left: -${height * 0.25}px; } .ink.right { right: -${height * 0.25}px; }
  .vignette { position: absolute; inset: 0;
    background: radial-gradient(ellipse 80% 90% at 50% 50%, transparent 55%, rgba(0, 0, 0, .55) 100%); }
  .tile { position: absolute; transform-origin: 50% 50%;
    filter: drop-shadow(0 ${height / 90}px ${height / 60}px rgba(0, 0, 0, .55)); }
  .far { filter: blur(${height / 260}px) brightness(.72) drop-shadow(0 12px 18px rgba(0, 0, 0, .5)); }
  .item { position: absolute; filter: drop-shadow(0 18px 30px rgba(0, 0, 0, .55)); }
  .halo { position: absolute; border-radius: 50%;
    background: radial-gradient(closest-side, rgba(255, 210, 120, .30), rgba(255, 190, 90, .08) 55%, transparent 100%); }
  .chips { position: absolute; transform: translateX(-50%); display: flex; align-items: center; gap: .35em; font-weight: 700;
    font-family: 'SF Mono', Menlo, monospace; color: #fff; }
  .chip { padding: .08em .45em; border-radius: .2em; box-shadow: 0 .08em .25em rgba(0, 0, 0, .5); }
  .points { background: #1f6fb8; } .mult { background: #c3241f; }
  .op { color: #e9dcc0; } .total { color: #ffd54f; text-shadow: 0 .05em .2em rgba(0, 0, 0, .6); }
`

/** Five tiles fanned around a pivot below their centre. */
function fan(names, cx, cy, tileHeight, spread, step) {
  const tileWidth = Math.round((tileHeight * 568) / 711)
  const mid = (names.length - 1) / 2
  return names
    .map((name, i) => {
      const k = i - mid
      const angle = k * spread
      const x = cx + k * step - tileWidth / 2
      const y = cy - tileHeight / 2 + Math.abs(k) ** 1.6 * tileHeight * 0.05
      return `<img class="tile" src="${tile(name)}" style="left:${x}px;top:${y}px;height:${tileHeight}px;transform:rotate(${angle}deg)">`
    })
    .join('')
}

function scatter(items) {
  return items
    .map(({ src, x, y, h, r = 0, far = false, item = false }) =>
      `<img class="${item ? 'item' : 'tile'}${far ? ' far' : ''}" src="${src}" style="left:${x}px;top:${y}px;height:${h}px;transform:rotate(${r}deg)">`
    )
    .join('')
}

const hand = ['Dragons (1)', 'Dragons (1)', 'Dragons (1)', 'Winds (1)', 'Winds (1)']

function header() {
  const [width, height] = [3840, 1646]
  // Safe area: 1646 × 661 at (1097, 493).
  return {
    width, height, name: 'header-3840x1646.png',
    html: `<style>${css(width, height)}</style>
    ${backdrop(width, height, 7)}
    <div class="halo" style="left:${width / 2 - 900}px;top:${height / 2 - 520}px;width:1800px;height:1040px"></div>
    ${scatter([
      { src: tile('Dots (5)'), x: 180, y: 260, h: 380, r: -18, far: true },
      { src: tile('Bamboo (1)'), x: 520, y: 980, h: 330, r: 14, far: true },
      { src: url('illustrations/celestial-orb.png'), x: 640, y: 330, h: 330, item: true },
      { src: tile('Flower (1)'), x: -40, y: 1010, h: 300, r: -8, far: true },
      { src: tile('Dragons (2)'), x: 3290, y: 250, h: 380, r: 16, far: true },
      { src: tile('Seasons (2)'), x: 3530, y: 980, h: 320, r: -12, far: true },
      { src: url('illustrations/fate-seal.png'), x: 2860, y: 900, h: 340, item: true },
      { src: url('illustrations/void-script.png'), x: 3000, y: 300, h: 300, item: true },
    ])}
    ${fan(hand, width / 2, height / 2, 430, 7, 272)}`,
  }
}

function search() {
  const [width, height] = [3840, 2560]
  // Safe area: 2168 × 1030 at (836, 765). Copy left, gameplay right.
  const left = 836
  const top = 765
  const fanX = 2470
  return {
    width, height, name: 'search-3840x2560.png',
    html: `<style>${css(width, height)}
      .copy { position: absolute; left: ${left + 10}px; top: ${top + 150}px; width: 1000px; color: #fff7e1; }
      .kicker { font-size: 56px; letter-spacing: .42em; color: #e3c57e; }
      .title { margin-top: 36px; font: 700 124px/1.08 Georgia, serif; white-space: nowrap; }
      .sub { margin-top: 44px; font-size: 54px; line-height: 1.35; color: #e6ebdc; }
      .label { position: absolute; transform: translateX(-50%); font-size: 64px; color: #ffd54f; letter-spacing: .04em;
        text-shadow: 0 4px 14px rgba(0, 0, 0, .6); }
    </style>
    ${backdrop(width, height, 11)}
    <div class="copy">
      <div class="kicker">TENSHO</div>
      <div class="title">Mahjong meets<br>roguelike.</div>
      <div class="sub">Build scoring hands, collect Decrees and beat the Boss.</div>
    </div>
    <div class="halo" style="left:${fanX - 700}px;top:${1280 - 520}px;width:1400px;height:1040px"></div>
    <div class="label" style="left:${fanX}px;top:${top + 50}px">Full House</div>
    ${fan(hand, fanX, 1270, 340, 6, 190)}
    <div class="chips" style="left:${fanX}px;top:${top + 800}px;font-size:92px">
      <span class="chip points">300</span><span class="op">×</span><span class="chip mult">15</span>
      <span class="op">=</span><span class="total">4,500</span>
    </div>
    ${scatter([
      { src: tile('Dots (5)'), x: 260, y: 330, h: 420, r: -16, far: true },
      { src: tile('Bamboo (1)'), x: 330, y: 1780, h: 400, r: 12, far: true },
      { src: url('illustrations/celestial-orb.png'), x: 3160, y: 380, h: 360, item: true },
      { src: tile('Dragons (2)'), x: 3300, y: 1740, h: 430, r: 15, far: true },
      { src: url('illustrations/fate-seal.png'), x: 1500, y: 1960, h: 340, item: true },
      { src: tile('Seasons (2)'), x: 1700, y: 200, h: 340, r: -10, far: true },
    ])}`,
  }
}

function clipCard() {
  const [width, height] = [1800, 1200]
  return {
    width, height, name: 'app-clip-card-1800x1200.png',
    html: `<style>${css(width, height)}</style>
    ${backdrop(width, height, 5)}
    <div class="halo" style="left:${width / 2 - 620}px;top:${height / 2 - 420}px;width:1240px;height:840px"></div>
    ${scatter([
      { src: tile('Dots (5)'), x: 40, y: 90, h: 250, r: -16, far: true },
      { src: url('illustrations/celestial-orb.png'), x: 90, y: 780, h: 240, item: true },
      { src: tile('Dragons (2)'), x: 1500, y: 120, h: 250, r: 15, far: true },
      { src: url('illustrations/fate-seal.png'), x: 1480, y: 790, h: 240, item: true },
    ])}
    ${fan(hand, width / 2, height / 2, 400, 7, 250)}`,
  }
}

/** One medallion per achievement art file, inside Game Center's circle. */
function achievements() {
  const folder = resolve(assets, 'illustrations/generated/achievements')
  return readdirSync(folder)
    .filter((file) => file.endsWith('.webp'))
    .map((file) => {
      const [width, height] = [512, 512]
      return {
        width, height, dir: 'game-center/achievements', name: file.replace('.webp', '.png'),
        html: `<style>${css(width, height)}
          .ring { position: absolute; inset: 22px; border-radius: 50%;
            border: 10px solid #d7b45f; box-shadow: 0 0 0 4px #5e4416, inset 0 0 40px rgba(0, 0, 0, .55), 0 0 36px rgba(255, 210, 120, .35); }
          .art { position: absolute; left: 106px; top: 106px; width: 300px; height: 300px;
            image-rendering: auto; filter: drop-shadow(0 10px 18px rgba(0, 0, 0, .6)); }
        </style>
        <div class="felt"></div><div class="waves"></div><div class="vignette"></div>
        <div class="halo" style="left:56px;top:56px;width:400px;height:400px"></div>
        <div class="ring"></div>
        <img class="art" src="${url(`illustrations/generated/achievements/${file}`)}">`,
      }
    })
}

if (!existsSync(resolve(assets, 'LongCang-Regular.ttf'))) throw new Error('Run from the repo root')
mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
try {
  for (const frame of [header(), search(), clipCard(), ...achievements()]) {
    const dir = frame.dir ? resolve('app-store', frame.dir) : out
    mkdirSync(dir, { recursive: true })
    const page = await browser.newPage({ viewport: { width: frame.width, height: frame.height } })
    // A file page may load the local tiles and fonts; an inline one may not.
    const html = resolve(dir, `.page-${frame.name}.html`)
    writeFileSync(html, `<!doctype html><html><body>${frame.html}</body></html>`)
    await page.goto(pathToFileURL(html).href, { waitUntil: 'load' })
    await page.evaluate(() => document.fonts.ready)
    const raw = resolve(dir, `.raw-${frame.name}`)
    await page.screenshot({ path: raw, type: 'png' })
    await page.close()
    const target = resolve(dir, frame.name)
    execFileSync('magick', [raw, '-alpha', 'off', '-strip', `PNG24:${target}`])
    rmSync(raw)
    rmSync(html)
    console.log(`${frame.name} ${frame.width}×${frame.height}`)
  }
} finally {
  await browser.close()
}
