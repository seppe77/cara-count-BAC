# Cara Count BAC

> **Joke tool. Not a breathalyzer. Don't make decisions based on this.**

Estimates real-time BAC for the Cara Count crew at the Graspop Metal Meeting, using the timestamped beer logs already collected by [Cara Count](https://cara-count.web.app/). The BAC math runs entirely in the browser — no backend.

---

## 1. Prerequisites

- **Node** ≥ 18 (tested on 18 LTS and 20 LTS)
- **npm** ≥ 9 (bundled with Node 18+)

---

## 2. Local development

```bash
# Install dependencies
npm install

# Copy the example env file (defaults to static data source — no Firebase needed)
cp .env.example .env

# Start the dev server
npm run dev
```

Open **http://localhost:5173** in your browser.

To run the test suite:

```bash
npm test          # single run
npm run test:watch  # watch mode
```

---

## 3. Switching data sources

`VITE_DATA_SOURCE` controls where consumption data comes from.

| Value | Source | Use when |
|---|---|---|
| `static` *(default)* | Local JSON file under `public/` | Local dev, testing, replaying a past festival |
| `firebase` | Live Cara Count Firebase Realtime DB | Production / during the festival |

### Static mode

The repo ships with `public/data/cara-count-export-2025.json` (the 2025 GMM snapshot). The app defaults to this file.

To use a different export, place it anywhere under `public/` and set `VITE_STATIC_EXPORT_PATH`:

```
VITE_STATIC_EXPORT_PATH=/data/my-export.json
```

The JSON must match the Cara Count export shape:

```json
{
  "consumptions": {
    "<userId>": {
      "<pushId>": { "author": "<userId>", "timestamp": 1750269027529, "volume": 0.5 }
    }
  },
  "users": {
    "<userId>": {
      "displayName": "Harry",
      "photoURL": "https://firebasestorage.googleapis.com/...",
      "activeConsumer": true,
      "totalConsumptionVolume": 20.25,
      "updateFromFirebaseAuth": false
    }
  }
}
```

`volume` is in **litres** (`0.5` = 50 cl, `-0.5` = correction). Timestamps are Unix epoch **milliseconds**.

### Firebase mode

Set the following in your `.env` (see `.env.example` for all keys):

```
VITE_DATA_SOURCE=firebase
VITE_FIREBASE_DB_URL=https://cara-count-default-rtdb.europe-west1.firebasedatabase.app
VITE_FIREBASE_API_KEY=AIzaSy...
VITE_FIREBASE_PROJECT_ID=cara-count
VITE_FIREBASE_AUTH_DOMAIN=cara-count.firebaseapp.com
VITE_FIREBASE_STORAGE_BUCKET=cara-count.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
VITE_FIREBASE_APP_ID=1:123456789:web:abc123
```

> **Security note.** The `apiKey` and other Firebase config values ship in the client bundle — this is normal and expected for Firebase web apps. The `apiKey` is not a secret; it identifies the project. Access control is enforced entirely by the **Realtime Database security rules** on the Firebase side. This is deliberately out of v1 scope.

---

## 4. Docker

The Dockerfile is a two-stage build: **Node 18 builder → nginx static server**. The same `dist/` folder Vercel serves is served by nginx in Docker — no code differences between targets.

### Build (static data source, default)

```bash
docker build -t cara-count-bac .
docker run -p 8080:80 cara-count-bac
```

Open **http://localhost:8080**.

### Build with Firebase data source

Pass all `VITE_*` vars as `--build-arg` flags (Vite inlines them at build time):

```bash
docker build \
  --build-arg VITE_DATA_SOURCE=firebase \
  --build-arg VITE_FIREBASE_API_KEY=AIzaSy... \
  --build-arg VITE_FIREBASE_AUTH_DOMAIN=cara-count.firebaseapp.com \
  --build-arg VITE_FIREBASE_DB_URL=https://cara-count-default-rtdb.europe-west1.firebasedatabase.app \
  --build-arg VITE_FIREBASE_PROJECT_ID=cara-count \
  --build-arg VITE_FIREBASE_STORAGE_BUCKET=cara-count.appspot.com \
  --build-arg VITE_FIREBASE_MESSAGING_SENDER_ID=123456789 \
  --build-arg VITE_FIREBASE_APP_ID=1:123456789:web:abc123 \
  -t cara-count-bac .

docker run -p 8080:80 cara-count-bac
```

---

## 5. Vercel

1. **Import** the repository in the [Vercel dashboard](https://vercel.com/new).
2. **Framework preset:** Vite (auto-detected).
3. **Build command:** `npm run build` (default).
4. **Output directory:** `dist` (default).
5. **Environment variables:** add all `VITE_*` keys from `.env.example` under **Project → Settings → Environment Variables**.

Vercel rewrites all requests to `index.html` for the SPA automatically. No `vercel.json` needed.

---

## 6. Configuring users

Per-person physiological parameters live in [`src/config/users.ts`](src/config/users.ts). **Only users listed there appear in the UI.**

Each entry maps a Cara Count Firebase Auth UID to physiological data:

```ts
{
  userId: 'CjqvVYoBLJbPfZ3ZHOxIg5BuNkK2', // must match Cara Count UID
  sex: 'male',       // 'male' | 'female'
  weightKg: 80,
  heightCm: 175,
  ageYears: 30,
  // eliminationRate: 0.15,  // optional override (‰/hour), omit to use default
}
```

The repo ships with **placeholder values** (`male, 75 kg, 175 cm, 28 yr`) for all 14 active 2025 consumers. Replace them with real numbers before deploying — BAC accuracy depends on weight and sex in particular.

To **add a person**: append an entry to `USERS_CONFIG` with their Firebase UID (find it in the Cara Count database under `/users/<uid>`).

To **remove a person**: delete their entry. They will no longer appear in any dropdown.

---

## 7. What is this?

Cara Count BAC is a companion to **Cara Count**, a beer-tracking app used by a closed group of friends at the **Graspop Metal Meeting** (GMM) — a heavy metal festival in Dessel, Belgium. Cara Count records who drank what and when; Cara Count BAC layers a physiological model on top to answer *"how drunk is everyone right now?"*

It is a **joke tool for a closed group of friends, not a medical product**. The BAC model (Watson TBW + first-order absorption + zero-order elimination) is a standard simplification and is not medically validated. The estimates are rough. The disclaimer is real.

**Don't drive. Ever. But especially not based on this.**
