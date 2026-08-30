export type RiskExposure = {
  symbol: string;
  side: "LONG" | "SHORT";
  riskUsd: number;
};

export type PortfolioHeatConfig = {
  maxHeatPct: number;
  correlatedSymbols: readonly string[];
  sameDirectionCorrelationFactor: number;
};

export const DEFAULT_PORTFOLIO_HEAT: PortfolioHeatConfig = {
  maxHeatPct: 1.25,
  correlatedSymbols: ["BTCUSDT", "ETHUSDT", "SOLUSDT"],
  sameDirectionCorrelationFactor: 0.85,
};

export function portfolioHeatPct(
  equity: number,
  exposures: readonly RiskExposure[],
  config: PortfolioHeatConfig = DEFAULT_PORTFOLIO_HEAT,
): number {
  if (equity <= 0) return Number.POSITIVE_INFINITY;
  let weightedRisk = 0;

  for (let i = 0; i < exposures.length; i += 1) {
    weightedRisk += exposures[i].riskUsd;
    for (let j = 0; j < i; j += 1) {
      const a = exposures[i];
      const b = exposures[j];
      const correlated = config.correlatedSymbols.includes(a.symbol) && config.correlatedSymbols.includes(b.symbol);
      if (correlated && a.side === b.side) {
        weightedRisk += Math.min(a.riskUsd, b.riskUsd) * config.sameDirectionCorrelationFactor;
      }
    }
  }

  return (weightedRisk / equity) * 100;
}

export function canAddExposure(
  equity: number,
  current: readonly RiskExposure[],
  candidate: RiskExposure,
  config: PortfolioHeatConfig = DEFAULT_PORTFOLIO_HEAT,
): { approved: true; heatPct: number } | { approved: false; heatPct: number; reason: string } {
  const heatPct = portfolioHeatPct(equity, [...current, candidate], config);
  if (heatPct > config.maxHeatPct) return { approved: false, heatPct, reason: "portfolio_heat_limit" };
  return { approved: true, heatPct };
}
