import type { OpenRouterModel } from "@/types";

export interface OpenAIMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface CreateChatCompletionParams {
  baseUrl: string;
  apiKey: string;
  model: string;
  messages: OpenAIMessage[];
  signal?: AbortSignal;
}

export async function createChatCompletion(params: CreateChatCompletionParams): Promise<string> {
  const baseUrl = params.baseUrl.replace(/\/+$/, "");
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(params.apiKey ? { Authorization: `Bearer ${params.apiKey}` } : {})
    },
    body: JSON.stringify({
      model: params.model,
      messages: params.messages
    }),
    signal: params.signal
  });

  if (!res.ok) {
    const text = await safeText(res);
    throw new Error(`HTTP ${res.status}: ${text || res.statusText}`);
  }

  const data = (await res.json()) as any;
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string") throw new Error("Unexpected response format");
  return content;
}

async function safeText(res: Response) {
  try {
    return await res.text();
  } catch {
    return "";
  }
}

export async function checkOpenAIConnection(
  baseUrl: string,
  apiKey: string,
  signal?: AbortSignal
): Promise<void> {
  const res = await fetchModelsResponse(baseUrl, apiKey, signal);
  if (!res.ok) {
    const text = await safeText(res);
    throw new Error(`HTTP ${res.status}: ${text || res.statusText}`);
  }
}

export async function fetchOpenAIModels(
  baseUrl: string,
  apiKey: string,
  signal?: AbortSignal
): Promise<string[]> {
  const res = await fetchModelsResponse(baseUrl, apiKey, signal);
  if (!res.ok) return [];
  const data = (await res.json()) as any;
  const items: any[] = Array.isArray(data?.data) ? data.data : [];
  return items.map((m) => String(m?.id)).filter(Boolean).sort();
}

function fetchModelsResponse(baseUrl: string, apiKey: string, signal?: AbortSignal) {
  const clean = baseUrl.replace(/\/+$/, "");
  return fetch(`${clean}/models`, {
    headers: {
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {})
    },
    signal
  });
}

export async function fetchOpenRouterModels(apiKey: string, signal?: AbortSignal): Promise<OpenRouterModel[]> {
  const res = await fetch("https://openrouter.ai/api/v1/models", {
    headers: {
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {})
    },
    signal
  });
  if (!res.ok) return [];
  const data = (await res.json()) as any;
  const items: any[] = Array.isArray(data?.data) ? data.data : [];
  return items
    .map((m) => ({
      id: String(m?.id ?? ""),
      pricing: m?.pricing ?? undefined
    }))
    .filter((m) => m.id)
    .sort((a, b) => a.id.localeCompare(b.id));
}
