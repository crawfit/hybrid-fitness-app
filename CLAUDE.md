# CLAUDE.md — Hybrid Fitness

Coaching app for online coach AJ Craw: hybrid running + lifting, an "ALL-IN" Day X/N challenge, daily non-negotiables, and a coach dashboard. Expo SDK 58 · React Native 0.88 · React 19 · TypeScript (strict) · expo-router. One codebase targets iOS, Android and the web (PWA on GitHub Pages).

## Commands

```bash
npm start                 # dev server (Expo Go QR / press w for web)
npm run typecheck         # must pass before committing
npm run build:web         # expo export (web) + scripts/postexport.js → dist/
npx expo install <pkg>    # ALWAYS use this for new deps (SDK-compatible versions)
```

If `expo install` can't reach the Expo API (sandboxed network), take the version from `node_modules/expo/bundledNativeModules.json` and `npm install pkg@<that version>`.

Expo changes between SDKs. Check versioned docs (https://docs.expo.dev/versions/v58.0.0/) rather than relying on memory.

## Architecture

```
src/
  app/                    expo-router routes (every file = a screen; no non-route exports)
    _layout.tsx           root Stack + SessionProvider + dark theme
    index.tsx             redirects by session role → /today or /coach
    sign-in.tsx           mock: pick a demo user
    (client)/             bottom tabs: today, train, run, food, ranks
    (client)/train.tsx    Hevy-style Workout tab: Quick Start + routine folders (coach assignments, library)
    workout/[id].tsx      starter: /workout/<assignedId> | new?template= | new?empty=1 | new?copy=<logId>
    workout/log.tsx       live workout log (full screen, no tab bar)
    workout/add-exercise.tsx  exercise picker (multi-add, ?replace=<exerciseKey>, Create custom)
    workout/save.tsx      Save Workout review → saves completed sets only
    workout/complete.tsx  ?log=<id>&fresh=1 post-save summary, otherwise detail (⋯ Copy / Delete); both: stat row, PR badges, muscle split, streak chips, full log
    workout/history.tsx   Strava-style feed grouped by week (WorkoutFeedCard)
    exercise/[id].tsx     per-exercise records, trend and past sessions
    routine/[id].tsx      routine editor (new | own routine id, ?folder=) — Create/Edit Routine
    routine/explore.tsx   Explore: coach library, Save to My Routines
    run-log.tsx food-add.tsx checkin.tsx progress.tsx timer.tsx
    notifications.tsx settings.tsx share.tsx
    coach/index.tsx       client list with flags
    coach/client/[id].tsx client detail
    coach/assign/[id].tsx Program / Runs / Macros tabs (?tab=program|runs|macros)
  components/             ui.tsx (design-system primitives), charts.tsx (SVG), sheets.tsx (Sheet/ActionSheet/Dialog), ProgressView
    workout/              ExerciseBlock (memoised; live + edit modes), ExerciseSheets (⋯ menu / superset / drag-reorder in ONE sheet),
                          LiveBars (RestBar, ElapsedText, PRBanner, ResumeBar), RoutineCard, ExerciseThumb, ReadOnly,
                          WorkoutSummary (WorkoutFeedCard, PRBadges, MuscleBar, StatRow, bestSet/workingSets helpers)
  data/
    types.ts              domain model (backend-agnostic)
    repository.ts         `Repository` interface: the ONLY data contract
    index.ts              picks the backend from EXPO_PUBLIC_DATA_BACKEND → exports `repo`
    mock/                 MockRepository (in-memory + AsyncStorage), catalog.ts (static), seed.ts (generated history)
    supabase/             client.ts (lazy client, null without keys), supabaseRepository.ts (partial stub)
    food/                 FoodProvider interface + MockFoodProvider + RemoteFoodProvider stub
  lib/                    pure logic: dates, format, scoring (points, streaks, flags), prs (PR rules), runs
  state/                  SessionProvider, useQuery/mutate/invalidate, composite hooks,
                          workout.ts (active-workout store + prefs, routine-editor draft store, ExerciseOps)
  theme/                  colors, spacing, radius, type scale
supabase/schema.sql       target tables + RLS
public/                   PWA manifest, service worker, icons (copied into dist/)
scripts/                  postexport.js (PWA tags, 404.html, .nojekyll), make-icons.js
```

### Data flow

- Screens read with `useQuery((r) => r.someMethod(...), [deps])` and write with `mutate((r) => r.someWrite(...))`. `mutate` calls `invalidate()`, which re-runs every mounted query. There is no other cache.
- Screens **never** import `MockRepository`, `getSupabase` or `@supabase/supabase-js` directly; go through `Repository`.
- Business rules (points, streaks, PR detection, coach flags, compliance, challenge day) live in `src/lib/scoring.ts` as pure functions, so the mock and Supabase implementations (or SQL views) agree. Tune numbers via `POINTS` and `FLAG_RULES`.
- `SessionProvider` renders nothing until the stored session has loaded. `useUserId()` is therefore safe in any screen.
- The **live workout** is not in the Repository until saved. `state/workout.ts` holds it (one at a time, persisted under `hybrid-fitness/active-workout-v2` so it survives minimise and reload; a workout started more than 24 h ago is dropped as abandoned). Mutate it only through its helpers (`updateWorkout`, `updateExercise`, `updateSet`, `toggleSetDone`). `toWorkoutLog()` converts **checked sets only** on Save. Check-off rules: auto-fill empty cells from PREVIOUS or else the target; live PR (`lib/prs.ts`; a first-ever log is never a PR, warm-ups never count); rest auto-starts unless rest is Off or the next set is a drop set.
- Routines: coach templates (`listTemplates`, no ownerId) vs client-built routines (`listRoutines` / `saveRoutine`, ownerId + folderId, exact per-set `setPlan`). `getTemplate(id)` resolves both. Exercise-list editing goes through an `ExerciseOps` (`workoutOps` for the live log, `draftOps` for the routine editor) so ExerciseBlock / ExerciseSheets / the picker (`?target=routine`) serve both.
- Logging performance: nothing in the log screen ticks. Timers live in leaf components (`ElapsedText`, `RestBar`, `PRBanner`); `ExerciseBlock` is `memo`'d with stable callbacks; text inputs keep local state while focused. Keep it that way or typing will drop keystrokes.
- Adding a data capability: add it to `types.ts`, then the `Repository` method, then `MockRepository` (and the seed if needed), then a `todo()` stub (or a real query) in `SupabaseRepository`, then the column in `schema.sql`.

### Conventions

- Dates are local `YYYY-MM-DD` strings (`ISODate`). Use the helpers in `lib/dates.ts`; never `new Date('YYYY-MM-DD')` (that parses as UTC).
- Units are stored metric (kg, km, seconds; pace is seconds per km). Format only at the edge (`lib/format.ts`).
- Styling: colors, spacing, radius and type come from `@/theme`. Build screens from the `components/ui.tsx` primitives (`Screen`, `Card`, `ListGroup`, `ListRow`, `Txt`, `Button`, `Section`, `Segmented`, `ToggleRow`, `Field`, `Pill`, `Stat`, `Thumb`…).
- **Visual direction: Strava-style dark mode** (see the owner's brief). Tokens live only in `src/theme/index.ts` (`palette`, `colors`, `logColors`, `type`, `F`); never hard-code a colour or font.
  - Canvas pure black `#000`; cards a visible grey `#161616` (radius 18, no shadows, no borders); elevated/pill/chips/inputs `#212120`; dividers `#2E2E2C`.
  - Text `#F7F7F7`, secondary `#A0A0A0`, tertiary `#8A8A88`.
  - **One brand accent: true red `#E10600`** (never Strava orange `#FC4C02`): active tab, primary CTAs, selected chips, streak flame, current-period chart series.
  - Semantic colours give it life, sparingly: `performance` teal `#48C0C8` (comparison series, running, km deltas), `effort` purple `#BB6DF7` (training load, lifting points), `gold` `#F5C04A` (PRs, #1, crowns), `success` `#3DDC84` (done/completed), `rank2`/`rank3` silver/bronze, `heart`, `warning`.
  - Font: **Hanken Grotesk** (bundled via `@expo-google-fonts/hanken-grotesk`, loaded in `app/_layout.tsx`). Pick weights by spreading `...F.regular|medium|semibold|bold|extrabold` — never `fontWeight` (custom fonts don't synthesise weights). All numbers tabular; stats use `<Stat>` (label above value) and `Txt v="stat" | "hero"`.
  - Chrome: root tabs use `Screen title=…` → `TopBar` (avatar left → settings, centered title, right = `IconButton circle`). Pushed screens get a centered native header with a circular back button. Bottom nav is the floating glass `PillTabBar`; tab screens reserve `TAB_BAR_SPACE`.
  - Components: `Button` primary = red pill, secondary = outline pill; `Segmented` = pill chips (selected red stroke + soft red fill) or `underline` for primary views; `Badge` for coloured chips; `Avatar id=…` renders the generated faces (`assets/avatars`, `scripts/make-avatars.mjs`).
  - Imagery for mock data is generated, never stock: `MapThumb` (dark map + red route), `LiftCover` (front/back body, worked muscles red), `MealTile` (`src/components/covers.tsx`). Every major card gets an avatar, map or graphic.
  - Ionicons (`-outline` default, filled for active). No emoji in the UI.
  - Train / workout logging keeps the Hevy structure (`logColors`): red exercise names, live duration, Rest Timer label, Finish, Start Routine, Add Exercise, Skip; checked sets green (`success`, green check box + green row wash); PRs gold; set-type glyphs W amber, D teal, F red; set-table headers are the one place uppercase is allowed; the log itself is flat (hairlines, not cards).
- Pushed (non-tab) screens use `<Screen stackTitle="…">` to set the native header; tab screens use `title`/`subtitle`.
- Route files export only the default component (move shared pieces into `components/`).
- Imports use the `@/` alias for `src/`.
- Touch targets are at least 44×44 **real** pixels: react-native-web ignores `hitSlop`, so size the Pressable itself (`IconButton` does this).
- Never open a second Modal from an action in another Modal in the same tick: switch content inside one Sheet (see `ExerciseSheets`) or defer with `setTimeout`.
- Sheets opened inside the live log sit above the rest bar via `SheetAccessory` context.
- Charts are hand-rolled with `react-native-svg` (no chart library) so they work in Expo Go and on the web.
- Only use native modules bundled in Expo Go (see `node_modules/expo/bundledNativeModules.json`) unless the project moves to dev builds.
- Web is a single-page export (`web.output: 'single'`). GitHub Pages serves deep links via the `404.html` copy. `EXPO_PUBLIC_BASE_URL` drives both `experiments.baseUrl` and the PWA paths.

### Demo accounts (mock)

`coach-aj` (coach) and clients `client-jordan` (default, diligent), `client-maya`, `client-tom`, `client-priya` (lapsing on food and steps), `client-sam`, and `client-leo` (flagged on everything; opted out of the leaderboard).

## Verifying changes

1. `npm run typecheck`
2. `CI=1 EXPO_PUBLIC_BASE_URL=/hybrid-fitness-app npm run build:web` (catches bundling errors)
3. For UI work: serve `dist/` under `/hybrid-fitness-app/` and drive it with Playwright at iPhone size. The pre-installed Chromium works with `require('playwright')`.
