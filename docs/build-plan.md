# Cara Count BAC — Build Plan

> Phased implementation plan. Approve one phase at a time before proceeding.

---

## Ambiguities & flags resolved before build

### ✅ FLAG 1 — BAC formula 10× error — RESOLVED

**§6.3 as written** has a `× 10/100` factor that makes results 10× too small. **Confirmed fix:**
```
peak(v) = grams(v) / (TBW × 1.055)     // ‰ directly; drop the × 10/100
```
`grams / (TBW_litres × 1.055_kg/L)` already yields g/kg = ‰. One 50cl beer ≈ 0.41 ‰ for an 80 kg male. ✓

---

### 🟡 FLAG 2 — Static file name mismatch (low severity)

Spec references `public/data/export-2025.json` but the actual file on disk is
`public/data/cara-count-export-2025.json`. The `.env.example` and default dev
config will use the real filename (`/data/cara-count-export-2025.json`).

---

### 🟡 FLAG 3 — Gauge component (not in Recharts core)

Recharts has no first-class gauge widget. The design thumbnail shows a custom SVG
arc (270° sweep, round caps, amber fill on dark track). Options:
1. **Custom SVG** — matches the thumbnail exactly, zero extra deps.
2. **Recharts `RadialBarChart`** — reuses Recharts but needs heavy overrides.

**Recommendation: custom SVG arc.** It's ~50 lines, matches the design, and avoids
fighting Recharts' opinionated polar layout. Recharts handles the line chart only.

---

### ✅ FLAG 4 — Per-user physiological config values — RESOLVED

Scaffold with placeholder values (`75 kg, 175 cm, 28 yr, male`) and a `// TODO: fill in real values` comment block. User will update before deploying.

---

### 🟢 FLAG 5 — Multi-day elimination simplification (by design)

The data spans 5 festival days (Jun 18–23 2025, ~120 hours). The global `β × hoursSinceFirstDrink` elimination term will correctly drive BAC to 0 overnight between festival days. The `max(0, …)` clamp prevents any negative credit — this is intentional per §6.6 and is fine for v1.

---

## Phase 1 — Scaffolding

**Spec section:** §9b  
**What gets built:**

- Vite + React + TypeScript project (`npm create vite`)
- Tailwind CSS with design tokens as custom properties, mapped from the design HTML:
  - `--bg: #1A1A1A`, `--surface: #242424`, `--elev: #2E2E2E`
  - `--amber: #F2A900`, `--amber-muted: #B07C00`, `--red: #B23A3A`
  - `--border: #3A3A3A`, `--green: #7DAA50`
  - `--text-primary: #F5F1E8`, `--text-secondary: #A8A39A`, `--text-tertiary: #6E6A63`
  - Font: Space Grotesk (display `--disp`) + Inter (body `--body`) via Google Fonts
  - Card radius: `2px` (spec: 2–4px; design shows 2–3px for cards)
  - Tabular nums utility class for all stat displays
- Recharts dependency
- Firebase Web SDK dependency (`firebase/database`)
- `.env.example` with all `VITE_*` variables (see table in §9b)
- `.gitignore` (node_modules, dist, .env)
- `src/` directory structure (see below)
- App shell renders: "Cara Count BAC" title, placeholder for screens, persistent disclaimer footer

**Project structure:**
```
src/
  config/
    users.ts          # UserBacConfig[] — hardcoded physiological params
    global.ts         # GLOBAL_CONFIG constants from §4
  data/
    types.ts          # UserId, Consumption, User, DataSource interface
    FirebaseDataSource.ts
    StaticExportDataSource.ts
    index.ts          # createDataSource() factory (reads VITE_DATA_SOURCE)
  bac/
    model.ts          # pure BAC functions (watson, peak, bacAtTime, bacCurve)
    model.test.ts     # Vitest unit tests
  components/
    Gauge.tsx         # custom SVG arc gauge
    BacChart.tsx      # Recharts line chart
    UserCard.tsx      # compact BAC card for compare view
    StateLabel.tsx    # BAC band → playful label
    Disclaimer.tsx    # persistent footer
  screens/
    SingleUserView.tsx
    CompareView.tsx
  App.tsx             # tab toggle between views
  main.tsx
```

**Done when:** `npm run dev` starts, renders the amber-on-black shell with disclaimer footer, no TypeScript errors.

---

## Phase 2 — Data layer

**Spec section:** §3  
**What gets built:**

- `src/data/types.ts` — `UserId`, `Consumption`, `User`, `DataSource` interface (typed per schema doc)
- `StaticExportDataSource` — reads `public/data/cara-count-export-2025.json`, parses `{ consumptions, users }` shape, returns typed objects
  - `getConsumptions(userId)` sorts by `timestamp` ascending (not push-id order)
  - Returns empty array (not error) for users with no consumptions
- `FirebaseDataSource` — connects to `VITE_FIREBASE_DB_URL`, reads `/users` and `/consumptions/{userId}` via Firebase Realtime Database SDK
  - `subscribe(onChange)` attaches `onValue` listeners on both nodes; returns unsubscribe fn
- `createDataSource()` factory in `index.ts` — switches on `import.meta.env.VITE_DATA_SOURCE`; defaults to `'static'`
- Dev default: `VITE_DATA_SOURCE=static` (`.env` not committed; `.env.example` shows the default)

**Key invariant:** corrections (negative volumes) pass through unchanged — the data layer never filters or clamps them. The BAC model handles negative volumes.

**Done when:** `StaticExportDataSource.getUsers()` and `getConsumptions(userId)` return correctly typed, timestamp-sorted data verifiable via a `console.log` in dev.

---

## Phase 3 — BAC model

**Spec section:** §6  
**What gets built:**

- `src/bac/model.ts` — pure functions, no side effects, no imports from React/Firebase:

```ts
watsonTBW(sex, weightKg, heightCm, ageYears): number          // §6.2
alcoholGrams(volumeLitres): number                             // §6.1
peakContribution(volumeLitres, tbw): number                    // §6.3 (corrected)
absorbedFraction(hoursElapsed, k): number                      // §6.4
bacAtTime(consumptions, config, tMs): number                   // §6.6, clamped ≥ 0
bacCurve(consumptions, config, stepMs): { t: number, bac: number }[]  // §6.7
```

- `bacAtTime` implements `max(0, Σ[peak(vᵢ) × (1−e^(−k×Δtᵢ))] − β × hoursSince(firstDrink, T))`
  - `Δtᵢ = max(0, (T − drinkTimestamp) / 3_600_000)` (hours, floored at 0)
  - returns 0 for users with no consumptions
- `bacCurve` samples from first-drink timestamp to `tMs`, step = 3 minutes (180_000 ms)
- `src/bac/model.test.ts` — Vitest unit tests:
  - Watson TBW for known inputs (male + female)
  - `alcoholGrams(0.5)` ≈ 19.73
  - `peakContribution` for one beer gives physiologically plausible value (~0.35–0.45 ‰ for avg male)
  - `bacAtTime` with zero consumptions returns 0
  - `bacAtTime` clamps negative to 0
  - Absorption fraction at t=0 = 0, approaches 1 as t→∞

**Done when:** `npm test` passes all unit tests; BAC for one 50cl beer peaks around 0.35–0.45 ‰ for a reference 80 kg male.

---

## Phase 4 — Per-user config

**Spec section:** §4  
**What gets built:**

- `src/config/global.ts` — `GLOBAL_CONFIG` constant:
  ```ts
  { abv: 0.05, ethanolDensity: 0.789, absorptionRateK: 1.5, defaultEliminationRate: 0.015 }
  ```
- `src/config/users.ts` — `USERS_CONFIG: UserBacConfig[]` with one entry per selectable user
  - Keys must match `userId` values in the export (the 14 active consumers)
  - Placeholder physiology (`sex: 'male', weightKg: 75, heightCm: 175, ageYears: 28`) with a `// TODO: fill in real values` comment block
  - A helper `getUserConfig(userId)` that returns `undefined` for unconfigured users
- The dropdown in the UI will only show users present in `USERS_CONFIG` **and** in the data source

**Done when:** `getUserConfig` returns correct entries; unconfigured users are filtered from the UI.

---

## Phase 5 — Screens

**Spec sections:** §2, §7, §8, §9  
**What gets built:**

### Components

**`Gauge.tsx`** — custom SVG arc, 270° sweep (135°–405°, origin bottom-left), round caps
- Track color: `--border` (`#3A3A3A`); fill color: `--amber` (or `--red` at ≥ 2.0 ‰)
- Value text: huge, amber, Space Grotesk 700, tabular nums
- Updates live: parent passes current BAC as prop; component animates on change
- Max scale: 3.5 ‰ (spans the arc)

**`StateLabel.tsx`** — BAC band → ALL CAPS label, heavy weight
| BAC (‰) | Label |
|---|---|
| 0.00 | STONE COLD SOBER |
| 0.01–0.49 | WARMING UP |
| 0.50–0.99 | TIPSY |
| 1.00–1.99 | PROPERLY CARA'D |
| 2.00–2.99 | WRECKED |
| 3.00+ | SEND HELP |
- Color: `--text-primary` for 0–1.99 ‰, `--red` for 2.00+ ‰

**`BacChart.tsx`** — Recharts `LineChart`
- X axis: timestamps, formatted as `HH:mm` (or `ddd HH:mm` for multi-day spans)
- Y axis: BAC in ‰, min 0
- Series colors: `#F2A900` (single user); compare view: `#F2A900`, `#D98A2B`, `#E8C56B`
- Dot: none; stroke width: 2px; smooth with `type="monotone"`
- Responsive container fills card width

**`Disclaimer.tsx`** — persistent footer on every screen, text-tertiary:
> *Estimates only. Not medically accurate, definitely not a breathalyzer. Don't drive — ever, but especially not based on this.*

### Screens

**`SingleUserView`**
- User dropdown (only configured + data-present users; shows `displayName` + avatar)
- Large gauge with BAC + state label below
- Historical BAC line chart
- 30-second timer recomputes `bacAtTime(Date.now())` and re-renders gauge
- Chart regenerates when user changes or on each timer tick (last data point extends to now)

**`CompareView`**
- Multi-select up to 3 users (checkbox or toggle chips; same user pool as single view)
- Row of compact stat cards: each shows `displayName`, avatar, current BAC, state label
- Single overlaid line chart with shared time axis (earliest first-drink to now across selection)
- Amber/gold series palette; no red series

**`App.tsx`**
- Tab toggle at top: "Single" | "Compare"
- Renders the active screen below tabs
- Loads `DataSource` via `createDataSource()` once on mount; passes to child screens via context or props
- 30-second global timer at App level updates `now` state, passed down to screens

**Layout (phone-first)**
- Max-width: 480px, centered on desktop; full-width on mobile
- Background: `--bg`; cards: `--surface`; card padding ~20–24px; gap between cards ~12px
- No horizontal scroll

**Done when:** both screens render with real data from the static export, gauge animates in dev, disclaimer visible on both screens, no layout breaks at 375px or 1280px.

---

## Phase 6 — README + deployment

**Spec section:** §9b  
**What gets built:**

- `README.md` covering all 7 required sections:
  1. Prerequisites (Node ≥ 18, npm)
  2. Local dev (`npm install`, `.env` from `.env.example`, `npm run dev`)
  3. Data source switching (static vs firebase, export shape, file placement)
  4. Docker (multi-stage `Dockerfile`: Node builder → nginx; `docker build` + `docker run` with env vars)
  5. Vercel (framework = Vite, build = `npm run build`, output = `dist`; env vars in dashboard)
  6. Configuring users (`src/config/users.ts`, how to add a person)
  7. Disclaimer / "it's a joke tool" framing
- `Dockerfile` — multi-stage: `node:18-alpine` build stage → `nginx:alpine` serve stage
- `.env.example` (all `VITE_*` vars with placeholder values)
- `.gitignore` (already in Phase 1, revisited here for completeness)

**Done when:** `docker build` succeeds and `docker run` serves the app at `localhost:8080`.

---

## Cross-cutting constraints (applies to all phases)

- `VITE_DATA_SOURCE` defaults to `static` in all dev tooling
- BAC is clamped to `≥ 0` everywhere: in `bacAtTime`, in `bacCurve`, in gauge prop
- App never writes to Firebase (read-only)
- No authentication in v1
- TypeScript strict mode throughout
- Tailwind utility classes for all styles; no inline style objects except dynamic SVG arc angles
