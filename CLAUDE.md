# CLAUDE.md — Hybrid Fitness

Coaching app for online coach AJ Craw: hybrid running + lifting, an "ALL-IN" Day X/N challenge, daily non-negotiables, Aura-style levels built on four pillars (Run, Lift, Fuel, Mind), and a coach dashboard. Expo SDK 58 · React Native 0.88 · React 19 · TypeScript (strict) · expo-router. One codebase targets iOS, Android and the web (PWA on GitHub Pages).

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
    (client)/             bottom tabs in this order: today, run, train, food, me
    (client)/today.tsx    level hero (Lvl N, XP bar, streak), checklist grouped by pillar, macros, steps
    (client)/me.tsx       profile: avatar in gold laurel + title (title picker), counters, streak dots, 2 × 2 pillar scores
    ranks.tsx             team leaderboard (pushed from Me)
    (client)/run.tsx      Runna-style plan: Week X of N header (km done / planned, plan bar, Mon–Sun strip, week ‹ ›), session rows (SessionRow), Hyrox/rest days (RunPlan.otherDays), recent runs
    run-session/[id].tsx  workout detail: stats, StepBar (width = time, height + colour = intensity), StepList (repeat blocks), coach notes, red Log this run / View summary
    run-summary.tsx       ?log=<runLogId>: distance/time/avg pace/avg HR, workout score ring, route-map placeholder, per-km splits vs step targets (green on target, amber fast/slow)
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
    run-log.tsx           manual log (?assigned=<id>) with optional per-km splits → replaces itself with /run-summary
    checkin.tsx progress.tsx timer.tsx
    notifications.tsx settings.tsx share.tsx
    coach/index.tsx       client list with flags
    coach/client/[id].tsx client detail
    coach/assign/[id].tsx Program / Runs / Macros tabs (?tab=program|runs|macros)
  components/             ui.tsx (design-system primitives), charts.tsx (SVG), sheets.tsx (Sheet/ActionSheet/Dialog), ProgressView
    game/                 GameBits (GradientBar, GradientCheck, HeroCover + grain, Laurel, XpBar, ChecklistItem, PillarCard, StreakCard), HabitEditor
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
  lib/                    pure logic: dates, format, scoring (points, streaks, flags), prs (PR rules), xp (levels, pillars, XP, streak, titles), runs (RUN_TYPE_META, INTENSITY_META, sessionItems/flattenSteps/workoutTotals, reviewSplits/targetFor/workoutScore, sessionStatus),
                          routines (plannedSetCount / routineSummary — the one source for exercise & set counts)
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
- **Running** (main focus; Runna-style). Recording happens on the Apple Watch: there is no in-app GPS. `RunPlan` (name, startDate Monday of week 1, weeks, otherDays) → `AssignedRun` sessions (`planId`, `week`, `title`, `steps: RunWorkoutItem[]` = `RunStep` | `RunRepeat`; each step has distance OR time, an intensity and a target pace or range) → `RunLog` (`splits: RunSplit[]` per km, `laps: RunLap[]` per step with `stepId` + `rep` for rep sessions, `source` manual | apple_health | strava | garmin, `externalId`, `startedAt`, `routePolyline`). Imports later just write RunLogs with splits / laps. `reviewRun` judges rep sessions (any repeat block) per rep from laps against that step's own target, and other runs per km against the steps by cumulative distance (`reviewSplits`, ±10 s/km on single-pace steps); the score text counts reps or km, never rows. Logging never completes a future session: the run is dated today and counts for today's session or as an extra run (`run-log.tsx`). Sessions without steps get one synthesised step (`sessionItems`). Intensity colours are theme tokens (`intensity*`, `onTarget`, `offTarget`). Demo: `data/mock/runPlan.ts` builds Jordan's "Sub-50 10K" (week 4 of 12: Mon easy, Tue CV intervals / threshold / tempo rotation, Wed Hyrox, Thu easy, Fri easy 5K, Sat long, Sun off) with split/lap data, deterministic amber cases (CV rep 1 too fast, odd-week long runs fade) and one missed run; stored v5 data gets it through a load-time migration (`addRunPlan`, re-run when `PLAN_SEED_VERSION` changes; user-logged runs stay linked), no reseed.
- **Levels and XP** (`lib/xp.ts`, all numbers in `XP`): XP is **derived**, never stored. `gameState(input, day)` replays the client's runs, workouts, food, steps and ticks into `XpEvent`s on top of `GameProfile.baseXp`. Screens read `getGameState` only. Stored: `GameProfile` (baseXp, checklist, titleId) and `PillarLog` (manual ticks). Level n → n+1 needs 100 × (n + 20) xp. A session logged on another day pays out once, on its planned day. Items with `challengeHabitId` are ticked through `toggleHabit` so the ALL-IN challenge stays in step; food and step writes mirror protein / steps onto it (`withChallengeSync`), and a day with nothing planned shows "Rest day, as planned" (ticks `h-train`). Never delete a habit: set `removedOn`, or its XP vanishes. Streak = one item in every pillar that has any that day, or `XP.streakMinXp`. Leaderboard points (`lib/scoring.ts`) are separate. Demo levels: `data/mock/game.ts`; stored v5 data gets them through a load-time migration (`addGame`), no reseed.
- Adding a data capability: add it to `types.ts`, then the `Repository` method, then `MockRepository` (and the seed if needed), then a `todo()` stub (or a real query) in `SupabaseRepository`, then the column in `schema.sql`.

### Conventions

- Dates are local `YYYY-MM-DD` strings (`ISODate`). Use the helpers in `lib/dates.ts`; never `new Date('YYYY-MM-DD')` (that parses as UTC).
- Units are stored metric (kg, km, seconds; pace is seconds per km). Format only at the edge (`lib/format.ts`).
- Styling: colors, spacing, radius and type come from `@/theme`. Build screens from the `components/ui.tsx` primitives (`Screen`, `Card`, `ListGroup`, `ListRow`, `Txt`, `Button`, `Section`, `Segmented`, `ToggleRow`, `Field`, `Pill`, `Stat`, `Thumb`…).
- **Visual direction: MacroFactor-style dark UI with Aura touches** (owner's brief). Tokens live only in `src/theme/index.ts` (`palette`, `colors`, `logColors`, `type`, `fontSize`, `F`, `spacing`, `radius`); never hard-code a colour, font or size in a screen.
  - Surfaces step up instead of borders/shadows: page `#141414`, cards `#1F1F1F`, raised `#2A2A2A` (sheets, secondary buttons, tab bar), chips/inputs `#383838`. **No borders around cards**; 0.5 px dividers (`hairline`): `#2C2C2C` on the page, `#333333` inside cards.
  - Text `#F2F2F2` / `#A3A3A3` / `#6B6B6B`. Text on photos: `colors.onPhoto` / `onPhotoDim`; photos sit under a flat `photoShade` (no gradients).
  - **Red `#E8202A` is the main CTA (at most one per screen) plus the game layer**: XP / pillar bars, checklist checks and streak dots (red-to-dark gradients, `gradFrom|gradMid|gradTo`, via `GradientBar` / `GradientCheck`). Nowhere else. Active tab, selected chips/segments, current set/page, progress and charts are white/neutral (`colors.selected`, `selectedFill`, `logColors.current`, `colors.chart`). Strong actions on overlays use `Button variant="inverse"` (white pill); dialog primaries are white too.
  - Data colours everywhere: protein `#6E9BF5`, carbs `#5FC48A`, fat `#E3B95A`, calories `#E6E6E6`; success green `#4CC38A` (checked sets, done tasks). PRs gold, used sparingly.
  - Display font: **Instrument Serif italic** (`F.serif`; `type.page` tab titles, `type.pillar`, `type.level`), for screen titles, pillar names, levels and profile titles only.
  - Font: **DM Sans** (`@expo-google-fonts/dm-sans`, loaded in `app/_layout.tsx`), weights **400 / 500 / 600 only** (`F.regular|medium|semibold`; there is no bold), never `fontWeight`. Sizes only 34 (big numbers), 28 (screen titles), 17, 16 (body), 13, 12 (`fontSize` tokens / `type`). Tabular numbers for all stats. **Sentence case everywhere** (buttons, tabs, sheet titles: "Start routine", "Add set", "Quick add"); no all-caps, no letter-spacing (set-table headers too: "Set · Previous · kg · Reps").
  - Layout: 4 pt grid, 20 px side padding (`spacing.page`), radii 8 / 12 / 16 + pills. Lists are rows separated by thin dividers inside ONE grouped card (`ListGroup`, food `RowGroup`), not a box per item.
  - Icons: **Lucide** (`lucide-react-native`) via `Icon` / `src/components/icons.tsx` (app names → Lucide glyphs), stroke 1.6–1.75, never on coloured tiles. No streak pills, emoji badges, glows or decorative icon tiles; gradients only in the game layer. Gold laurel only on Me. SVG gradient ids must be unique per instance (`useGradId`).
  - Chrome: Today / Run / Train / Food / Me use `Screen title large kicker=…` (34 px serif left title, 13 px kicker above, circle buttons + avatar right). Pushed screens: centered native header with a circular back button. Bottom nav: floating `PillTabBar` (icons + labels, active tab white, inactive #A3A3A3). Tab screens reserve `useTabBarSpace()` (pill height + safe-area offset + clearance, `components/tabBarMetrics.ts`) and `Screen` adds `RESUME_BAR_SPACE` under tab content while a workout is running so the last row scrolls clear of the floating workout pill.
  - Home (Today): kicker "Today, <date> · Day X of N" + "Hello <name>!", level hero (`HeroCover`: photo, flat shade, grain), then one section per pillar (serif name left, % right) of rounded `ChecklistItem` cards (done = gradient check, strikethrough, +XP), Edit checklist, macros, steps / weight, links.
  - Imagery is generated, never stock (`grain.png` from `scripts/make-grain.py`): `PhotoCover` + `gymPhotoFor(name)` use `assets/images/gym/*.jpg` (placeholders from `scripts/make-gym-images.js`; swap in real photos with the same names). `ExerciseThumb` / `MuscleFigureTile` / `ExerciseMedia` (body figure, worked muscle light), `MapThumb` (dark map, light route), `LiftCover`, `MealTile` (plain line icon) in `src/components/covers.tsx`.
  - Logger (`logColors`): paged (one exercise / superset per page, segmented progress, swipe or Previous/Next, final Finish page whose Finish Workout is the one red CTA; the header Finish is neutral). Set table: Set / Previous / kg / Reps (+RPE), 44 pt cells, round check buttons that turn green, green row wash, a thin white bar on the active set, Mark all, dashed Add Set row. Rest: `RestBar` full-width panel with a white ring, -15s / Skip (white) / +15s, Hide → one-line bar (`compact` inside sheets). Saving shows `Celebration` before the summary.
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
