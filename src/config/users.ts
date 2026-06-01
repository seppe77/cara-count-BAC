import type { UserId } from '../data/types'

export interface UserBacConfig {
  userId: UserId
  sex: 'male' | 'female'
  weightKg: number
  heightCm: number
  ageYears: number
  /** Override elimination rate (‰/hour). Defaults to GLOBAL_CONFIG.defaultEliminationRate. */
  eliminationRate?: number
}

// ─────────────────────────────────────────────────────────────────────────────
// TODO: Replace placeholder physiology with real values before deploying.
//
// All entries currently use (sex: 'male', 75 kg, 175 cm, 28 yr) as safe
// defaults. BAC accuracy depends on correct inputs — wrong weight/sex will
// shift all estimates noticeably. The `eliminationRate` field can be omitted
// to use the global default (0.015 ‰/h).
//
// Only users listed here appear in the UI — add or remove entries freely.
// The userId must match the Firebase Auth UID in the Cara Count database.
// ─────────────────────────────────────────────────────────────────────────────
export const USERS_CONFIG: UserBacConfig[] = [
  // Berend
  { userId: 'vggDql4T85Uz1mFcwOV5E9iMdf03', sex: 'male', weightKg: 75, heightCm: 175, ageYears: 28 },
  // Dr. Ari
  { userId: 'SNzgu0wdRUdWbNal26Dmg7z71is2', sex: 'male', weightKg: 75, heightCm: 175, ageYears: 28 },
  // Guus
  { userId: 'vsuYf2dd4bVi1nBDyjEpBCsLQ5c2', sex: 'male', weightKg: 75, heightCm: 175, ageYears: 28 },
  // Harry
  { userId: 'CjqvVYoBLJbPfZ3ZHOxIg5BuNkK2', sex: 'male', weightKg: 75, heightCm: 175, ageYears: 28 },
  // Jens
  { userId: 'Xz6RNq6ORjU7P2jJ1C2WxJhwf2M2', sex: 'male', weightKg: 75, heightCm: 175, ageYears: 28 },
  // Jis
  { userId: 'eslaQ0bI09bjepNgp6X54CQ0jmD3', sex: 'male', weightKg: 75, heightCm: 175, ageYears: 28 },
  // Kees
  { userId: 'EAWcBR8F1QeSoDT63Pxh12wuied2', sex: 'male', weightKg: 75, heightCm: 175, ageYears: 28 },
  // Lenne
  { userId: 'I7iwxd90oKbaCsIIpZVBiOj5OwT2', sex: 'male', weightKg: 75, heightCm: 175, ageYears: 28 },
  // Plantenkiller
  { userId: 'JNmxwYGDWsXRAoIXl0zqVVI2ew72', sex: 'male', weightKg: 75, heightCm: 175, ageYears: 28 },
  // Redneck
  { userId: 'bqISeuszC6fZWk8yEl5dDk2XjL03', sex: 'male', weightKg: 75, heightCm: 175, ageYears: 28 },
  // Robbe
  { userId: 'KKtRtejIQONpfA4rARpBw0CFw9j2', sex: 'male', weightKg: 75, heightCm: 175, ageYears: 28 },
  // Seppe
  { userId: 'vlyJlmT5lTZO7kKFmD4SlEQIKhO2', sex: 'male', weightKg: 78, heightCm: 178, ageYears: 32 },
  // Terry
  { userId: 'svbexQABDsX65LSmyVc8LOtCN2z1', sex: 'male', weightKg: 75, heightCm: 175, ageYears: 28 },
  // Wijntje
  { userId: 'ybjgWxG5ubNAcxKPJPAlBDxY0AF3', sex: 'male', weightKg: 75, heightCm: 175, ageYears: 28 },
]

export function getUserConfig(userId: UserId): UserBacConfig | undefined {
  return USERS_CONFIG.find(u => u.userId === userId)
}
