export const GLOBAL_CONFIG = {
  abv: 0.05,
  ethanolDensity: 0.789,
  absorptionRateK: 1.5,
  // Widmark β in ‰/hour. The spec writes 0.015 % BAC/hour (US convention);
  // since the model outputs ‰, that converts to 0.15 ‰/hour.
  defaultEliminationRate: 0.15,
} as const
