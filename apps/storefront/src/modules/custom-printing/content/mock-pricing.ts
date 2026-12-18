/**
 * Frontend-only mock price fixtures. Not a slicer or production quote.
 * Amounts are major currency units (display as-is; never divide by 100).
 */

export const MOCK_MATERIAL_BASE_PRICE: Record<string, number> = {
  pla: 18,
  petg: 24,
  abs: 26,
  tpu: 32,
}

export const MOCK_QUALITY_FACTOR: Record<string, number> = {
  draft: 0.85,
  standard: 1,
  high: 1.2,
  fine: 1.45,
}

/** Infill contribution: 10% → ~0.9×, 100% → ~1.35× around a 20% baseline. */
export function getMockInfillFactor(infillPercent: number) {
  return 0.85 + (infillPercent / 100) * 0.5
}

export const MOCK_QUOTE_DELAY_MS = 280
