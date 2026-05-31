export type UserId = string
export type ConsumptionId = string

export interface Consumption {
  author: UserId
  timestamp: number
  volume: number
}

export interface User {
  displayName: string
  photoURL: string
  activeConsumer: boolean
  totalConsumptionVolume: number
  updateFromFirebaseAuth: boolean
}

export interface DataSource {
  getUsers(): Promise<Record<UserId, User>>
  getConsumptions(userId: UserId): Promise<Consumption[]>
  subscribe?(onChange: () => void): () => void
}
