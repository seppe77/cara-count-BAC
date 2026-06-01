import { GLOBAL_CONFIG } from '../config/global'
import type { UserBacConfig } from '../config/users'
import type { Consumption } from '../data/types'

/** Watson Total Body Water in litres (§6.2). */
export function watsonTBW(
  sex: 'male' | 'female',
  weightKg: number,
  heightCm: number,
  ageYears: number,
): number {
  if (sex === 'male') {
    return 2.447 - 0.09516 * ageYears + 0.1074 * heightCm + 0.3362 * weightKg
  }
  return -2.097 + 0.1069 * heightCm + 0.2466 * weightKg
}

/** Grams of ethanol in a volume of beer (§6.1). */
export function alcoholGrams(
  volumeLitres: number,
  abv = GLOBAL_CONFIG.abv,
  ethanolDensityGPerMl = GLOBAL_CONFIG.ethanolDensity,
): number {
  return volumeLitres * 1000 * abv * ethanolDensityGPerMl
}

/**
 * Peak BAC contribution of a drink in ‰ (§6.3).
 * Assumes full absorption and zero elimination.
 * Formula: grams / (TBW × 1.055) — the ×10/100 in the spec is a typo; see build-plan Flag 1.
 */
export function peakContribution(
  volumeLitres: number,
  tbwLitres: number,
  abv = GLOBAL_CONFIG.abv,
  ethanolDensityGPerMl = GLOBAL_CONFIG.ethanolDensity,
): number {
  return alcoholGrams(volumeLitres, abv, ethanolDensityGPerMl) / (tbwLitres * 1.055)
}

/** Fraction of a drink absorbed after `hoursElapsed` (§6.4). Returns 0 for t ≤ 0. */
export function absorbedFraction(
  hoursElapsed: number,
  k = GLOBAL_CONFIG.absorptionRateK,
): number {
  if (hoursElapsed <= 0) return 0
  return 1 - Math.exp(-k * hoursElapsed)
}

/**
 * Estimated BAC in ‰ at Unix timestamp `tMs`, clamped to ≥ 0 (§6.6).
 * `consumptions` must be sorted ascending by timestamp.
 */
export function bacAtTime(
  consumptions: Consumption[],
  config: UserBacConfig,
  tMs: number,
): number {
  if (consumptions.length === 0) return 0

  const { abv, ethanolDensity, absorptionRateK, defaultEliminationRate } = GLOBAL_CONFIG
  const beta = config.eliminationRate ?? defaultEliminationRate
  const tbw = watsonTBW(config.sex, config.weightKg, config.heightCm, config.ageYears)

  const firstDrinkMs = consumptions[0].timestamp
  const hoursSinceFirst = Math.max(0, (tMs - firstDrinkMs) / 3_600_000)

  let absorbed = 0
  for (const c of consumptions) {
    const dt = Math.max(0, (tMs - c.timestamp) / 3_600_000)
    absorbed +=
      peakContribution(c.volume, tbw, abv, ethanolDensity) * absorbedFraction(dt, absorptionRateK)
  }

  return Math.max(0, absorbed - beta * hoursSinceFirst)
}

/**
 * BAC curve sampled from the first consumption to `endMs` (§6.7).
 * Default step is 3 minutes. Returns [] when there are no consumptions.
 */
export function bacCurve(
  consumptions: Consumption[],
  config: UserBacConfig,
  options: { stepMs?: number; endMs?: number } = {},
): Array<{ t: number; bac: number }> {
  if (consumptions.length === 0) return []

  const stepMs = options.stepMs ?? 3 * 60 * 1_000
  const endMs = options.endMs ?? Date.now()
  const startMs = consumptions[0].timestamp

  const points: Array<{ t: number; bac: number }> = []
  for (let t = startMs; t <= endMs; t += stepMs) {
    points.push({ t, bac: bacAtTime(consumptions, config, t) })
  }

  const last = points[points.length - 1]
  if (!last || last.t < endMs) {
    points.push({ t: endMs, bac: bacAtTime(consumptions, config, endMs) })
  }

  return points
}
