export type CapitalMode = "NORMAL" | "CAUTION" | "DEFENSIVE" | "HALT";

export type CapitalPreservationState = {
  startingEquity: number;
  equity: number;
  consecutiveLosses: number;
};

export type CapitalDecision = {
  mode: CapitalMode;
  riskMultiplier: number;
  minSignalScore: number;
  allowNewEntries: boolean;
};

export function capitalPreservation(state: CapitalPreservationState): CapitalDecision {
  if (state.startingEquity <= 0 || state.equity <= 0) {
    return { mode: "HALT", riskMultiplier: 0, minSignalScore: 100, allowNewEntries: false };
  }

  const drawdownPct = ((state.startingEquity - state.equity) / state.startingEquity) * 100;

  if (drawdownPct >= 2) {
    return { mode: "HALT", riskMultiplier: 0, minSignalScore: 100, allowNewEntries: false };
  }
  if (drawdownPct >= 1.5 || state.consecutiveLosses >= 3) {
    return { mode: "DEFENSIVE", riskMultiplier: 0.25, minSignalScore: 80, allowNewEntries: true };
  }
  if (drawdownPct >= 1 || state.consecutiveLosses >= 2) {
    return { mode: "CAUTION", riskMultiplier: 0.5, minSignalScore: 70, allowNewEntries: true };
  }
  return { mode: "NORMAL", riskMultiplier: 1, minSignalScore: 60, allowNewEntries: true };
}
