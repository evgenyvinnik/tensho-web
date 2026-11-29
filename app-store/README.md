# App Store listing

Tensho ships one iOS build for iPhone and iPad (`com.evgenyvinnik.tensho`,
iOS 16.4+). iPhone uses portrait. iPad supports portrait and landscape.

## Contents

| Path | Use |
|------|-----|
| `metadata/en-US/*.txt` | English (U.S.) product page fields, support URL and privacy policy URL. |
| `metadata/review_information/notes.txt` | Instructions for App Review to start a run, score a hand and visit the shop. Sign-in required is **No**. |
| `metadata/copyright.txt` | Copyright field. |
| `screenshots/en-US/iphone-1320x2868-*.png` | The 6.9" iPhone set. |
| `screenshots/en-US/iphone-1206x2622-*.png` | The 6.3" iPhone set. |
| `art/app-icon-1024.png` | The icon master. It is already installed as `ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png`. |
| `art/store-background.png` | The jade-and-gold background behind the screenshot headlines. |
| `captures/` | The simulator captures shown inside each screenshot. |

The store icon comes from the uploaded build, not from a separate upload, so
the new icon goes live with the next archive.

## Screenshots

| # | Headline | Subline | Capture |
|---|----------|---------|---------|
| 1 | Build your hand. / Find your edge. | A fresh take on mahjong strategy | `01-full-house.png`: a Full House selected, 325 × 17 = 5,525 |
| 2 | Shape your run. / Choose your path. | Pick upgrades for your next challenge | `02-tea-house.png`: the Tea House after Round 1 |
| 3 | Bend the rules. / Build your strategy. | Discover powerful Decree combinations | `03-decree-details.png`: Simples Dispensation's details |
| 4 | Learn the patterns. / Find your own way. | Explore the in-game Codex | `04-codex-sequences.png`: Codex, Hand Building, Sequences |

The captures come from ordinary play in the iOS app on the iPhone 17 Pro
simulator (1206 × 2622), with the status bar fixed at 09:41 and full battery.
They were taken on 30 October 2026, so if any of these screens change before
you submit, capture that screen again with:

```bash
xcrun simctl io booted screenshot --type=png app-store/captures/<name>.png
```

Then rebuild both sets. This needs ImageMagick 7 (`magick`):

```bash
node scripts/compose-store-screenshots.mjs
```

The headlines and sublines live in that script.

## Build and export

Use Xcode 26 or later with the iOS 26 SDK for this release. Build from the
checkout intended for distribution. From the repository root, run:

```sh
bun install --frozen-lockfile
bun run build:ios
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Release \
  -destination 'generic/platform=iOS' -onlyUsePackageVersionsFromResolvedFile \
  -archivePath ios/App/output/Tensho.xcarchive DEVELOPMENT_TEAM="$APPLE_TEAM_ID" archive
xcodebuild -exportArchive -archivePath ios/App/output/Tensho.xcarchive \
  -exportOptionsPlist app-store/ExportOptions.plist -exportPath ios/App/output/app-store
```

Set `APPLE_TEAM_ID` to the team that owns the bundle ID. If the distribution
profile needs renewal, Xcode can obtain it with `-allowProvisioningUpdates`.
The export writes a local IPA. In Organizer, select the archive, choose
Distribute App, then App Store Connect to upload. The version in App Store
Connect must match the archive's `CFBundleShortVersionString`.

## App Store Connect fields

| Field | Entry |
|---|---|
| Primary language | English (U.S.) |
| Category | Games · Strategy and Puzzle |
| Price | Free |
| App Privacy | Data Not Collected. The native app bundles its assets, saves progress locally and has no ads, analytics or accounts. |
| Export compliance | The archive declares `ITSAppUsesNonExemptEncryption = false`. |
| Support | The public GitHub issue tracker is the game's support channel. |
| Review contact | Enter the account owner's available review contact, email and international-format phone number privately in App Store Connect. |

When completing the age-rating questionnaire, disclose the Tea House's
randomized Blessing Packs under Loot Boxes. Players buy packs with Gold earned
in the run. There are no purchases with money or cash prizes. The table's Stake
selector changes the difficulty. App Store Connect calculates ratings by region.
[Apple’s age-rating definitions](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions/)

Before sending the version for review, check that the published policy matches
`public/privacy/index.html`; every push to `main` redeploys it.
[Public privacy policy](https://tensho.app/privacy/)
