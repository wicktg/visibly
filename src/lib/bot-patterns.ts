export interface BotPattern {
  pattern: RegExp
  canonical: string
}

export const BOT_PATTERNS: BotPattern[] = [
  { pattern: /GPTBot/i,          canonical: 'GPTBot'          },
  { pattern: /ChatGPT-User/i,    canonical: 'ChatGPT-User'    },
  { pattern: /ClaudeBot/i,       canonical: 'ClaudeBot'       },
  { pattern: /anthropic-ai/i,    canonical: 'anthropic-ai'    },
  { pattern: /PerplexityBot/i,   canonical: 'PerplexityBot'   },
  { pattern: /Google-Extended/i, canonical: 'Google-Extended' },
]

/** Returns the canonical bot name, or null if the UA is not a known AI bot. */
export function normaliseBotUA(ua: string): string | null {
  return BOT_PATTERNS.find(b => b.pattern.test(ua))?.canonical ?? null
}
