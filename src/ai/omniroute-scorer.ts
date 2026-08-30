import type { Signal } from "../strategy/signal-engine.js";

export type AiScore = {
  available: boolean;
  score: number;
  verdict: "SUPPORT" | "NEUTRAL" | "REJECT";
  reason: string;
};

export class OmniRouteScorer {
  constructor(
    private readonly endpoint = process.env.OMNIROUTE_BASE_URL,
    private readonly apiKey = process.env.OMNIROUTE_API_KEY,
    private readonly model = process.env.OMNIROUTE_MODEL ?? "auto",
  ) {}

  async score(symbol: string, signal: Signal): Promise<AiScore> {
    if (!this.endpoint) {
      return { available: false, score: 0, verdict: "NEUTRAL", reason: "omniroute_not_configured" };
    }

    const url = new URL("/v1/chat/completions", this.endpoint);
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(this.apiKey ? { authorization: `Bearer ${this.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: this.model,
        temperature: 0,
        messages: [
          {
            role: "system",
            content: "You are a conservative crypto risk reviewer. Return only JSON with keys score (0-100), verdict (SUPPORT|NEUTRAL|REJECT), reason. Never override hard risk limits.",
          },
          {
            role: "user",
            content: JSON.stringify({ symbol, signal }),
          },
        ],
      }),
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) {
      return { available: false, score: 0, verdict: "NEUTRAL", reason: `omniroute_http_${response.status}` };
    }

    try {
      const data = (await response.json()) as any;
      const raw = data?.choices?.[0]?.message?.content;
      const parsed = typeof raw === "string" ? JSON.parse(raw) : null;
      const score = Math.max(0, Math.min(100, Number(parsed?.score ?? 0)));
      const verdict = ["SUPPORT", "NEUTRAL", "REJECT"].includes(parsed?.verdict)
        ? parsed.verdict
        : "NEUTRAL";
      return { available: true, score, verdict, reason: String(parsed?.reason ?? "no_reason") };
    } catch {
      return { available: false, score: 0, verdict: "NEUTRAL", reason: "omniroute_invalid_response" };
    }
  }
}
