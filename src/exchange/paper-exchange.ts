export type Side = "LONG" | "SHORT";

export type PaperOrder = {
  clientOrderId: string;
  symbol: string;
  side: Side;
  entry: number;
  stopLoss: number;
  takeProfit: number;
  riskUsd: number;
};

export type ExecutionConfig = {
  takerFeeBps: number;
  spreadBps: number;
  slippageBps: number;
};

export type PaperPosition = PaperOrder & {
  id: string;
  requestedEntry: number;
  quantity: number;
  estimatedEntryFeeUsd: number;
  openedAt: string;
};

export const DEFAULT_EXECUTION_CONFIG: ExecutionConfig = {
  takerFeeBps: 10,
  spreadBps: 2,
  slippageBps: 3,
};

export class PaperExchange {
  private positions: PaperPosition[] = [];
  private clientOrderIds = new Set<string>();

  constructor(private readonly execution: ExecutionConfig = DEFAULT_EXECUTION_CONFIG) {}

  open(order: PaperOrder): PaperPosition {
    if (!order.clientOrderId) throw new Error("client_order_id_required");
    if (this.clientOrderIds.has(order.clientOrderId)) throw new Error("duplicate_client_order_id");
    if (![order.entry, order.stopLoss, order.takeProfit, order.riskUsd].every(Number.isFinite)) {
      throw new Error("invalid_order_number");
    }
    if (order.entry <= 0 || order.stopLoss <= 0 || order.takeProfit <= 0) throw new Error("invalid_price");
    if (order.riskUsd <= 0) throw new Error("risk_must_be_positive");

    const direction = order.side === "LONG" ? 1 : -1;
    const executionBps = this.execution.spreadBps / 2 + this.execution.slippageBps;
    const fillEntry = order.entry * (1 + direction * executionBps / 10_000);
    const stopDistance = Math.abs(fillEntry - order.stopLoss);
    if (stopDistance <= 0) throw new Error("stop_loss_required");

    const quantity = order.riskUsd / stopDistance;
    const notional = quantity * fillEntry;
    const estimatedEntryFeeUsd = notional * (this.execution.takerFeeBps / 10_000);

    const position: PaperPosition = {
      ...order,
      requestedEntry: order.entry,
      entry: fillEntry,
      id: crypto.randomUUID(),
      quantity,
      estimatedEntryFeeUsd,
      openedAt: new Date().toISOString(),
    };
    this.clientOrderIds.add(order.clientOrderId);
    this.positions.push(position);
    return position;
  }

  listOpen(): readonly PaperPosition[] {
    return this.positions;
  }
}
