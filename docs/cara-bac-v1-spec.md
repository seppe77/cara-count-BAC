# Cara Count BAC — Version 1 Specification

A companion web app to **Cara Count** that estimates the blood alcohol content (BAC) of the tracked group during the Graspop Metal Meeting, using the timestamped beer-consumption records already collected by Cara Count.

This document is the single source of truth for two downstream workflows:

1. **Design** (Claude Design) — build the first visual mockups from the *Visual Identity* and *Screens* sections.
2. **Development** (Claude Code) — implement the app from the *Functional Scope*, *Data Layer*, and *BAC Model* sections.

---

## 1. Purpose & framing

Cara Count records *who drank what beer and when*. Cara Count BAC layers a physiological model on top of that data to answer a fun question: **"how drunk is everyone, right now?"** — and to plot how that has evolved over the festival.

It is an **in-joke tool for a closed group of friends**, not a medical or safety product. The copy is playful and irreverent, but the app still carries a small, honest disclaimer (see §8).

Key properties:

- Read-only with respect to Cara Count data — Cara Count BAC never writes consumptions.
- Per-user physiological parameters live in a **hardcoded config file** committed with the app. Only users present in that config are selectable.
- Estimates are **live**: the "current BAC" reflects `Date.now()` and ticks down on its own as alcohol is metabolized, even when no new beers are logged.
- The data source is **pluggable**: live Firebase in production, a static JSON export for local testing.

---

## 2. Functional scope (v1)

### 2.1 User selection

- A dropdown lists **only** the users that have an entry in the config file (see §4). Cara Count users without config are not shown.
- Each option shows the user's `displayName` and avatar (`photoURL` from Cara Count).

### 2.2 Single-user view

For the selected user:

- **Current BAC gauge** — a radial/arc gauge showing the estimated BAC right now, in per-mille (‰). The value is accompanied by a **playful state label** mapped from BAC bands (see §2.4). The gauge updates live as time passes.
- **Historical BAC graph** — a line chart of estimated BAC over time, spanning **the first recorded drink → the current moment**. Because absorption and elimination continue after the last beer, the tail of the curve shows BAC rising to its final peak and decaying toward zero in real time.

### 2.3 Compare view

- Select **up to 3 users** to compare.
- Show each selected user's **current BAC** (compact gauges or stat cards) side by side.
- Overlay all selected users' **BAC-over-time curves** on a single chart, one warm-hued series per person (see chart palette in §7), sharing a common time axis spanning the earliest first-drink to now across the selected set.

### 2.4 BAC state labels (playful)

Mapped from current BAC in ‰. Tune copy freely in design; suggested bands:

| BAC (‰)      | Label            |
| ------------ | ---------------- |
| 0.00         | Stone Cold Sober |
| 0.01 – 0.49  | Warming Up       |
| 0.50 – 0.99  | Tipsy            |
| 1.00 – 1.99  | Properly Cara'd  |
| 2.00 – 2.99  | Wrecked          |
| 3.00+        | Send Help        |

The accent red (§7) is appropriate for the top one or two bands.

### 2.5 Out of scope for v1

Editing consumptions, adding drinks, authentication/login, push notifications, multi-festival history, exporting reports. (Noted here so design and dev don't over-build.)

---

## 3. Data layer

### 3.1 Pluggable data source

A single `DataSource` interface with two implementations, selected via app config:

- **`FirebaseDataSource`** — connects to the live Cara Count Firebase Realtime Database and subscribes to changes.
- **`StaticExportDataSource`** — loads a static JSON export (the 2025 snapshot) for local development and testing.

The rest of the app depends only on the interface, never on Firebase directly.

```ts
interface DataSource {
  /** All known Cara Count users (id → profile). */
  getUsers(): Promise<Record<UserId, User>>;
  /** All consumptions for a given consumer, sorted by timestamp ascending. */
  getConsumptions(userId: UserId): Promise<Consumption[]>;
  /** Optional live subscription; no-op for the static source. */
  subscribe?(onChange: () => void): () => void; // returns unsubscribe
}
```

`User` and `Consumption` follow the Cara Count schema (`{ author, timestamp, volume }`, volume in **litres**; timestamps in **milliseconds**). Corrections (negative volumes) are part of the consumption stream and must be applied in time order.

### 3.2 Reading rules

- Compute totals **from the raw consumption records**, not from the cached `totalConsumptionVolume` (the schema notes it can drift).
- Sort consumptions chronologically by `timestamp` (push-ids are also sortable, but timestamp is authoritative for the model).
- A correction reduces the absorbable alcohol pool from the moment of its own timestamp — treat it as a drink with negative volume in the absorption sum (a negative pulse). This is a reasonable, simple convention for v1.

---

## 4. Per-user configuration (hardcoded)

A committed config file maps Cara Count `userId`s to physiological parameters. Only listed users are selectable.

```ts
interface UserBacConfig {
  userId: UserId;        // must match a Cara Count users key
  sex: 'male' | 'female';
  weightKg: number;
  heightCm: number;
  ageYears: number;
  /** Optional override of the elimination rate, % per hour. Defaults to 0.015. */
  eliminationRate?: number;
}
```

```ts
// Global tuning, also in config.
const GLOBAL_CONFIG = {
  abv: 0.05,                 // global alcohol-by-volume fraction (Cara ≈ 5%)
  ethanolDensity: 0.789,     // g/mL
  absorptionRateK: 1.5,      // 1/hour, first-order absorption (see §6)
  defaultEliminationRate: 0.015, // % BAC per hour (Widmark β)
};
```

---

## 5. Units & conventions

- Cara Count stores **litres**. Cara Count BAC presents BAC in **per-mille (‰)** = grams of ethanol per 100 mL of blood × 10 (the common European convention; the Watson formula below yields BAC in this scale directly when using the `×10` factor).
- Timestamps are **Unix epoch milliseconds**.
- Body water is computed in litres; blood density factor `1.055` converts body-water alcohol concentration to blood alcohol concentration.

---

## 6. BAC model

The model combines three pieces: **alcohol mass per drink**, **first-order absorption**, and **zero-order elimination**, evaluated on the body-water volume from the **Watson Total Body Water** model.

### 6.1 Alcohol mass per drink

For each consumption record with volume `v` litres (positive or negative):

```
grams(v) = v × 1000 × abv × ethanolDensity
```

With defaults (`abv = 0.05`, density `0.789`): a +0.5 L beer ≈ **19.7 g** ethanol; a −0.5 L correction ≈ **−19.7 g**.

### 6.2 Watson Total Body Water (TBW), litres

```
Male:   TBW = 2.447 − 0.09516 × age + 0.1074 × heightCm + 0.3362 × weightKg
Female: TBW = −2.097 + 0.1069 × heightCm + 0.2466 × weightKg
```

### 6.3 Peak (fully-absorbed) BAC contribution of one drink

The concentration a drink would reach if fully absorbed and not yet eliminated, in ‰:

```
peak(v) = grams(v) / (TBW × 1.055) × 10 / 100
```

Equivalently `grams / (TBW × 1.055) / 10`. (TBW litres × 1.055 ≈ kg of blood-equivalent water; grams of ethanol per that mass, scaled to the per-mille convention.) Keep the scaling factor in one constant so it can be calibrated against intuition during testing.

### 6.4 First-order absorption

Each drink does not appear instantly. At a query time `t` (hours after the drink's timestamp, `t ≥ 0`), the absorbed fraction is:

```
absorbedFraction(t) = 1 − e^(−k × t)        // k = absorptionRateK, ~1.5/h
```

So a drink's contribution at time `t` is `peak(v) × absorbedFraction(t)`, and `0` before the drink.

### 6.5 Zero-order elimination

The body removes alcohol at a roughly constant rate `β` (‰ per hour), independent of concentration. Applied to the **running total**, not per drink:

```
eliminated(T) = β × hoursSinceFirstDrink(T)
```

### 6.6 Composed BAC at time T

```
BAC(T) = max( 0,
   Σ_drinks [ peak(vᵢ) × (1 − e^(−k × Δtᵢ)) ]   −   β × hoursSince(firstDrink, T)
)
```

where `Δtᵢ = max(0, hours between drink i and T)`, the sum runs over all of the user's consumptions (corrections included as negative pulses), and the result is floored at zero.

> **Note on the elimination term.** Applying a single global `β·t` from the first drink is a deliberate simplification for v1 (it slightly over-eliminates during early periods before much has been absorbed). It is simple, stable, and good enough for a joke tool. A more exact zero-order integration (only eliminating while BAC > 0, segment by segment) is a possible v2 refinement — flagged here, not built now.

> **Invariant — BAC is never negative.** Estimated BAC must be clamped to a minimum of `0` at every point. A negative blood alcohol content is physically meaningless. This applies everywhere the value is computed or displayed: the `max(0, …)` in §6.6, every sampled point on the historical graph (§6.7), and the current-BAC gauge. Once elimination has driven the running total to zero, BAC stays at zero until the next drink — it does not go below zero and it does not "bank" negative credit that a later drink would have to overcome.

### 6.7 Curve generation

To draw the historical graph, sample `BAC(T)` on a fixed time grid (e.g. every 2–5 minutes) from the first recorded drink to `Date.now()`. The "current BAC" gauge is simply `BAC(Date.now())`, recomputed on a timer (e.g. every 30–60 s) so it visibly decays.

---

## 7. Visual identity

**Aesthetic frame:** heavy-metal festival meets Belgian beer hall — restrained and readable. Black-leaning background, beer-amber primary, muted red accent. No skulls, no flames, no unreadable gothic. The metal energy comes from color discipline and bold typography, not clichés.

### 7.1 Color palette

| Role                | Hex       | Notes                                                                                           |
| ------------------- | --------- | ----------------------------------------------------------------------------------------------- |
| Background          | `#1A1A1A` | Very dark grey, almost black. Soft enough to avoid OLED-burn anxiety.                            |
| Surface (cards)     | `#242424` | Slightly lifted from background.                                                                |
| Surface elevated    | `#2E2E2E` | Nested cards or hovered states.                                                                 |
| Primary (amber)     | `#F2A900` | Beer-amber. Signature color. Headline numbers, primary actions, key chart series.              |
| Primary muted       | `#B07C00` | Darker amber for secondary accents and disabled-primary states.                                |
| Accent (muted red)  | `#B23A3A` | Used sparingly — corrections, "danger" stats, top BAC bands. Never dominant.                   |
| Text primary        | `#F5F1E8` | Warm off-white. Not pure white (pure white feels clinical against the amber).                   |
| Text secondary      | `#A8A39A` | Warm grey.                                                                                       |
| Text tertiary       | `#6E6A63` | Axis labels, captions, fine print.                                                              |
| Border / divider    | `#3A3A3A` | Low-contrast separators.                                                                         |
| Success / positive  | `#7DAA50` | Muted olive-green. Rarely used.                                                                 |

**Chart-series palette:** derive from primary amber — a sequence of warm hues stepping from deep amber through to pale gold. Avoid rainbow palettes; the app should feel monochromatic-warm with red as the only true contrast color. For the 3-person compare view, three clearly distinguishable warm steps (e.g. deep amber `#F2A900`, mid-gold `#D98A2B`, pale gold `#E8C56B`), reserving red strictly for danger states, not as a series color.

### 7.2 Typography

**Bold modern sans throughout.** Let color and scale carry the metal energy, not display fonts.

- **Headings & display numbers:** A heavy condensed or wide sans, weight 700–900. Recommendations: **Inter** (extra-bold, tight tracking), **Space Grotesk**, or **Archivo Black** for the loudest titles. Pick one and stay with it.
- **Body & data:** Same family at regular/medium weight, or a paired humanist sans. Inter works for both roles if you want to keep it simple.
- **Numerals:** Use **tabular figures** for all stat displays — the BAC value, compare-view cards, chart axes. Numbers align column-to-column, which matters in the 3-up compare layout.
- **Loud titles (state labels, section headers):** ALL CAPS, heavy weight, slightly increased letter-spacing. This is where the app gets a bit loud — the BAC state label ("WRECKED", "TIPSY") is the natural home for this treatment.

### 7.3 Layout & feel

- **Generous use of black space.** Cards breathe. The app is dark, so margin and padding do a lot of the visual work.
- **Sharp corners or very small radii** (2–4px) — soft pill shapes feel too friendly. Cards are slabs, not bubbles.
- **Numbers are the heroes.** When a stat appears, it's huge, amber, and bold; labels are small and muted — the inverse of the typical "label big, value small" finance dashboard. The current-BAC value is the largest element on the single-user screen.
- **No textures, no grunge, no fake metal sheen.** Flat, dark, confident. The "metal" reads through color and typographic weight, not skeuomorphism.
- **One subtle motion language.** When numbers change (e.g. the live BAC tick-down, or recomputed values), they tick briefly to the new value. Page/tab transitions are quick and direct. No bouncy easing.

### 7.4 Platform

- **Phone-first.** Designed for use at the festival on a phone. Layouts are single-column, thumb-reachable controls, large tap targets. Desktop is a graceful widen, not the primary target.

### 7.5 Tone of copy

- **Playful & irreverent** — it's a joke tool. State labels (§2.4), empty states, and microcopy can be cheeky. The only place that stays earnest is the disclaimer (§8).

---

## 8. Disclaimer

A brief, persistent **disclaimer footer** on every screen, in text-tertiary, e.g.:

> *Estimates only. Not medically accurate, definitely not a breathalyzer. Don't drive — ever, but especially not based on this.*

Wording can be tuned for tone, but it must (a) say the numbers are estimates, and (b) tell people not to drive.

---

## 9. Screens summary

| Screen          | Contents                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------- |
| **Single user** | User dropdown · large current-BAC gauge with state label · historical BAC line chart · disclaimer |
| **Compare**     | Multi-select (max 3) · compact current-BAC cards/gauges · overlaid BAC-over-time chart · disclaimer |

A simple top-level toggle or tab switches between the two.

---

## 9b. Deployment & stack

Cara Count BAC is a **static single-page app** — no backend of its own. It reads Cara Count's Firebase Realtime Database directly from the browser via the Firebase Web SDK, and the BAC math runs client-side. This makes it trivial to ship as static files and run identically in two targets.

### Stack

- **Vite + React + TypeScript** — static build, zero server. (No Next.js/SSR; nothing here needs a server runtime.)
- **Firebase Web SDK** (`firebase/database`) for the live `DataSource`.
- **Recharts** for the BAC line charts and gauge.
- **Tailwind CSS** for the design tokens (palette, 2–4px radii, tabular figures).

### One build, two delivery targets

`vite build` produces a `dist/` folder of static assets. Vercel serves that folder from its CDN; Docker serves the *same* folder from a small nginx image. No code forks between targets.

### Configuration via environment variables

Both the data-source choice and the Firebase connection are driven by Vite env vars (`VITE_` prefix so they're inlined into the client bundle at build time). The README documents these; the canonical set:

| Variable                  | Values / example                          | Purpose                                                              |
| ------------------------- | ----------------------------------------- | ------------------------------------------------------------------- |
| `VITE_DATA_SOURCE`        | `firebase` \| `static`                    | Selects `FirebaseDataSource` or `StaticExportDataSource`.           |
| `VITE_STATIC_EXPORT_PATH` | e.g. `/data/export-2025.json`             | Path (served from `public/`) to the historic JSON export.           |
| `VITE_FIREBASE_DB_URL`    | `https://cara-count-default-rtdb…`        | Realtime Database URL (only needed when data source is `firebase`). |
| `VITE_FIREBASE_API_KEY`   | Firebase web apiKey                        | Firebase web config (not a secret; see security note).              |
| `VITE_FIREBASE_PROJECT_ID`| `cara-count`                              | Firebase web config.                                                |

> **Security note (carry into README).** The Firebase web config — including `apiKey` and the database URL — ships in the client bundle. This is normal for Firebase web apps and the apiKey is not a secret, but it means the **Realtime Database security rules are the only access control**. For a private friends' tool reading a small dataset this is usually acceptable; just decide deliberately. Locking the DB to authenticated users would require a login flow, which is explicitly out of v1 scope.

### Required deliverable: README

Claude Code must produce a `README.md` covering, at minimum:

1. **Prerequisites** — Node version, package manager.
2. **Local development** — install, set up `.env` (from a committed `.env.example`), `npm run dev`.
3. **Switching data sources** — how to run against the **live Firebase DB** (`VITE_DATA_SOURCE=firebase` + Firebase vars) vs. a **historic JSON export** (`VITE_DATA_SOURCE=static` + export placed in `public/`), with the expected export shape (the two-node `{ consumptions, users }` Cara Count schema).
4. **Docker** — how to build the image and run the container, including passing env vars / build args. (Multi-stage: Node builder → nginx static server.)
5. **Vercel** — how to deploy (framework preset = Vite, build command, output dir `dist`) and where to set the env vars in the Vercel dashboard.
6. **Configuring users** — where the per-user physiological config file lives (§4) and how to add a person.
7. **The disclaimer / "it's a joke" framing** — one line so future readers know what this is.

A committed **`.env.example`** listing every variable above (with placeholder values) is part of this deliverable.

---

## 10. Open questions / v2 candidates

Not blocking v1, recorded for later:

- More exact zero-order elimination (segment integration only while BAC > 0).
- Per-drink ABV (different beverages) instead of one global ABV.
- Stomach-content / food modifiers on absorption rate.
