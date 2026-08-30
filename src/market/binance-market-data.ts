export type Candle = {
  openTime: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  closeTime: number;
};

const ALLOWED_INTERVALS = new Set(["1m", "3m", "5m", "15m", "30m", "1h", "4h", "1d"]);

export class BinanceMarketData {
  constructor(private readonly baseUrl = "https://api.binance.com") {}

  async candles(symbol: string, interval = "15m", limit = 200): Promise<Candle[]> {
    const normalizedSymbol = symbol.trim().toUpperCase();
    if (!/^[A-Z0-9]{5,20}$/.test(normalizedSymbol)) throw new Error("invalid_symbol");
    if (!ALLOWED_INTERVALS.has(interval)) throw new Error("invalid_interval");
    if (!Number.isInteger(limit) || limit < 50 || limit > 1000) throw new Error("invalid_limit");

    const url = new URL("/api/v3/klines", this.baseUrl);
    url.searchParams.set("symbol", normalizedSymbol);
    url.searchParams.set("interval", interval);
    url.searchParams.set("limit", String(limit));

    const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) throw new Error(`market_data_http_${response.status}`);

    const payload = (await response.json()) as unknown;
    if (!Array.isArray(payload)) throw new Error("invalid_market_data_payload");

    return payload.map((row) => {
      if (!Array.isArray(row) || row.length < 7) throw new Error("invalid_candle");
      return {
        openTime: Number(row[0]),
        open: Number(row[1]),
        high: Number(row[2]),
        low: Number(row[3]),
        close: Number(row[4]),
        volume: Number(row[5]),
        closeTime: Number(row[6]),
      };
    });
  }
}
