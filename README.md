# OMI Trader

AI-assisted crypto trading research and paper-trading engine.

## Safety-first defaults

- Paper trading is enabled by default.
- No live exchange orders are submitted in the bootstrap version.
- Maximum 8 trades per day.
- Maximum 0.5% account risk per trade.
- Daily loss kill-switch at 2%.
- Maximum 2 simultaneous positions.
- AI signals never bypass deterministic risk checks.

## Architecture

Market Data -> Strategy Engine -> OmniRoute AI -> Risk Manager -> Paper Exchange -> Journal

## Status

Bootstrap initialized. Next: TypeScript service, market-data adapters, indicators, paper execution, journal, and OmniRoute signal scoring.
