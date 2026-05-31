# Cara Count — Context

## What is Cara Count?

**Cara Count** is a small web app (https://cara-count.web.app/) built by a friend to track beer consumption among a closed group of friends during the **Graspop Metal Meeting (GMM)** music festival in Belgium.

It's a private tool for the group — not a public product. Only people in the group are tracked, and entries are logged from a shared interface where users can quickly tap a button to register a beer for themselves or for someone else.

The app is backed by a **Firebase Realtime Database** and persists every consumption event with a timestamp, the user who drank, and the user who registered the entry.

## Domain glossary

| Term                 | Meaning                                                                                                                                                                                                       |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **GMM**              | **Graspop Metal Meeting** — a yearly heavy metal festival held in Dessel, Belgium. The reference event the app was built around.                                                                              |
| **Cara**             | A Belgian beer known for being cheap. The group traditionally drinks it at the camping site at the start of the festival day. In the context of this project, **"a cara" is slang for "a beer"** in general. |
| **Cara Count**       | The name of the app — literally a counter for "caras" (beers).                                                                                                                                                |
| **Consumption**      | A single logged beer event. Stored as a record with `author`, `timestamp`, and `volume`.                                                                                                                      |
| **Correction**       | A consumption with a **negative** volume, used to undo a mis-logged beer.                                                                                                                                     |
| **Consumer**         | The person who *drank* the beer (outer key in the `consumptions` node).                                                                                                                                       |
| **Author**           | The person who *logged* the entry. May be the same as the consumer (self-logged) or a different user (logged on someone's behalf).                                                                            |
| **Active consumer**  | A user flagged as currently being tracked (`activeConsumer: true`). Inactive users are hidden from leaderboards and quick-add buttons.                                                                        |
| **Volume**           | The size of a beer, stored in **litres** as a float. Observed values: `0.5`, `0.25`, `-0.5`, `-0.25`. The UI exposes them as `+50cl`, `+25cl`, `-50cl`, `-25cl`.                                               |
| **Cara (unit)**      | The display unit used by the original UI's counter. **1 cara = one 50 cl beer**. A 25 cl consumption counts as **0.5 cara**. The database stores raw litres; the UI converts to caras by dividing by `0.5`.   |

## Tracked behavior

The original app supports four UI actions, all of which produce a consumption record:

| Action  | Stored volume | Purpose                  |
| ------- | ------------: | ------------------------ |
| `+50cl` |         `0.5` | Add a 50 cl beer         |
| `+25cl` |        `0.25` | Add a 25 cl beer         |
| `-50cl` |        `-0.5` | Correction: remove 50 cl |
| `-25cl` |       `-0.25` | Correction: remove 25 cl |

Total consumption per user is the sum of all volumes (positive and negative) for that user.

## Storage vs. display units

The database stores raw volumes in **litres**, but the original app's counter displays totals in **caras** (50 cl beer equivalents):

| Stored volume (litres) | UI counter (caras) |
| ---------------------: | -----------------: |
|                  `0.5` |                `1` |
|                 `0.25` |              `0.5` |
|                 `-0.5` |               `-1` |
|                `-0.25` |             `-0.5` |

Conversion is simply `caras = litres / 0.5` (equivalently `litres × 2`). Anything reading from the database should be explicit about which unit it's presenting.

## Data shape (high level)

The database has two top-level nodes:

- **`consumptions`** — `userId → consumptionId → { author, timestamp, volume }`. Grouped by the *consumer* (who drank), not the author.
- **`users`** — `userId → { displayName, photoURL, activeConsumer, totalConsumptionVolume, updateFromFirebaseAuth }`. Profiles plus a cached aggregate.

For the full schema (field types, invariants, TypeScript definitions, Firebase paths), see `cara-count-database-schema.md`.

## Notes & quirks

- A user record can exist in `users` without any entries in `consumptions` (e.g. someone in the group who didn't drink).
- `users[uid].totalConsumptionVolume` is a **cached aggregate**. It *should* equal the sum of that user's consumption volumes, but treat it as eventually consistent — recompute from the records when accuracy matters.
- Firebase push-ids (the `consumptionId` keys) are chronologically sortable as strings.
- Timestamps are Unix epoch in **milliseconds**, not seconds.
- The 2025 export is a snapshot in time and is the canonical sample dataset for this project.
