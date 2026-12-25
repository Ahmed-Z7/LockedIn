import { ENV } from "./env";

export type Role = "system" | "user" | "assistant" | "model";

export type Message = {
  role: Role;
  content: string;
};

export type InvokeParams = {
  messages: Message[];
  /** Asks for a single JSON object. The prompt still has to describe its fields. */
  json?: boolean;
  maxTokens?: number;
  /** Pictures for the last message, base64 without the data: prefix. Only Gemini can read them. */
  images?: { mimeType: string; data: string }[];
};

export type InvokeResult = {
  choices: Array<{
    message: {
      role: Role;
      content: string;
    };
  }>;
};

type Provider = {
  name: string;
  models: string[];
  call: (model: string, params: InvokeParams, signal: AbortSignal) => Promise<Response>;
  read: (data: any) => string;
};

/** An answer that a different model may do better with. `pauseMs` keeps the model out of the next requests. */
class ModelError extends Error {
  constructor(message: string, readonly pauseMs = 0, readonly wholeProvider = false) {
    super(message);
  }
}

const MINUTE_MS = 60_000;
/** One model may take this long, and all of them together this long. Students are waiting. */
const ATTEMPT_MS = 15_000;
const PICTURES_ATTEMPT_MS = 30_000;
const TOTAL_MS = 45_000;
const DEFAULT_MAX_TOKENS = 4096;

const listFrom = (value: string, fallback: string[]) => {
  const models = value.split(",").map(model => model.trim()).filter(Boolean);
  return models.length > 0 ? models : fallback;
};

/** Gemini 3.7 and later Flash models, and the Pro ones, don't accept "minimal". */
const leastThinking = (model: string) => (/^gemini-3\.[7-9]|pro/.test(model) ? "low" : "minimal");

const gemini: Provider = {
  name: "Gemini",
  // Fastest first. When Google retires one, https://ai.google.dev/gemini-api/docs/deprecations names the next,
  // and GEMINI_MODELS can replace this list without a code change.
  models: listFrom(ENV.geminiModels, ["gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.1-flash-lite"]),
  call: (model, { messages, json, maxTokens, images }, signal) => {
    const system = messages.filter(m => m.role === "system").map(m => m.content).join("\n\n");
    const contents = messages.filter(m => m.role !== "system").map(m => ({
      role: m.role === "user" ? "user" : "model",
      parts: [{ text: m.content }] as object[],
    }));
    for (const image of images ?? []) {
      contents[contents.length - 1].parts.push({ inlineData: { mimeType: image.mimeType, data: image.data } });
    }
    return fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": ENV.geminiApiKey },
      signal,
      body: JSON.stringify({
        contents,
        ...(system && { systemInstruction: { parts: [{ text: system }] } }),
        generationConfig: {
          maxOutputTokens: maxTokens ?? DEFAULT_MAX_TOKENS,
          // Long thinking is what made answers slow, and these tasks don't need it
          ...(model.startsWith("gemini-3") && { thinkingConfig: { thinkingLevel: leastThinking(model) } }),
          ...(json && { responseMimeType: "application/json" }),
        },
      }),
    });
  },
  read: data => (data.candidates?.[0]?.content?.parts ?? [])
    .filter((part: any) => !part.thought)
    .map((part: any) => part.text ?? "")
    .join(""),
};

const openAiMessages = (messages: Message[]) =>
  messages.map(m => ({ role: m.role === "model" ? "assistant" : m.role, content: m.content }));

const readOpenAi = (data: any) => data.choices?.[0]?.message?.content ?? "";

const groq: Provider = {
  name: "Groq",
  models: listFrom(ENV.groqModels, ["openai/gpt-oss-20b", "openai/gpt-oss-120b"]),
  call: (model, { messages, json, maxTokens }, signal) =>
    fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${ENV.groqApiKey}` },
      signal,
      body: JSON.stringify({
        model,
        messages: openAiMessages(messages),
        max_completion_tokens: maxTokens ?? DEFAULT_MAX_TOKENS,
        ...(model.startsWith("openai/gpt-oss") && { reasoning_effort: "low" }),
        ...(json && { response_format: { type: "json_object" } }),
      }),
    }),
  read: readOpenAi,
};

const forge: Provider = {
  name: "Forge",
  models: ["gpt-4o-mini"],
  call: (model, { messages, maxTokens }, signal) =>
    fetch(new URL("v1/chat/completions", `${ENV.forgeApiUrl.replace(/\/$/, "")}/`), {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${ENV.forgeApiKey}` },
      signal,
      body: JSON.stringify({ model, messages: openAiMessages(messages), max_tokens: maxTokens ?? DEFAULT_MAX_TOKENS }),
    }),
  read: readOpenAi,
};

/** Models that were retired or ran out of quota, and when to try them again. */
const pausedUntil = new Map<string, number>();

function errorFrom(status: number, detail: string): ModelError {
  const message = `${status}: ${detail}`;
  if (status === 404) return new ModelError(message, 60 * MINUTE_MS);
  if (status === 429) return new ModelError(message, MINUTE_MS);
  // A refused key fails the same way on every model
  const isKeyRefused = status === 401 || status === 403 || /api[ _]key/i.test(detail);
  return new ModelError(message, 0, isKeyRefused);
}

async function askModel(provider: Provider, model: string, params: InvokeParams, timeoutMs: number): Promise<string> {
  let response: Response;
  let data: any;
  try {
    response = await provider.call(model, params, AbortSignal.timeout(timeoutMs));
    data = await response.json().catch(() => null);
  } catch (error: any) {
    throw new ModelError(error.name === "TimeoutError" ? `no answer after ${Math.round(timeoutMs / 1000)}s` : error.message);
  }
  if (!response.ok) throw errorFrom(response.status, data?.error?.message ?? "unknown error");
  const text = provider.read(data).trim();
  if (!text) throw new ModelError("empty answer");
  return text;
}

/** Asks Gemini, then Groq, then Forge, whichever have a key, until one answers. */
export async function invokeLLM(params: InvokeParams): Promise<InvokeResult> {
  const providers = [
    ...(ENV.geminiApiKey ? [gemini] : []),
    ...(ENV.groqApiKey && !params.images ? [groq] : []),
    ...(ENV.forgeApiUrl && ENV.forgeApiKey && !params.images ? [forge] : []),
  ];
  if (providers.length === 0) {
    throw new Error("No AI provider configured. Set GEMINI_API_KEY or GROQ_API_KEY.");
  }

  const startedAt = Date.now();
  const failures: string[] = [];
  for (const provider of providers) {
    for (const model of provider.models) {
      const id = `${provider.name} ${model}`;
      if ((pausedUntil.get(id) ?? 0) > Date.now()) {
        failures.push(`${id} is paused`);
        continue;
      }
      const left = TOTAL_MS - (Date.now() - startedAt);
      if (left < 2000) break;

      const askedAt = Date.now();
      try {
        const content = await askModel(provider, model, params, Math.min(params.images ? PICTURES_ATTEMPT_MS : ATTEMPT_MS, left));
        console.log(`[AI] ${id} answered in ${Date.now() - askedAt}ms`);
        return { choices: [{ message: { role: "assistant", content } }] };
      } catch (error) {
        const { message, pauseMs, wholeProvider } = error as ModelError;
        failures.push(`${id} ${message}`);
        console.warn(`[AI] ${id} failed after ${Date.now() - askedAt}ms: ${message}`);
        if (pauseMs) pausedUntil.set(id, Date.now() + pauseMs);
        if (wholeProvider) break;
      }
    }
  }
  throw new Error(`No AI model answered. ${failures.join(" | ")}`);
}

/** Asks for a JSON object and reads it, also when the model wraps it in text or a code block. */
export async function invokeJson(params: Omit<InvokeParams, "json">): Promise<any> {
  const response = await invokeLLM({ ...params, json: true });
  const content = response.choices[0].message.content;
  const object = content.match(/\{[\s\S]*\}/);
  if (!object) throw new Error("The AI answer has no JSON object");
  return JSON.parse(object[0]);
}
