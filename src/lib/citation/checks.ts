interface HealthIssue {
  dot: string
  text: string
  pts: string
}

export async function runDomainHealthChecks(domain: string): Promise<HealthIssue[]> {
  const issues: HealthIssue[] = []
  const cleanDomain = domain.replace(/^https?:\/\//, '').replace(/\/$/, '')

  // Check robots.txt for blocked AI bots
  try {
    const res = await fetch(`https://${cleanDomain}/robots.txt`, {
      signal: AbortSignal.timeout(5000),
    })
    const txt = await res.text()
    const lines = txt.split('\n')
    let currentAgent = ''
    const blocked = new Set<string>()
    for (const line of lines) {
      const trimmed = line.trim()
      if (trimmed.toLowerCase().startsWith('user-agent:')) {
        currentAgent = trimmed.split(':')[1].trim()
      }
      if (trimmed.toLowerCase().startsWith('disallow: /') && trimmed.split(':')[1]?.trim() === '/') {
        if (currentAgent === '*') {
          blocked.add('PerplexityBot')
          blocked.add('GPTBot')
          blocked.add('ClaudeBot')
          blocked.add('GoogleExtendedBot')
        } else {
          blocked.add(currentAgent)
        }
      }
    }
    const aiBlocked = ['PerplexityBot', 'GPTBot', 'ClaudeBot', 'GoogleExtendedBot'].filter(b => blocked.has(b))
    aiBlocked.forEach(bot => {
      issues.push({ dot: '#ef4444', text: `${bot} blocked in robots.txt`, pts: '-12 pts potential' })
    })
  } catch {
    // can't fetch robots.txt — skip
  }

  // Check llms.txt
  try {
    const res = await fetch(`https://${cleanDomain}/llms.txt`, {
      signal: AbortSignal.timeout(4000),
    })
    if (!res.ok) {
      issues.push({ dot: '#ef4444', text: 'No llms.txt detected', pts: '-9 pts potential' })
    }
  } catch {
    issues.push({ dot: '#ef4444', text: 'No llms.txt detected', pts: '-9 pts potential' })
  }

  // Check FAQ schema
  try {
    const res = await fetch(`https://${cleanDomain}`, {
      signal: AbortSignal.timeout(6000),
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; VisiblyBot/1.0)' },
    })
    const html = await res.text()
    const hasFaq = html.includes('"@type":"FAQPage"') || html.includes('"@type": "FAQPage"')
    if (!hasFaq) {
      issues.push({ dot: '#f59e0b', text: 'No FAQ schema on homepage', pts: '-6 pts potential' })
    }
  } catch {
    // skip
  }

  return issues
}
