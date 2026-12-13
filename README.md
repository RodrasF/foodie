# foodie

[![CI](https://github.com/RodrasF/foodie/actions/workflows/ci.yml/badge.svg)](https://github.com/RodrasF/foodie/actions/workflows/ci.yml)
[![Security Scans](https://github.com/RodrasF/foodie/actions/workflows/security.yml/badge.svg)](https://github.com/RodrasF/foodie/actions/workflows/security.yml)
[![Android APK](https://github.com/RodrasF/foodie/actions/workflows/android-release.yml/badge.svg)](https://github.com/RodrasF/foodie/actions/workflows/android-release.yml)
[![Latest Release](https://img.shields.io/github/v/release/RodrasF/foodie?label=Android%20APK)](https://github.com/RodrasF/foodie/releases/latest)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/RodrasF/foodie/badge)](https://scorecard.dev/viewer/?uri=github.com/RodrasF/foodie)

A minimalist, local-first Android app built with React Native, Expo, and TypeScript to track every food and drink experience (restaurants, bars, individual plates, deliveries, and online store orders).

## Features (V1)

- **Local-first storage:** All reviews, places, categories, order sources, and resized photos stay 100% on-device using SQLite (`expo-sqlite`) and local filesystem storage.
- **2-level Category hierarchy & dynamic fields:** Pre-seeded Place (`Restaurant`, `Bar` + sub-categories, `Cafe`) and Food/Drink (`Dish` + cuisines, `Beer`, `Wine`, `Coffee`, `Drink`, `Dessert`) categories with field inheritance and full customization in Settings.
- **Independent & linked reviews:** Review venues and individual dishes/drinks independently, link plates to a specific venue visit, search places via free OpenStreetMap autocomplete (with custom place and online store fallback), and track both delivery platforms (`Uber Eats`, `Glovo`, `Amazon`, `Online Store`) and specific online store websites.
- **Offline FTS5 search, filter & sort:** Full-text search across food name, category, parent category, place, website, order source, notes, and extra fields, paired with a hierarchical Filter & Sort sheet.
- **Portable `.zip` Backup & Restore:** Export a single `.zip` archive containing versioned `backup.json` and all saved review photos, and restore via **Merge** or **Replace All** with automatic FTS5 index rebuild.
- **Minimalist Light & Dark Mode:** Clean Alabaster (Light) and Obsidian (Dark) themes with System, Light, and Dark persistence.

## Install on Android

Foodie supports **Android 7.0+ (64-bit `arm64-v8a`)**. Signed release APKs are published automatically on [GitHub Releases](https://github.com/RodrasF/foodie/releases/latest).

### Option 1: Automatic updates with Obtainium (Recommended)

[Obtainium](https://github.com/ImranR98/Obtainium/releases) is an open-source Android app updater that fetches signed releases directly from GitHub and notifies you whenever a new version is published.

[![Get it on Obtainium](https://img.shields.io/badge/Get_it_on-Obtainium-121212?style=for-the-badge&logo=android&logoColor=F2EFEA)](https://apps.obtainium.imranr.dev/redirect?r=obtainium://app/%7B%22id%22%3A%22dev.rodrigofrazao.foodie%22%2C%22url%22%3A%22https%3A%2F%2Fgithub.com%2FRodrasF%2Ffoodie%22%2C%22author%22%3A%22RodrasF%22%2C%22name%22%3A%22Foodie%22%7D)

1. Install Obtainium from its [official GitHub Releases](https://github.com/ImranR98/Obtainium/releases) (or [F-Droid](https://f-droid.org/packages/dev.imranr.obtainium.fdroid/)) and allow **"Install unknown apps"** when prompted.
2. Tap the **Get it on Obtainium** button above (or open Obtainium, tap **Add App**, and paste `https://github.com/RodrasF/foodie`).
3. Tap **Install**. Future `vX.Y.Z` releases update in place without losing local reviews or photos.

### Option 2: Direct APK download

Download the latest `foodie-vX.Y.Z.apk` directly from [GitHub Releases](https://github.com/RodrasF/foodie/releases/latest) and open it on your Android device. Each release also includes a `*.apk.sigstore.json` SLSA provenance bundle for independent build verification.

## Documentation

- **Hosted Docs & Interactive Mockups (GitHub Pages):** https://rodrigofrazao.dev/foodie/
  - V1 Interactive UI Mockups: [docs/mockups/v1-mockups.html](docs/mockups/v1-mockups.html)
  - V1 Architecture & Data Model ADR: [docs/adr/0001-v1-architecture-and-data-model.md](docs/adr/0001-v1-architecture-and-data-model.md)
- **Contributing Guidelines:** [CONTRIBUTING.md](CONTRIBUTING.md)

## Local Development Setup

### Prerequisites

- **Node.js** (LTS 22+ recommended) and **npm**
- **Android Studio** with Android SDK Platform Tools (`adb`) and an Android Virtual Device (AVD)

### Install & Run on Android Emulator

```bash
npm install
npm run android
```

1. Start an Android Virtual Device in Android Studio (or via `emulator -avd <avd-name>`).
2. Run `npm run android` to start the Metro bundler and open Foodie in Expo Go on the emulator.

### Useful Scripts

- `npm start`: Start Expo dev server
- `npm run android`: Start Expo dev server and launch on connected Android emulator/device
- `npm run typecheck`: Run TypeScript strict compiler checks
- `npm run lint`: Run ESLint with Expo configuration
- `npm test`: Run Jest unit and component tests
- `npm run check`: Run typecheck, lint, and tests together (same checks executed on PRs)

## Android APK Releases

Signed Android release APKs are published on demand via [.github/workflows/android-release.yml](.github/workflows/android-release.yml) (**Actions -> Build and Release Android APK -> Run workflow** on `main`, or `gh workflow run android-release.yml --ref main`), allowing multiple merged PRs to be grouped into a single versioned GitHub Release (`v[major].[minor].[patch]`, e.g. `v1.1.0`, `v1.1.1`, `v1.2.0`) with `foodie-v[major].[minor].[patch].apk`:

- Release jobs only execute on `refs/heads/main` and skip cleanly if there are no new commits since the latest `vX.Y.Z` tag.
- First release uses `expo.version` from `app.json` (`v1.0.0`).
- Each release auto-increments from the latest `vX.Y.Z` tag across all commits since that tag using Conventional Commits (`fix:`/`chore:`/`ci:` -> patch, `feat:` -> minor, `type!:` or `BREAKING CHANGE:` -> major), bundles all merged PRs into the generated release notes, and derives an always-increasing Android `versionCode` (`major * 10000 + minor * 100 + patch`) so updates install in place without losing local data.
- Minimum supported Android version: **Android 7.0 (API 24 / `minSdk 24`)**, targeting **Android 16 (`targetSdk 36`)** on 64-bit phones (`arm64-v8a`).
- Release builds use Gradle caching (`--build-cache`), resource shrinking, and exclude unused transitive native modules (`react-native-reanimated`, `react-native-worklets`, `react-native-gesture-handler`) via `expo.autolinking.android.exclude` in `package.json`, guarded by an automated test in `src/utils/android-release-signing.test.ts` that fails CI if any excluded module or drawer layout is imported in `src/`.

Required GitHub Actions repository secrets:
- `ANDROID_KEYSTORE_BASE64`: Base64-encoded PKCS12 release keystore
- `ANDROID_KEYSTORE_PASSWORD`: Keystore password
- `ANDROID_KEY_ALIAS`: Signing key alias
- `ANDROID_KEY_PASSWORD`: Signing key password

## Security & Supply-Chain Hardening

- **npm install hardening ([.npmrc](.npmrc)):** Disables third-party lifecycle scripts (`ignore-scripts=true`) and requires a 7-day release cooldown (`min-release-age=7`) before installing newly published npm versions.
- **Automated security scans ([.github/workflows/security.yml](.github/workflows/security.yml)):** Runs GitHub CodeQL (`javascript-typescript` and `actions`), PR Dependency Review (blocking high/critical vulnerabilities), production `npm audit --omit=dev --audit-level=high`, and **OpenSSF Scorecard** (publishing live supply-chain health scores to GitHub Security and the README badge).
- **Socket.dev behavioral scanning ([socket.yml](socket.yml)):** Configured to scan `package.json` and `package-lock.json` changes for supply-chain red flags once the [Socket Security GitHub App](https://github.com/apps/socket-security) is installed on the repository.
- **Dependabot ([.github/dependabot.yml](.github/dependabot.yml)):** Opens grouped weekly PRs on Saturdays with a 7-day release cooldown for both `npm` packages and SHA-pinned GitHub Actions, alongside GitHub Dependabot Security Updates and Secret Scanning with Push Protection.
- **Signed APK provenance & policy ([SECURITY.md](SECURITY.md)):** Every Android release APK is signed with the release keystore and ships with a verifiable SLSA/Sigstore build provenance bundle (`*.sigstore.json`).

## Project Structure

```text
├── .github/workflows/   # CI checks, Android APK release builds, and GitHub Pages docs deploy
├── assets/              # App icons and splash assets
├── docs/                # Architecture Decision Records (ADRs) and interactive UI mockups
├── plugins/             # Expo config plugins (Android release signing, versionName, and versionCode)
├── scripts/             # Release helper scripts (Conventional Commits semver calculation)
├── src/
│   ├── app/             # Expo Router file-based routes only
│   ├── components/      # Shared UI primitives and colocated tests
│   ├── db/              # SQLite + Drizzle schema, migrations, seed data, FTS5 search, backup engine, and repositories
│   ├── hooks/           # Shared React hooks (theme, etc.)
│   ├── screens/         # Screen implementations (Journal, Places, Review Detail, Composer, Settings)
│   ├── theme/           # Light & Dark Mode design tokens (colors, spacing, radius, typography)
│   └── utils/           # Photo storage, .zip backup share/picker bridge, GPS/Nominatim helper, formatting, and tests
├── app.json             # Expo configuration (Android-first)
├── CONTRIBUTING.md      # Branching, Conventional Commits, PR checks, and doc rules
└── jest.config.js       # Jest + jest-expo test configuration
```
