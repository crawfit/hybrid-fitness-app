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
    workout/overview.tsx  ?assigned=<id> | ?template=<id>: header photo, exercises (thumb, sets × reps), red Start Workout
    workout/log.tsx       live workout log (full screen, no tab bar): one exercise/superset per page, swipe or Previous/Next, last page = Finish
    workout/add-exercise.tsx  exercise picker (multi-add, ?replace=<exerciseKey>, Create custom)
    workout/save.tsx      Save Workout review → saves completed sets only
    workout/complete.tsx  ?log=<id>&fresh=1 celebration (Celebration: confetti, trophy, PRs) → post-save summary, otherwise detail (⋯ Copy / Delete); both: stat row, PR badges, muscle split, streak chips, full log
    workout/history.tsx   Strava-style feed grouped by week (WorkoutFeedCard)
    exercise/[id].tsx     per-exercise records, trend and past sessions
    routine/[id].tsx      routine editor (new | own routine id, ?folder=) — Create/Edit Routine
    routine/explore.tsx   Explore: coach library, Save to My Routines
    (client)/food.tsx     food log day view: 4-up totals bar, meals with subtotals, ⋯ / long-press = copy to Today/Tomorrow, save as meal, delete
    food-add.tsx          add food (?meal=&date= | ?entry=<id> to edit): Search / Scan / Quick Add / My Foods tabs, FoodDetailSheet, Your Plate tray
    run-log.tsx checkin.tsx progress.tsx timer.tsx
    notifications.tsx settings.tsx share.tsx
    coach/index.tsx       client list with flags
    coach/client/[id].tsx client detail
    coach/assign/[id].tsx Program / Runs / Macros tabs (?tab=program|runs|macros)
  components/             ui.tsx (design-system primitives), charts.tsx (SVG), sheets.tsx (Sheet/ActionSheet/Dialog), ProgressView
    workout/              ExerciseBlock (memoised; live + edit modes), ExerciseSheets (⋯ menu / superset / drag-reorder in ONE sheet),
                          LiveBars (RestBar, ElapsedText, PRBanner, ResumeBar), RoutineCard, ExerciseThumb, ReadOnly,
                          WorkoutSummary (WorkoutFeedCard, PRBadges, MuscleBar, StatRow, bestSet/workingSets helpers), Celebration
  data/
    types.ts              domain model (backend-agnostic)
    repository.ts         `Repository` interface: the ONLY data contract
    index.ts              picks the backend from EXPO_PUBLIC_DATA_BACKEND → exports `repo`
    mock/                 MockRepository (in-memory + AsyncStorage), catalog.ts (static), seed.ts (generated history)
    supabase/             client.ts (lazy client, null without keys), supabaseRepository.ts (partial stub)
    food/                 common-foods.json (≈350 USDA whole foods, per 100 g + human portions; built by scripts/make-food-db.mjs),
                          common.ts (bundle search/ranking), openFoodFacts.ts (branded search + barcodes, cached, no key),
                          nutrition.ts (nutrientsFor, entryFrom, foodFromEntry, macroShort, portionText)
  lib/                    pure logic: dates, format, scoring (points, streaks, flags), prs (PR rules), runs
  state/                  SessionProvider, useQuery/mutate/invalidate, composite hooks, plate.ts (Your Plate tray store),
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
- **Food**: entries store kcal/macros PER UNIT (`portion` + `grams`) and `servings` = quantity; totals use `sumMacros`. Entries carry a `food` snapshot so they can be edited and re-logged. Search sections, in order: History → Favorites & My Foods → Common (offline bundle) → Branded (Open Food Facts). OFF: search `https://search.openfoodfacts.org/search?q=…&page_size=25` (world.openfoodfacts.org search returns 503), barcode `https://world.openfoodfacts.org/api/v2/product/<code>.json`; 300 ms debounce, AsyncStorage cache, errors degrade to an offline notice (the bundle keeps working). Never add a food API that needs a key in the client. Barcode camera: `components/food/BarcodeCamera.native.tsx` (expo-camera); the web build uses manual barcode entry.
- Adding a data capability: add it to `types.ts`, then the `Repository` method, then `MockRepository` (and the seed if needed), then a `todo()` stub (or a real query) in `SupabaseRepository`, then the column in `schema.sql`.

### Conventions

- Dates are local `YYYY-MM-DD` strings (`ISODate`). Use the helpers in `lib/dates.ts`; never `new Date('YYYY-MM-DD')` (that parses as UTC).
- Units are stored metric (kg, km, seconds; pace is seconds per km). Format only at the edge (`lib/format.ts`).
- Styling: colors, spacing, radius and type come from `@/theme`. Build screens from the `components/ui.tsx` primitives (`Screen`, `Card`, `ListGroup`, `ListRow`, `Txt`, `Button`, `Section`, `Segmented`, `ToggleRow`, `Field`, `Pill`, `Stat`, `Thumb`…).
- **Visual direction: dark theme, Everfit-style layout** (owner's brief). Tokens live only in `src/theme/index.ts` (`palette`, `colors`, `logColors`, `type`, `F`); never hard-code a colour or font.
  - Canvas pure black `#000`; cards `#161616`, radius 16-20, padding 16-20, **1px `#262626` border** (`colors.cardBorder`), no shadows; elevated/chips/inputs `#212120`; dividers `#2E2E2C`.
  - Text `#F7F7F7`, secondary `#A0A0A0`, tertiary `#8A8A88`. Text on photos uses `colors.onPhoto` / `onPhotoDim`, chips on photos `colors.scrim`.
  - **One brand accent: true red `#E10600`**: active tab, primary CTAs (Start, Start Workout, Finish), selected chips, streak flame, active-set bar, current page segment.
  - Semantic colours, sparingly: `success` `#3DDC84` (checked sets, done tasks, completed pages), `gold` `#F5C04A` (PRs, badges, #1), `performance` teal / `effort` purple (stats, rings, comparisons), `rank2`/`rank3`, `heart`, `warning`.
  - Font: **Plus Jakarta Sans** (`@expo-google-fonts/plus-jakarta-sans`, loaded in `app/_layout.tsx`). Weights by spreading `...F.regular|medium|semibold|bold|extrabold`, never `fontWeight`. Scale: `type.page` 30/700 page titles, `type.title` 20/600 section titles, `type.body` 15, `type.kicker` 12/600 UPPERCASE letter-spaced; numbers tabular, stats via `<Stat>` / `Txt v="stat"`.
  - Chrome: Today / Train / Food / Ranks use `Screen title large kicker=…` (big left title, kicker above, circle buttons + avatar right). Run keeps the centered `TopBar` (Run tab is frozen). Pushed screens: centered native header with a circular back button. Bottom nav: floating `PillTabBar` (icons + labels, active tab red, nothing else); tab screens reserve `TAB_BAR_SPACE`.
  - Home (Today): kicker date + "Hello <name>!", ONE hero card (full-bleed `PhotoCover` + gradient, name, duration / exercises / sets, big red Start → starter; tap → overview), then compact cards: tasks (round check circles), macros (P/C/F mini rings), steps / weight. One focal action.
  - Imagery is generated, never stock: `PhotoCover` + `gymPhotoFor(name)` use `assets/images/gym/*.jpg` — **placeholders** rendered by `scripts/make-gym-images.js`; swap in real photos with the same file names (see that folder's README). `ExerciseThumb` / `MuscleFigureTile` (rounded-square body figure, worked muscle red), `ExerciseMedia` (logger media frame), `MapThumb`, `LiftCover`, `MealTile` (`src/components/covers.tsx`).
  - Ionicons (`-outline` default, filled for active). No emoji in the UI.
  - Logger (`logColors`): paged (one exercise / superset per page, segmented progress on top, swipe or Previous/Next, final Finish page with a big Finish Workout button). Each page: `ExerciseMedia`, then `ExerciseBlock` — SET / PREV / KG / REPS (+RPE) with 44pt cells, **round check buttons that turn green**, green row wash, a thin red bar on the active (first unchecked) set, **Mark all**, dashed Add Set row. Rest: `RestBar` shows a full-width panel with a large ring, -15s / Skip / +15s and Hide (collapses to the one-line bar; sheets use `RestBar compact`). PRs gold; set glyphs W amber, D teal, F red; set-table headers are the one place uppercase is allowed besides kickers. Saving shows `Celebration` before the summary.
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
