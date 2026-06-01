import { describe, it, expect } from 'vitest'
import {
  watsonTBW,
  alcoholGrams,
  peakContribution,
  absorbedFraction,
  bacAtTime,
  bacCurve,
} from './model'
import { GLOBAL_CONFIG } from '../config/global'
import type { UserBacConfig } from '../config/users'
import type { Consumption } from '../data/types'

// ── Reference fixtures ────────────────────────────────────────────────────────

const MALE_80_175_30: UserBacConfig = {
  userId: 'test',
  sex: 'male',
  weightKg: 80,
  heightCm: 175,
  ageYears: 30,
}

const T0 = 1_000_000_000_000 // fixed epoch, keeps tests deterministic

function drink(timestamp: number, volume: number): Consumption {
  return { author: 'test', timestamp, volume }
}

// ── watsonTBW ─────────────────────────────────────────────────────────────────

describe('watsonTBW', () => {
  it('male formula: 2.447 − 0.09516·age + 0.1074·height + 0.3362·weight', () => {
    const expected = 2.447 - 0.09516 * 30 + 0.1074 * 175 + 0.3362 * 80
    expect(watsonTBW('male', 80, 175, 30)).toBeCloseTo(expected, 10)
  })

  it('female formula: −2.097 + 0.1069·height + 0.2466·weight', () => {
    const expected = -2.097 + 0.1069 * 165 + 0.2466 * 60
    expect(watsonTBW('female', 60, 165, 25)).toBeCloseTo(expected, 10)
  })

  it('male TBW > female TBW at identical weight/height', () => {
    expect(watsonTBW('male', 70, 170, 28)).toBeGreaterThan(watsonTBW('female', 70, 170, 28))
  })

  it('returns a physiologically plausible range (25–65 L)', () => {
    expect(watsonTBW('male', 80, 175, 30)).toBeGreaterThan(25)
    expect(watsonTBW('male', 80, 175, 30)).toBeLessThan(65)
    expect(watsonTBW('female', 60, 165, 25)).toBeGreaterThan(25)
    expect(watsonTBW('female', 60, 165, 25)).toBeLessThan(65)
  })
})

// ── alcoholGrams ──────────────────────────────────────────────────────────────

describe('alcoholGrams', () => {
  it('0.5 L × 5% × 0.789 g/mL = 19.725 g', () => {
    expect(alcoholGrams(0.5)).toBeCloseTo(19.725, 5)
  })

  it('25 cl beer = half the grams of a 50 cl beer', () => {
    expect(alcoholGrams(0.25)).toBeCloseTo(alcoholGrams(0.5) / 2, 10)
  })

  it('correction (negative volume) yields negative grams', () => {
    expect(alcoholGrams(-0.5)).toBeCloseTo(-19.725, 5)
  })
})

// ── peakContribution ──────────────────────────────────────────────────────────

describe('peakContribution', () => {
  it('is in the 0.3–0.6 ‰ range for a 50 cl beer and an average adult male', () => {
    const tbw = watsonTBW('male', 80, 175, 30) // ~45.3 L
    const peak = peakContribution(0.5, tbw)
    expect(peak).toBeGreaterThan(0.3)
    expect(peak).toBeLessThan(0.6)
  })

  it('is negative for a correction record', () => {
    const tbw = watsonTBW('male', 80, 175, 30)
    expect(peakContribution(-0.5, tbw)).toBeLessThan(0)
  })

  it('is larger for lower TBW (lighter/shorter person gets more effect per drink)', () => {
    const tbwHeavy = watsonTBW('male', 100, 185, 30)
    const tbwLight = watsonTBW('male', 60, 165, 30)
    expect(peakContribution(0.5, tbwLight)).toBeGreaterThan(peakContribution(0.5, tbwHeavy))
  })

  it('would be ~10× too small with the erroneous ×10/100 factor from §6.3', () => {
    // Regression guard against reverting the formula fix (see build-plan Flag 1).
    const tbw = watsonTBW('male', 80, 175, 30)
    const correct = peakContribution(0.5, tbw)
    const wrong = correct / 10 // what the spec formula would give
    expect(wrong).toBeLessThan(0.06)
    expect(correct).toBeGreaterThan(0.3)
  })
})

// ── absorbedFraction ──────────────────────────────────────────────────────────

describe('absorbedFraction', () => {
  it('is exactly 0 at t = 0', () => {
    expect(absorbedFraction(0)).toBe(0)
  })

  it('is 0 for negative elapsed time', () => {
    expect(absorbedFraction(-5)).toBe(0)
  })

  it('matches 1 − e^(−k·t) for finite t', () => {
    const k = 1.5
    expect(absorbedFraction(1, k)).toBeCloseTo(1 - Math.exp(-k * 1), 12)
    expect(absorbedFraction(2, k)).toBeCloseTo(1 - Math.exp(-k * 2), 12)
  })

  it('approaches 1 as t → ∞', () => {
    expect(absorbedFraction(100)).toBeCloseTo(1, 5)
  })

  it('is strictly less than 1 for any finite t > 0', () => {
    expect(absorbedFraction(10)).toBeLessThan(1)
  })
})

// ── bacAtTime ─────────────────────────────────────────────────────────────────

describe('bacAtTime', () => {
  it('returns 0 with no consumptions', () => {
    expect(bacAtTime([], MALE_80_175_30, T0)).toBe(0)
  })

  it('returns 0 at the exact timestamp of the first drink (nothing absorbed yet)', () => {
    expect(bacAtTime([drink(T0, 0.5)], MALE_80_175_30, T0)).toBe(0)
  })

  it('is positive 1 h after one beer', () => {
    expect(bacAtTime([drink(T0, 0.5)], MALE_80_175_30, T0 + 3_600_000)).toBeGreaterThan(0)
  })

  it('matches hand-computed value 1 h after one beer for reference male', () => {
    // absorbed = peak × (1 − e^(−1.5·1))
    // eliminated = 0.015 × 1
    const tbw = watsonTBW('male', 80, 175, 30)
    const peak = peakContribution(0.5, tbw)
    const absorbed = peak * (1 - Math.exp(-GLOBAL_CONFIG.absorptionRateK * 1))
    const expected = Math.max(0, absorbed - GLOBAL_CONFIG.defaultEliminationRate * 1)
    expect(bacAtTime([drink(T0, 0.5)], MALE_80_175_30, T0 + 3_600_000)).toBeCloseTo(expected, 10)
  })

  it('1 h after one beer is in the physiologically plausible 0.10–0.30 ‰ range', () => {
    // β=0.15 ‰/h (corrected from spec's 0.015 %/h): peak at ~58 min ≈ 0.18 ‰ for 80 kg male.
    const bac = bacAtTime([drink(T0, 0.5)], MALE_80_175_30, T0 + 3_600_000)
    expect(bac).toBeGreaterThan(0.10)
    expect(bac).toBeLessThan(0.30)
  })

  it('clamps to 0 when elimination far exceeds absorption (100 h later)', () => {
    expect(bacAtTime([drink(T0, 0.5)], MALE_80_175_30, T0 + 100 * 3_600_000)).toBe(0)
  })

  it('never returns a negative value across a long time range', () => {
    const consumptions = [drink(T0, 0.5), drink(T0 + 3_600_000, 0.5)]
    for (const h of [0, 0.5, 1, 2, 5, 10, 24, 100]) {
      expect(bacAtTime(consumptions, MALE_80_175_30, T0 + h * 3_600_000)).toBeGreaterThanOrEqual(0)
    }
  })

  it('a correction reduces BAC compared to without it', () => {
    const base = [drink(T0, 0.5), drink(T0 + 1_000, 0.5)]
    const withCorrection = [...base, drink(T0 + 2_000, -0.5)]
    const t = T0 + 2 * 3_600_000
    expect(bacAtTime(withCorrection, MALE_80_175_30, t)).toBeLessThan(
      bacAtTime(base, MALE_80_175_30, t),
    )
  })

  it('more beers → higher peak BAC', () => {
    const oneBeer = [drink(T0, 0.5)]
    const twoBeers = [drink(T0, 0.5), drink(T0 + 1_000, 0.5)]
    const t = T0 + 2 * 3_600_000
    expect(bacAtTime(twoBeers, MALE_80_175_30, t)).toBeGreaterThan(
      bacAtTime(oneBeer, MALE_80_175_30, t),
    )
  })
})

// ── bacCurve ──────────────────────────────────────────────────────────────────

describe('bacCurve', () => {
  it('returns [] for empty consumptions', () => {
    expect(bacCurve([], MALE_80_175_30)).toHaveLength(0)
  })

  it('first point timestamp equals first drink timestamp', () => {
    const curve = bacCurve([drink(T0, 0.5)], MALE_80_175_30, { endMs: T0 + 3_600_000 })
    expect(curve[0].t).toBe(T0)
  })

  it('last point timestamp equals endMs', () => {
    const endMs = T0 + 3_600_000
    const curve = bacCurve([drink(T0, 0.5)], MALE_80_175_30, { endMs })
    expect(curve[curve.length - 1].t).toBe(endMs)
  })

  it('every BAC value is ≥ 0', () => {
    const consumptions = [
      drink(T0, 0.5),
      drink(T0 + 3_600_000, 0.5),
      drink(T0 + 7_200_000, 0.25),
    ]
    const curve = bacCurve(consumptions, MALE_80_175_30, { endMs: T0 + 24 * 3_600_000 })
    for (const { bac } of curve) {
      expect(bac).toBeGreaterThanOrEqual(0)
    }
  })

  it('produces at least 20 points for a 1-hour window at 3-min step', () => {
    const curve = bacCurve([drink(T0, 0.5)], MALE_80_175_30, {
      endMs: T0 + 3_600_000,
      stepMs: 3 * 60 * 1_000,
    })
    expect(curve.length).toBeGreaterThanOrEqual(20)
  })

  it('BAC peaks after the drink, then declines', () => {
    const endMs = T0 + 6 * 3_600_000
    const curve = bacCurve([drink(T0, 0.5)], MALE_80_175_30, {
      endMs,
      stepMs: 10 * 60 * 1_000, // 10-min steps for clarity
    })
    const bacs = curve.map(p => p.bac)
    const peak = Math.max(...bacs)
    const peakIdx = bacs.indexOf(peak)
    // Peak must not be at the very first point and decline must follow
    expect(peakIdx).toBeGreaterThan(0)
    expect(bacs[bacs.length - 1]).toBeLessThan(peak)
  })
})
