export type Side = "LONG" | "SHORT";

export type PaperOrder = {
  symbol: string;
  side: Side;
  entry: number;
  stopLoss: number;
  takeProfit: number;
  riskUsd: number;
};

export type PaperPosition = PaperOrder & {
  id: string;
  quantity: number;
  openedAt: string;
};

export class PaperExchange {
  private positions: PaperPosition[] = [];

  open(order: PaperOrder): PaperPosition {
    const stopDistance = Math.abs(order.entry - order.stopLoss);
    if (stopDistance <= 0) throw new Error("stop_loss_required");
    if (order.riskUsd <= 0) throw new Error("risk_must_be_positive");

    const quantity = order.riskUsd / stopDistance;
    const position: PaperPosition = {
      ...order,
      id: crypto.randomUUID(),
      quantity,
      openedAt: new Date().toISOString(),
    };
    this.positions.push(position);
    return position;
  }

  listOpen(): readonly PaperPosition[] {
    return this.positions;
  }
}
