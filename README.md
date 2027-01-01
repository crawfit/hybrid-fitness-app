# Hybrid Fitness

Hybrid (running + lifting) coaching app for **AJ Craw** and his clients. Black, red and bold, built around a **Day X of N "ALL-IN" challenge** and five daily non-negotiables.

Built with **Expo SDK 58 (React Native + TypeScript + expo-router)**, so the same code runs on iPhone, Android and the web. Data comes from a local **mock backend** by default, so it works with no API keys. A Supabase stub is ready to switch on.

## Features

**Client**
- **Today**: level and XP bar, streak, a daily checklist grouped into four pillars (Run, Lift, Fuel, Mind) that pays XP, macro rings, steps and weight
- **Me**: title under a gold laurel, run / lift / day counters, streak dots, a score and level per pillar
- **Train**: the week's assigned workouts, a set logger (weight, reps, RPE, drop sets, warm-ups, supersets) with an automatic rest timer, a workout-complete screen with PRs, history with best e1RMs, and an interval timer
- **Run**: assigned easy, threshold and long runs, manual run log (distance, time, live pace, HR), weekly km against plan, last-14-days bars
- **Food**: coach-set macro targets, a journal by meal, search through the `FoodProvider` interface, quick add, daily totals
- **Leaderboard** (from Me): weekly and all-time leaderboard with a points breakdown and an opt-out toggle
- Also: weekly check-in (weight, photo placeholders, questions), progress (body-weight chart, habit calendar), notifications, settings toggles, and a 9:16 share-to-story card

**Coach** (sign in as *AJ Craw*, or use Settings → *Switch to coach mode*)
- Client list with flags for missed workouts, no food logs and low steps, plus 7-day compliance
- Client detail page: week plan, nutrition, latest check-in, progress
- **Assign** screen with **Program / Runs / Macros** tabs. *Edit macros* opens the Macros tab directly (`/coach/assign/<id>?tab=macros`).

## Run it

```bash
npm install
```

```bash
npm start
```

Then press `w` for the web, or scan the QR code with your phone (see below).

### Test on your phone with Expo Go

1. Install **Expo Go** from the App Store or Play Store. Use the latest version, because the app targets SDK 58.
2. Run `npm start` on your computer, with the phone on the same Wi-Fi network.
3. **iPhone:** scan the QR code with the Camera app. **Android:** scan it from inside Expo Go.
4. If the phone can't reach your computer (for example on office or hotel Wi-Fi), use a tunnel:

   ```bash
   npx expo start --tunnel
   ```

All native modules used (`react-native-svg`, `react-native-view-shot`, `expo-sharing`, `expo-haptics`, AsyncStorage) ship in Expo Go, so no development build is needed.

### Install as a web app (PWA)

Every push to `main` builds the web export and deploys it to **GitHub Pages** (`.github/workflows/deploy-web.yml`).

One-time setup: in the repo, go to **Settings → Pages → Build and deployment → Source: GitHub Actions**.

The app is then at `https://<owner>.github.io/hybrid-fitness-app/`. To install it:
- **iPhone (Safari):** Share → *Add to Home Screen*
- **Android (Chrome):** menu → *Install app*

It opens standalone (no browser bar), black-themed, with an offline app shell.

To build the PWA locally:

```bash
EXPO_PUBLIC_BASE_URL=/hybrid-fitness-app npm run build:web
```

Output goes to `dist/`. Leave `EXPO_PUBLIC_BASE_URL` unset when serving from `/`.

## Demo data

Demo data is generated relative to today: about 5 weeks of history and 2 weeks of plan for 6 clients. It is stored on the device (localStorage on the web) and re-seeds if it is more than 3 days old. Settings → *Reset demo data* re-seeds it immediately.

## Switching to Supabase

1. Create a Supabase project and run `supabase/schema.sql`.
2. Copy `.env.example` to `.env.local` and set `EXPO_PUBLIC_DATA_BACKEND=supabase`, the project URL and the anon key.
3. Port the remaining `todo(...)` methods in `src/data/supabase/supabaseRepository.ts`. Screens need no changes.

Food search needs no keys: common foods are an offline bundle (`src/data/food/common-foods.json`, built by `node scripts/make-food-db.mjs` from USDA FoodData Central values) and branded foods / barcodes come from the public Open Food Facts API.

## Scripts

| Script | What it does |
| --- | --- |
| `npm start` | Expo dev server (scan the QR code with Expo Go, or press `w` for the web) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run build:web` | Static web export plus PWA post-processing into `dist/` |
| `npm run icons` | Regenerate the PNG icons from the SVG logo (uses Playwright's Chromium) |

See **CLAUDE.md** for the architecture and code conventions.
