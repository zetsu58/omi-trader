import { mkdir, appendFile } from "node:fs/promises";
import { dirname } from "node:path";

export type JournalEvent = {
  type: "SIGNAL" | "REJECTED" | "OPENED" | "ERROR";
  symbol: string;
  timestamp: string;
  data: unknown;
};

export class TradeJournal {
  constructor(private readonly filePath = "data/trades.jsonl") {}

  async write(event: Omit<JournalEvent, "timestamp">): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    const payload: JournalEvent = { ...event, timestamp: new Date().toISOString() };
    await appendFile(this.filePath, `${JSON.stringify(payload)}\n`, "utf8");
  }
}
