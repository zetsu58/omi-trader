export type RiskConfig = {
  maxTradesPerDay: number;
  riskPerTradePct: number;
  maxDailyLossPct: number;
  maxOpenPositions: number;
};

export type AccountState = {
  startingEquity: number;
  equity: number;
  tradesToday: number;
  openPositions: number;
};

export type RiskDecision =
  | { approved: true; maxRiskUsd: number }
  | { approved: false; reason: string };

export const DEFAULT_RISK_CONFIG: RiskConfig = {
  maxTradesPerDay: 8,
  riskPerTradePct: 0.5,
  maxDailyLossPct: 2,
  maxOpenPositions: 2,
};

export function evaluateRisk(
  state: AccountState,
  config: RiskConfig = DEFAULT_RISK_CONFIG,
): RiskDecision {
  if (state.startingEquity <= 0 || state.equity <= 0) {
    return { approved: false, reason: "invalid_equity" };
  }

  if (state.tradesToday >= config.maxTradesPerDay) {
    return { approved: false, reason: "daily_trade_limit" };
  }

  if (state.openPositions >= config.maxOpenPositions) {
    return { approved: false, reason: "open_position_limit" };
  }

  const dailyPnlPct = ((state.equity - state.startingEquity) / state.startingEquity) * 100;
  if (dailyPnlPct <= -config.maxDailyLossPct) {
    return { approved: false, reason: "daily_loss_kill_switch" };
  }

  return {
    approved: true,
    maxRiskUsd: state.equity * (config.riskPerTradePct / 100),
  };
}
