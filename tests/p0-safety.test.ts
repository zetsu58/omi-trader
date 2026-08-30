import assert from "node:assert/strict";
import test from "node:test";
import { PaperExchange } from "../src/exchange/paper-exchange.js";
import { validateCandles } from "../src/market/data-quality-guard.js";
import { capitalPreservation } from "../src/risk/capital-preservation.js";
import { canAddExposure } from "../src/risk/portfolio-heat.js";
import { evaluateRisk } from "../src/risk/risk-manager.js";

test("daily loss kill switch rejects new risk", () => {
  const result = evaluateRisk({ startingEquity: 10_000, equity: 9_800, tradesToday: 1, openPositions: 0 });
  assert.equal(result.approved, false);
  if (!result.approved) assert.equal(result.reason, "daily_loss_kill_switch");
});

test("capital preservation halts at two percent drawdown", () => {
  const result = capitalPreservation({ startingEquity: 10_000, equity: 9_800, consecutiveLosses: 0 });
  assert.equal(result.mode, "HALT");
  assert.equal(result.allowNewEntries, false);
});

test("correlated same direction exposure can exceed heat limit", () => {
  const result = canAddExposure(
    10_000,
    [{ symbol: "BTCUSDT", side: "LONG", riskUsd: 50 }],
    { symbol: "ETHUSDT", side: "LONG", riskUsd: 50 },
  );
  assert.equal(result.approved, false);
});

test("paper exchange rejects duplicate client order ids", () => {
  const exchange = new PaperExchange();
  const order = { clientOrderId: "same", symbol: "BTCUSDT", side: "LONG" as const, entry: 100, stopLoss: 95, takeProfit: 110, riskUsd: 50 };
  exchange.open(order);
  assert.throws(() => exchange.open(order), /duplicate_client_order_id/);
});

test("data guard rejects duplicate candles", () => {
  const now = Date.now();
  const candles = [
    { openTime: now - 900_000, open: 100, high: 102, low: 99, close: 101, volume: 10 },
    { openTime: now - 900_000, open: 101, high: 103, low: 100, close: 102, volume: 11 },
  ];
  const result = validateCandles(candles, now);
  assert.equal(result.valid, false);
  if (!result.valid) assert.equal(result.reason, "duplicate_candle");
});
