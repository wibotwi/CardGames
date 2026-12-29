# CardGames — Agent Guide

Expo / React Native (0.88) TypeScript monorepo (`npm` workspaces):
- `packages/card-core` (`@card-games/core`): shared card/deck/shuffle logic, suit/partner naming helpers, AsyncStorage helpers.
- `packages/card-ui` (`@card-games/ui`): shared card faces/backs, `PlayingCard`, pickers, `TabbedRulesModal`, `AnimatedTableCard`, `PALETTE`, haptics.
- `apps/kozel` (`com.wibotwi.kozel`), `apps/durak` (`com.wibotwi.durak`) & `apps/seep` (`com.wibotwi.seep`): standalone Android apps.

## Verification
Run before committing:
```bash
npm run typecheck && npm test
```

## APK Build & Upload Preferences
- **Do not build APKs automatically** — wait until the user asks to build (fixes are often batched).
- **Build only the app you are working on** — never build all APKs unless the user explicitly asks for all.
- Before building a release, bump `version` in `apps/<app>/package.json` & `apps/<app>/app.json` and increment `android.versionCode`.
- Build with `./scripts/build-apk.sh <app>` (uses ARM-only `armeabi-v7a,arm64-v8a` by default, output in `dist/`).
- **Upload location:** commit `<app>-v<version>.apk` to the **`apk` branch** of `wibotwi/CardGames` (using a temporary git worktree) and create/update the matching GitHub Release `<app>-v<version>`.
- Always give the user the direct raw download link (no redirect):
  `https://raw.githubusercontent.com/wibotwi/CardGames/apk/<app>-v<version>.apk`

## Conventions & Gotchas
- **Git:** Multiple sessions may work on this repo — `git fetch` / `git pull --rebase origin main` before pushing.
- **Android suit glyphs:** Always append `\uFE0E` after `♣`, `♠`, `♥`, `♦` so Android renders ink colors instead of emoji.
- **Shared naming:** Use `getSuitName`/`getSuitNames` (respects RU-only `Трефы` vs `Крести`) and `formatPartnerName` (`Борис (напарник)` / `Boris (partner)`).
- **Settings layout:**
  - Put per-bot AI difficulty **only** in New Game setup (preselecting previous choices) and in-game Settings; never in main-menu Settings and no common/overall AI difficulty selector.
  - Put game rules in the **Game Rules** submenu (Kozel).
  - Put **Advanced** items (animation speed, bot speed right after it, card sorting, RU-only `Трефы`/`Крести`, Kozel `♣7`/`♣6`) in the **Advanced** submenu.
- **React Native 0.88:** Avoid `StyleSheet.absoluteFillObject`; use `React.ComponentRef<typeof ScrollView>` for refs.
