# foodie

A minimalist, local-first Android app built with React Native, Expo, and TypeScript to track every food and drink experience (restaurants, bars, individual plates, deliveries, and online store orders).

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

## Project Structure

```text
├── .github/workflows/   # CI checks (typecheck, lint, tests) and GitHub Pages docs deploy
├── assets/              # App icons and splash assets
├── docs/                # Architecture Decision Records (ADRs) and interactive UI mockups
├── src/
│   ├── app/             # Expo Router file-based routes only
│   ├── components/      # Shared UI primitives and colocated tests
│   ├── db/              # SQLite + Drizzle schema, migrations, seed data, FTS5 search, and repositories
│   ├── hooks/           # Shared React hooks (theme, etc.)
│   ├── screens/         # Screen implementations (Journal, Places, Review Detail, Composer, Settings)
│   ├── theme/           # Light & Dark Mode design tokens (colors, spacing, radius, typography)
│   └── utils/           # Photo storage, GPS/Nominatim location helper, formatting, and tests
├── app.json             # Expo configuration (Android-first)
├── CONTRIBUTING.md      # Branching, Conventional Commits, PR checks, and doc rules
└── jest.config.js       # Jest + jest-expo test configuration
```
