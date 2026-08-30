import { OmniRouteScorer } from "./ai/omniroute-scorer.js";
import { PaperExchange } from "./exchange/paper-exchange.js";
import { TradeJournal } from "./journal/trade-journal.js";
import { BinanceMarketData } from "./market/binance-market-data.js";
import { validateCandles } from "./market/data-quality-guard.js";
import { capitalPreservation } from "./risk/capital-preservation.js";
import { canAddExposure, type RiskExposure } from "./risk/portfolio-heat.js";
import { evaluateRisk } from "./risk/risk-manager.js";
import { generateSignal } from "./strategy/signal-engine.js";

const symbols = (process.env.SYMBOLS ?? "BTCUSDT,ETHUSDT,SOLUSDT")
  .split(",")
  .map((s) => s.trim().toUpperCase())
  .filter(Boolean);

const account = {
  startingEquity: Number(process.env.PAPER_STARTING_EQUITY ?? 10_000),
  equity: Number(process.env.PAPER_STARTING_EQUITY ?? 10_000),
  tradesToday: 0,
  openPositions: 0,
  consecutiveLosses: 0,
};

const market = new BinanceMarketData();
const ai = new OmniRouteScorer();
const exchange = new PaperExchange();
const journal = new TradeJournal();
const exposures: RiskExposure[] = [];

console.log("OMI Trader v0.4 — PAPER MODE");
console.log({ symbols, account });

for (const symbol of symbols) {
  try {
    const candles = await market.candles(symbol, "15m", 200);
    const quality = validateCandles(candles);
    if (!quality.valid) {
      await journal.write({ type: "REJECTED", symbol, data: { reason: `data_quality:${quality.reason}` } });
      console.log(symbol, "NO_TRADE_BAD_DATA", quality.reason);
      continue;
    }

    const signal = generateSignal(candles);
    await journal.write({ type: "SIGNAL", symbol, data: signal });
    if (signal.side === "HOLD") continue;

    const capital = capitalPreservation(account);
    if (!capital.allowNewEntries || signal.score < capital.minSignalScore) {
      await journal.write({ type: "REJECTED", symbol, data: { reason: `capital_mode:${capital.mode}`, signal, capital } });
      continue;
    }

    const aiScore = await ai.score(symbol, signal);
    if (aiScore.available && aiScore.verdict === "REJECT") {
      await journal.write({ type: "REJECTED", symbol, data: { reason: "ai_reject", aiScore, signal } });
      continue;
    }

    account.openPositions = exchange.listOpen().length;
    const risk = evaluateRisk(account);
    if (!risk.approved) {
      await journal.write({ type: "REJECTED", symbol, data: { reason: risk.reason, signal, aiScore } });
      continue;
    }

    const adjustedRiskUsd = risk.maxRiskUsd * capital.riskMultiplier;
    const heat = canAddExposure(account.equity, exposures, { symbol, side: signal.side, riskUsd: adjustedRiskUsd });
    if (!heat.approved) {
      await journal.write({ type: "REJECTED", symbol, data: { reason: heat.reason, heatPct: heat.heatPct, signal } });
      continue;
    }

    const clientOrderId = `${symbol}:${signal.side}:${candles[candles.length - 1].openTime}`;
    const position = exchange.open({
      clientOrderId,
      symbol,
      side: signal.side,
      entry: signal.entry,
      stopLoss: signal.stopLoss,
      takeProfit: signal.takeProfit,
      riskUsd: adjustedRiskUsd,
    });

    exposures.push({ symbol, side: signal.side, riskUsd: adjustedRiskUsd });
    account.tradesToday += 1;
    account.openPositions = exchange.listOpen().length;
    await journal.write({ type: "OPENED", symbol, data: { position, signal, aiScore, capital, heatPct: heat.heatPct } });
    console.log(symbol, "PAPER_OPENED", { side: position.side, entry: position.entry, quantity: position.quantity, capitalMode: capital.mode, heatPct: heat.heatPct });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown_error";
    await journal.write({ type: "ERROR", symbol, data: { reason } });
    console.error(symbol, "ERROR", reason);
  }
}

console.log("SUMMARY", {
  tradesToday: account.tradesToday,
  openPositions: exchange.listOpen().length,
  equity: account.equity,
  capitalMode: capitalPreservation(account).mode,
});
