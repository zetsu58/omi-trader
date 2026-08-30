# OMI Trader

Safety-first crypto market analysis and paper-trading engine.

## Current mode

**PAPER ONLY.** This repository does not submit live-money exchange orders.

## Pipeline

1. Fetch public Binance candles.
2. Calculate EMA20, EMA50, RSI14, ATR14, and relative volume.
3. Generate a deterministic LONG / SHORT / HOLD score.
4. Optionally ask an OmniRoute-compatible AI endpoint for a secondary risk review.
5. Apply hard risk limits that AI cannot override.
6. Open a simulated paper position.
7. Append every signal, rejection, position, and error to `data/trades.jsonl`.

## Default hard risk limits

- Maximum 8 paper trades per day.
- Maximum 0.5% account risk per trade.
- Daily loss kill-switch at -2%.
- Maximum 2 simultaneous positions.
- Stop loss is mandatory.
- Target reward/risk is 2:1 in the current strategy prototype.

## Run

Requires Node.js 22+.

```bash
npm install
cp .env.example .env
npm run typecheck
npm start
```

The default watchlist is `BTCUSDT,ETHUSDT,SOLUSDT` on 15-minute candles.

## OmniRoute

OmniRoute is optional. Set `OMNIROUTE_BASE_URL` to an OpenAI-compatible OmniRoute endpoint. If it is unavailable, the engine stays deterministic instead of failing open. AI may reject a candidate signal, but it cannot bypass the hard risk manager.

## Next milestones

- Persistent portfolio/equity state.
- Position closing and realized/unrealized P&L.
- Fees and slippage simulation.
- Historical backtesting and walk-forward evaluation.
- Metrics: win rate, expectancy, profit factor, max drawdown, Sharpe-like risk metrics.
- CI checks and regression tests.
