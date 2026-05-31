import type { DataSource, UserId, Consumption, User } from './types'

interface RawExport {
  consumptions: Record<UserId, Record<string, Pick<Consumption, 'author' | 'timestamp' | 'volume'>>>
  users: Record<UserId, User>
}

export class StaticExportDataSource implements DataSource {
  private cache: RawExport | null = null
  private readonly url: string

  constructor(url: string) {
    this.url = url
  }

  private async load(): Promise<RawExport> {
    if (this.cache !== null) return this.cache
    const res = await fetch(this.url)
    if (!res.ok) throw new Error(`Failed to load static export from ${this.url}: HTTP ${res.status}`)
    this.cache = (await res.json()) as RawExport
    return this.cache
  }

  async getUsers(): Promise<Record<UserId, User>> {
    const data = await this.load()
    return data.users
  }

  async getConsumptions(userId: UserId): Promise<Consumption[]> {
    const data = await this.load()
    const bucket = data.consumptions[userId]
    if (!bucket) return []
    return Object.values(bucket).sort((a, b) => a.timestamp - b.timestamp)
  }
}
