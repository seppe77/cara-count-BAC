import { initializeApp, getApps, getApp } from 'firebase/app'
import { getDatabase, ref, get, onValue } from 'firebase/database'
import type { Database } from 'firebase/database'
import type { DataSource, UserId, Consumption, User } from './types'

type RawConsumptionRecord = Pick<Consumption, 'author' | 'timestamp' | 'volume'>

function getFirebaseDb(): Database {
  const app =
    getApps().length > 0
      ? getApp()
      : initializeApp({
          apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
          authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
          databaseURL: import.meta.env.VITE_FIREBASE_DB_URL,
          projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
          storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
          messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
          appId: import.meta.env.VITE_FIREBASE_APP_ID,
        })
  return getDatabase(app)
}

export class FirebaseDataSource implements DataSource {
  private readonly db: Database

  constructor() {
    this.db = getFirebaseDb()
  }

  async getUsers(): Promise<Record<UserId, User>> {
    const snap = await get(ref(this.db, 'users'))
    return (snap.val() ?? {}) as Record<UserId, User>
  }

  async getConsumptions(userId: UserId): Promise<Consumption[]> {
    const snap = await get(ref(this.db, `consumptions/${userId}`))
    const raw = snap.val() as Record<string, RawConsumptionRecord> | null
    if (!raw) return []
    return Object.values(raw).sort((a, b) => a.timestamp - b.timestamp)
  }

  subscribe(onChange: () => void): () => void {
    const unsubUsers = onValue(ref(this.db, 'users'), () => onChange())
    const unsubConsumptions = onValue(ref(this.db, 'consumptions'), () => onChange())
    return () => {
      unsubUsers()
      unsubConsumptions()
    }
  }
}
