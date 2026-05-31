import { StaticExportDataSource } from './StaticExportDataSource'
import { FirebaseDataSource } from './FirebaseDataSource'
import type { DataSource } from './types'

export function createDataSource(): DataSource {
  const source = import.meta.env.VITE_DATA_SOURCE ?? 'static'
  if (source === 'firebase') {
    return new FirebaseDataSource()
  }
  const path =
    import.meta.env.VITE_STATIC_EXPORT_PATH ?? '/data/cara-count-export-2025.json'
  return new StaticExportDataSource(path)
}

export type { DataSource, UserId, Consumption, User } from './types'
