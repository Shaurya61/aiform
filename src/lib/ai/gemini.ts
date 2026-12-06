import "server-only";
import { EMBEDDING_DIMENSIONS } from "@/lib/db/schema";

const BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const EMBED_MODEL = "gemini-embedding-001";
const CHAT_MODEL = "gemini-2.5-flash";

export class AIError extends Error {}

async function call<T>(path: string, body: unknown, timeoutMs = 50_000): Promise<T> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AIError("AI isn't configured (GEMINI_API_KEY is missing)");
  const res = await fetch(`${BASE}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
  }).catch((error) => {
    console.error(`Gemini ${path} failed`, error);
    throw new AIError("Couldn’t reach the AI. Try again.");
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    console.error(`Gemini ${path} failed: ${res.status} ${detail.slice(0, 500)}`);
    throw new AIError(res.status === 429 ? "The AI is busy right now. Try again in a minute." : "The AI request failed. Try again.");
  }
  return res.json() as Promise<T>;
}

export type EmbedTask = "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY";

/** Embeds up to 100 texts per call, returning one vector per input, in order. */
export async function embed(texts: string[], taskType: EmbedTask): Promise<number[][]> {
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += 100) {
    const batch = texts.slice(i, i + 100);
    const res = await call<{ embeddings: { values: number[] }[] }>(`${EMBED_MODEL}:batchEmbedContents`, {
      requests: batch.map((text) => ({
        model: `models/${EMBED_MODEL}`,
        content: { parts: [{ text: text.slice(0, 8000) }] },
        taskType,
        outputDimensionality: EMBEDDING_DIMENSIONS,
      })),
    });
    out.push(...res.embeddings.map((e) => normalize(e.values)));
  }
  return out;
}

// Truncated (non-3072) Gemini embeddings aren't unit length; normalise for cosine search.
function normalize(v: number[]) {
  const n = Math.hypot(...v) || 1;
  return v.map((x) => x / n);
}

type Schema = Record<string, unknown>;

/** Generates JSON constrained to `schema` (OpenAPI subset, as Gemini expects). */
export async function generateJSON<T>({
  system,
  prompt,
  schema,
  temperature = 0.4,
  fast = false,
  timeoutMs,
}: {
  system: string;
  prompt: string;
  schema: Schema;
  temperature?: number;
  /** Skip the model's thinking step: quicker and cheaper, for simple tasks. */
  fast?: boolean;
  timeoutMs?: number;
}): Promise<T> {
  const res = await call<{ candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[] }>(
    `${CHAT_MODEL}:generateContent`,
    {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: schema,
        temperature,
        ...(fast && { thinkingConfig: { thinkingBudget: 0 } }),
      },
    },
    timeoutMs,
  );
  const text = res.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  try {
    return JSON.parse(text) as T;
  } catch {
    console.error("Gemini returned non-JSON:", text.slice(0, 500), res.candidates?.[0]?.finishReason);
    throw new AIError("The AI returned an unexpected answer. Try again.");
  }
}
