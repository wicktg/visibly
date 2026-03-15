'use strict'

const BOT_PATTERN = 'GPTBot|ClaudeBot|anthropic-ai|PerplexityBot|Google-Extended|ChatGPT-User'

/**
 * The 4-line tracking block injected into existing middleware files.
 * Indented with 2 spaces to match typical Next.js middleware style.
 */
function trackingBlock(indent = '  ') {
  return [
    `${indent}// Visibly bot tracking — added by npx visibly setup`,
    `${indent}const _vua = request.headers.get('user-agent') ?? ''`,
    `${indent}if (/${BOT_PATTERN}/.test(_vua))`,
    `${indent}  fetch(\`https://visibly.io/api/bot-visit/\${process.env.VISIBLY_DOMAIN_ID}\`, { method: 'POST', headers: { 'user-agent': _vua } })`,
    `${indent}// end Visibly`,
  ].join('\n')
}

/**
 * Full middleware.ts template — used when no middleware.ts exists yet.
 */
function nextMiddlewareTemplate(domainId) {
  return `import { NextRequest, NextResponse } from 'next/server'

export function middleware(request: NextRequest) {
  // Visibly bot tracking — added by npx visibly setup
  const _vua = request.headers.get('user-agent') ?? ''
  if (/${BOT_PATTERN}/.test(_vua))
    fetch(\`https://visibly.io/api/bot-visit/${domainId}\`, { method: 'POST', headers: { 'user-agent': _vua } })
  // end Visibly

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
`
}

/**
 * Express middleware block injected after app initialisation.
 */
function expressBlock() {
  return `
// Visibly bot tracking — added by npx visibly setup
app.use((req, _res, next) => {
  const _vua = req.headers['user-agent'] || ''
  if (/${BOT_PATTERN}/.test(_vua))
    fetch(\`https://visibly.io/api/bot-visit/\${process.env.VISIBLY_DOMAIN_ID}\`, { method: 'POST', headers: { 'user-agent': _vua } })
  next()
})
// end Visibly`
}

/**
 * Manual snippet printed when framework is not detected.
 */
function manualSnippet(domainId) {
  return `
Framework not detected automatically. Add this to your server's request handler:

  // Fire-and-forget — no await, no latency impact
  const ua = <incoming user-agent header>
  if (/${BOT_PATTERN}/.test(ua))
    fetch('https://visibly.io/api/bot-visit/${domainId}', {
      method: 'POST',
      headers: { 'user-agent': ua }
    })

Your domain ID is already embedded above — no further configuration needed.
`
}

module.exports = { trackingBlock, nextMiddlewareTemplate, expressBlock, manualSnippet }
