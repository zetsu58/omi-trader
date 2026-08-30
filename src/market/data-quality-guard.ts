import type { Candle } from "./binance-market-data.js";

export type DataQualityConfig = {
  intervalMs: number;
  maxStalenessMs: number;
  maxGapMultiplier: number;
  maxSingleCandleMovePct: number;
};

export type DataQualityDecision =
  | { valid: true }
  | { valid: false; reason: string };

export const DEFAULT_DATA_QUALITY_CONFIG: DataQualityConfig = {
  intervalMs: 15 * 60 * 1000,
  maxStalenessMs: 20 * 60 * 1000,
  maxGapMultiplier: 1.5,
  maxSingleCandleMovePct: 15,
};

export function validateCandles(
  candles: readonly Candle[],
  nowMs = Date.now(),
  config: DataQualityConfig = DEFAULT_DATA_QUALITY_CONFIG,
): DataQualityDecision {
  if (candles.length < 2) return { valid: false, reason: "insufficient_candles" };

  const seen = new Set<number>();
  for (let i = 0; i < candles.length; i += 1) {
    const c = candles[i];
    if (![c.open, c.high, c.low, c.close, c.volume, c.openTime].every(Number.isFinite)) {
      return { valid: false, reason: "non_finite_market_data" };
    }
    if (c.open <= 0 || c.high <= 0 || c.low <= 0 || c.close <= 0) {
      return { valid: false, reason: "non_positive_price" };
    }
    if (c.volume < 0) return { valid: false, reason: "negative_volume" };
    if (c.high < Math.max(c.open, c.close) || c.low > Math.min(c.open, c.close) || c.low > c.high) {
      return { valid: false, reason: "invalid_ohlc" };
    }
    if (seen.has(c.openTime)) return { valid: false, reason: "duplicate_candle" };
    seen.add(c.openTime);

    if (i > 0) {
      const prev = candles[i - 1];
      const delta = c.openTime - prev.openTime;
      if (delta <= 0) return { valid: false, reason: "non_monotonic_timestamp" };
      if (delta > config.intervalMs * config.maxGapMultiplier) {
        return { valid: false, reason: "missing_candle_gap" };
      }
      const movePct = Math.abs((c.close - prev.close) / prev.close) * 100;
      if (movePct > config.maxSingleCandleMovePct) {
        return { valid: false, reason: "abnormal_price_move" };
      }
    }
  }

  const latest = candles[candles.length - 1];
  if (nowMs - latest.openTime > config.maxStalenessMs) {
    return { valid: false, reason: "stale_market_data" };
  }

  return { valid: true };
}
