import type { Candle } from "../market/binance-market-data.js";
import { atr, average, ema, rsi } from "./indicators.js";

export type TradeSide = "LONG" | "SHORT" | "HOLD";

export type Signal = {
  side: TradeSide;
  score: number;
  confidence: number;
  entry: number;
  stopLoss: number;
  takeProfit: number;
  indicators: {
    emaFast: number;
    emaSlow: number;
    rsi: number;
    atr: number;
    volumeRatio: number;
  };
  reasons: string[];
};

export function generateSignal(candles: Candle[]): Signal {
  if (candles.length < 60) throw new Error("insufficient_candles");

  const closes = candles.map((c) => c.close);
  const volumes = candles.map((c) => c.volume);
  const entry = closes.at(-1)!;
  const emaFast = ema(closes, 20);
  const emaSlow = ema(closes, 50);
  const currentRsi = rsi(closes, 14);
  const currentAtr = atr(candles, 14);
  const baselineVolume = average(volumes.slice(-21, -1));
  const volumeRatio = baselineVolume > 0 ? volumes.at(-1)! / baselineVolume : 0;

  let longScore = 0;
  let shortScore = 0;
  const reasons: string[] = [];

  if (emaFast > emaSlow) {
    longScore += 35;
    reasons.push("ema_bullish");
  } else {
    shortScore += 35;
    reasons.push("ema_bearish");
  }

  if (currentRsi >= 45 && currentRsi <= 68) {
    longScore += 25;
    reasons.push("rsi_long_zone");
  } else if (currentRsi >= 32 && currentRsi <= 55) {
    shortScore += 25;
    reasons.push("rsi_short_zone");
  }

  if (volumeRatio >= 1.15) {
    if (emaFast > emaSlow) longScore += 20;
    else shortScore += 20;
    reasons.push("volume_confirmation");
  }

  const previousClose = closes.at(-2)!;
  if (entry > previousClose) longScore += 20;
  else if (entry < previousClose) shortScore += 20;

  const winningScore = Math.max(longScore, shortScore);
  const side: TradeSide = winningScore >= 65 ? (longScore > shortScore ? "LONG" : "SHORT") : "HOLD";
  const stopDistance = currentAtr * 1.5;
  const takeDistance = stopDistance * 2;

  return {
    side,
    score: winningScore,
    confidence: Math.min(100, winningScore),
    entry,
    stopLoss: side === "SHORT" ? entry + stopDistance : entry - stopDistance,
    takeProfit: side === "SHORT" ? entry - takeDistance : entry + takeDistance,
    indicators: { emaFast, emaSlow, rsi: currentRsi, atr: currentAtr, volumeRatio },
    reasons,
  };
}
