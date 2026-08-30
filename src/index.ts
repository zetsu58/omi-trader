import { PaperExchange } from "./exchange/paper-exchange.js";
import { evaluateRisk } from "./risk/risk-manager.js";

const account = {
  startingEquity: 10_000,
  equity: 10_000,
  tradesToday: 0,
  openPositions: 0,
};

const decision = evaluateRisk(account);
const exchange = new PaperExchange();

console.log("OMI Trader v0.1 — PAPER MODE");
console.log({ account, riskDecision: decision, openPositions: exchange.listOpen().length });
