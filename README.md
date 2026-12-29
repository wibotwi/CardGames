# CardGames Monorepo

Shared React Native / Expo monorepo for classic card games, built with npm workspaces + TypeScript.

## Structure

- `packages/card-core` (`@card-games/core`): Shared `Suit`, `Rank` (`2`–`A`), `Card` types, standard 24/32/36/52-card deck generators, Fisher-Yates shuffle, RU/EN suit/rank labels, and typed `AsyncStorage` JSON helpers.
- `packages/card-ui` (`@card-games/ui`): Shared illustrated playing card face decks (Classic, Russian Atlas, Modern 4-Color), 8 patterned card backs, `PlayingCard`, `CardBack`, `CardFacePickerModal`, `CardBackPickerModal`, `TabbedRulesModal`, responsive `useTableLayout`, felt `PALETTE`, and haptic feedback helpers.
- `apps/kozel` (`com.wibotwi.kozel`): **Kozel (Козёл)** 2v2 Russian trick-taking card game.
- `apps/durak` (`com.wibotwi.durak`): **Durak (Дурак)** — Подкидной & Переводной, 24/36/52 decks, 2–4 players, Easy/Medium/Hard AI.
- `apps/seep` (`com.wibotwi.seep`): **Seep (Сип)** — Classic Northern Indian 100-point fishing & houses (Ghar / Pukka) card game, 2v2 Partnership & 1v1 Duel, Baazi scoring, Easy/Medium/Hard AI.

## Commands

```bash
npm install
npm run typecheck        # Type-check all apps & packages
npm test                 # Run Vitest suites across all apps
npm run durak:build-apk  # Build ARM-only release APK into dist/ (~35 MB)
npm run kozel:build-apk  # Build ARM-only release APK into dist/ (~35 MB)
npm run seep:build-apk    # Build ARM-only release APK into dist/ (~35 MB)
npm run build-apk:all    # Build ARM-only release APKs for all apps
```

Override ABIs if needed (e.g. 64-bit phones only, ~24 MB):

```bash
./scripts/build-apk.sh durak --abis arm64-v8a
```
