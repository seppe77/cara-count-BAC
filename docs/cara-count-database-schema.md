# Cara Count — Database Schema

This document describes the structure of the Firebase Realtime Database used by the **Cara Count** application (https://cara-count.web.app/), which tracks beer consumption during the Graspop Metal Meeting (GMM) festival.

The database export is a single JSON document with **two top-level nodes**: `consumptions` and `users`.

---

## High-level structure

```json
{
  "consumptions": { ... },
  "users":        { ... }
}
```

| Node           | Purpose                                                                 |
| -------------- | ----------------------------------------------------------------------- |
| `consumptions` | All beer events (additions and corrections), grouped by the consumer.   |
| `users`        | Profile data and aggregated totals for every user known to the system.  |

---

## 1. `consumptions`

A nested map: **userId → consumptionId → consumption record**.

```
consumptions
└── <userId>                 // the person who DRANK the beer
    └── <consumptionId>      // Firebase push-id (sortable by creation time)
        ├── author     : string   // userId of the person who LOGGED the entry
        ├── timestamp  : number   // Unix epoch in milliseconds
        └── volume     : number   // litres; positive = consumption, negative = correction
```

### Field reference — consumption record

| Field       | Type     | Required | Description                                                                                                  |
| ----------- | -------- | -------- | ------------------------------------------------------------------------------------------------------------ |
| `author`    | `string` | yes      | Firebase Auth UID of the user who registered the entry. References a key in `users`. May equal the consumer. |
| `timestamp` | `number` | yes      | Moment the consumption was logged, as a Unix timestamp in **milliseconds** (e.g. `1750269027529`).            |
| `volume`    | `number` | yes      | Volume in **litres**. Observed values: `0.5`, `0.25`, `-0.5`, `-0.25`. Negative values are corrections.       |

### Keys

- **Outer key (`userId`)** — the Firebase Auth UID of the person whose consumption is being recorded. Same format as the keys in `users`. Example: `CjqvVYoBLJbPfZ3ZHOxIg5BuNkK2`.
- **Inner key (`consumptionId`)** — a Firebase Realtime Database push-id, e.g. `-OT39TFV4iqwWivFmXMg`. These are chronologically sortable as strings.

### Example

```json
"consumptions": {
  "CjqvVYoBLJbPfZ3ZHOxIg5BuNkK2": {
    "-OT39TFV4iqwWivFmXMg": {
      "author":    "EAWcBR8F1QeSoDT63Pxh12wuied2",
      "timestamp": 1750269027529,
      "volume":    0.5
    },
    "-OT3odVDVA_FflZUrdCu": {
      "author":    "svbexQABDsX65LSmyVc8LOtCN2z1",
      "timestamp": 1750280083620,
      "volume":    -0.5
    }
  }
}
```

The first record means: user `Cjqv…` drank a 50 cl beer, logged by user `EAWc…`. The second is a −50 cl correction logged by user `svbe…` against the same consumer.

---

## 2. `users`

A flat map: **userId → user profile**.

```
users
└── <userId>                       // Firebase Auth UID
    ├── displayName            : string
    ├── photoURL               : string   // URL to avatar in Firebase Storage
    ├── activeConsumer         : boolean  // whether the user is currently being tracked
    ├── totalConsumptionVolume : number   // aggregated litres consumed (cached sum)
    └── updateFromFirebaseAuth : boolean  // flag to refresh profile from Firebase Auth
```

### Field reference — user record

| Field                     | Type      | Required | Description                                                                                                              |
| ------------------------- | --------- | -------- | ------------------------------------------------------------------------------------------------------------------------ |
| `displayName`             | `string`  | yes      | Human-readable name shown in the UI (e.g. `"Harry"`).                                                                    |
| `photoURL`                | `string`  | yes      | Public URL of the user's avatar, typically hosted on Firebase Storage under the `faces/` path.                           |
| `activeConsumer`          | `boolean` | yes      | `true` if this user is part of the active tracking group; `false` to hide them from leaderboards / quick-add buttons.    |
| `totalConsumptionVolume`  | `number`  | yes      | Cached sum of all `volume` values in this user's `consumptions` subtree, in litres. Should equal the recomputed total.   |
| `updateFromFirebaseAuth`  | `boolean` | yes      | Flag indicating the profile should be refreshed from Firebase Auth on next sync (e.g. after a name or avatar change).    |

### Example

```json
"users": {
  "CjqvVYoBLJbPfZ3ZHOxIg5BuNkK2": {
    "activeConsumer":         true,
    "displayName":            "Harry",
    "photoURL":               "https://firebasestorage.googleapis.com/v0/b/cara-count.appspot.com/o/faces%2FCjqvVYoBLJbPfZ3ZHOxIg5BuNkK2.jpg?alt=media&token=...",
    "totalConsumptionVolume": 20.25,
    "updateFromFirebaseAuth": false
  }
}
```

---

## Relationships & invariants

- Every `userId` used as an outer key in `consumptions` exists as a key in `users`.
- Every `author` value inside a consumption record is a valid `userId` in `users`.
- A user **may exist in `users` without any entries in `consumptions`** (e.g. registered users who haven't drunk anything, or non-consuming registrars).
- An `author` may equal the outer `userId` (self-logged consumption) or differ (someone else logged it on their behalf).
- For a consistent state, the following should hold for each user:

  ```
  users[uid].totalConsumptionVolume  ==  Σ consumptions[uid][*].volume
  ```

  This is a **cached aggregate** — your client should be prepared for it to drift, and either trust the per-record sum or resync this field after writes.

---

## Volume conventions

| UI action | `volume` value | Meaning                |
| --------- | -------------: | ---------------------- |
| `+50cl`   |          `0.5` | Add a 50 cl beer       |
| `+25cl`   |         `0.25` | Add a 25 cl beer       |
| `-50cl`   |         `-0.5` | Correction: remove 50 cl |
| `-25cl`   |        `-0.25` | Correction: remove 25 cl |

All volumes are stored in **litres** as floating-point numbers. The set of observed values in the 2025 export is exactly `{-0.5, -0.25, 0.25, 0.5}`.

---

## TypeScript type definitions

```ts
/** Firebase Auth UID, e.g. "CjqvVYoBLJbPfZ3ZHOxIg5BuNkK2" */
export type UserId = string;

/** Firebase Realtime Database push-id, e.g. "-OT39TFV4iqwWivFmXMg" */
export type ConsumptionId = string;

export interface Consumption {
  /** UID of the user who logged the entry (may differ from the consumer). */
  author: UserId;
  /** Unix timestamp in milliseconds. */
  timestamp: number;
  /** Volume in litres. Positive = consumption, negative = correction. */
  volume: number;
}

export interface User {
  displayName: string;
  photoURL: string;
  activeConsumer: boolean;
  /** Cached sum of all volumes for this user, in litres. */
  totalConsumptionVolume: number;
  updateFromFirebaseAuth: boolean;
}

export interface CaraCountDatabase {
  consumptions: {
    [consumerId: UserId]: {
      [consumptionId: ConsumptionId]: Consumption;
    };
  };
  users: {
    [userId: UserId]: User;
  };
}
```

---

## Firebase Realtime Database paths

For client SDK use, the canonical paths are:

```
/users/{userId}
/users/{userId}/displayName
/users/{userId}/totalConsumptionVolume

/consumptions/{userId}
/consumptions/{userId}/{consumptionId}
/consumptions/{userId}/{consumptionId}/volume
```

To add a new consumption, push under `/consumptions/{consumerId}` to obtain a new `consumptionId`, and (transactionally) update `/users/{consumerId}/totalConsumptionVolume`.
