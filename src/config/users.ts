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

// TODO: Fill in real physiological values for each person before deploying.
// Only users listed here will appear in the UI.
export const USERS_CONFIG: UserBacConfig[] = []

export function getUserConfig(userId: UserId): UserBacConfig | undefined {
  return USERS_CONFIG.find(u => u.userId === userId)
}
