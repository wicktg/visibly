const OPENROUTER_BASE = 'https://openrouter.ai/api/v1'

interface Message {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export async function openrouterChat(model: string, messages: Message[], maxTokens = 1024): Promise<string> {
  const res = await fetch(`${OPENROUTER_BASE}/chat/completions`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://visibly.ai',
      'X-Title': 'Visibly Citation Engine',
    },
    body: JSON.stringify({ model, messages, max_tokens: maxTokens }),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`OpenRouter error ${res.status}: ${text}`)
  }

  const data = await res.json()
  return data.choices?.[0]?.message?.content ?? ''
}
