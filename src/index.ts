import { OmniRouteScorer } from "./ai/omniroute-scorer.js";
import { PaperExchange } from "./exchange/paper-exchange.js";
import { TradeJournal } from "./journal/trade-journal.js";
import { BinanceMarketData } from "./market/binance-market-data.js";
import { validateCandles } from "./market/data-quality-guard.js";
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
};

const market = new BinanceMarketData();
const ai = new OmniRouteScorer();
const exchange = new PaperExchange();
const journal = new TradeJournal();

console.log("OMI Trader v0.3 — PAPER MODE");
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

    if (signal.side === "HOLD") {
      console.log(symbol, "HOLD", signal.score);
      continue;
    }

    const aiScore = await ai.score(symbol, signal);
    if (aiScore.available && aiScore.verdict === "REJECT") {
      await journal.write({ type: "REJECTED", symbol, data: { reason: "ai_reject", aiScore, signal } });
      console.log(symbol, "REJECTED_BY_AI", aiScore.score);
      continue;
    }

    account.openPositions = exchange.listOpen().length;
    const risk = evaluateRisk(account);
    if (!risk.approved) {
      await journal.write({ type: "REJECTED", symbol, data: { reason: risk.reason, signal, aiScore } });
      console.log(symbol, "RISK_REJECTED", risk.reason);
      continue;
    }

    const position = exchange.open({
      symbol,
      side: signal.side,
      entry: signal.entry,
      stopLoss: signal.stopLoss,
      takeProfit: signal.takeProfit,
      riskUsd: risk.maxRiskUsd,
    });

    account.tradesToday += 1;
    account.openPositions = exchange.listOpen().length;
    await journal.write({ type: "OPENED", symbol, data: { position, signal, aiScore } });
    console.log(symbol, "PAPER_OPENED", { side: position.side, entry: position.entry, quantity: position.quantity });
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
});
