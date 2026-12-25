const AI_TIMEOUT_MS = 8_000

export function extractJson(content) {
  if (typeof content !== 'string') return undefined
  const trimmed = content.trim()
  return trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
}

export async function requestAiCompletion(messages, {
  fetchImpl = globalThis.fetch,
  baseUrl = process.env.AI_BASE_URL,
  apiKey = process.env.AI_API_KEY,
  model = process.env.AI_MODEL,
} = {}) {
  if (!baseUrl || !apiKey || !model || typeof fetchImpl !== 'function') {
    return undefined
  }

  try {
    const response = await fetchImpl(
      `${baseUrl.replace(/\/+$/, '')}/chat/completions`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(AI_TIMEOUT_MS),
        body: JSON.stringify({
          model,
          temperature: 0,
          messages,
        }),
      },
    )
    if (!response.ok) return undefined

    const result = await response.json()
    const content = result?.choices?.[0]?.message?.content
    return typeof content === 'string' ? content : undefined
  } catch {
    return undefined
  }
}
