'use strict'

const fs   = require('fs')
const path = require('path')
const { trackingBlock, nextMiddlewareTemplate } = require('./snippets')

const ALREADY_INJECTED_MARKER = '// Visibly bot tracking'

/**
 * Creates a brand-new middleware.ts at the given path.
 * Used when no middleware file exists yet.
 */
function createMiddleware(filePath, domainId) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, nextMiddlewareTemplate(domainId), 'utf8')
  return { action: 'created', path: filePath }
}

/**
 * Injects the tracking block into an existing middleware file.
 *
 * Strategy: find the last `return NextResponse.next()` or `NextResponse.next()`
 * call and insert the tracking block immediately before it.
 * Uses a line-by-line approach so we don't corrupt the rest of the file.
 */
function injectIntoMiddleware(filePath) {
  const source = fs.readFileSync(filePath, 'utf8')

  // Guard: already injected
  if (source.includes(ALREADY_INJECTED_MARKER)) {
    return { action: 'already_injected', path: filePath }
  }

  const lines = source.split('\n')

  // Find the last line that contains `return NextResponse.next()`
  // We look from the bottom up so we target the final return in the middleware function.
  let insertIdx = -1
  let indent = '  '

  for (let i = lines.length - 1; i >= 0; i--) {
    const trimmed = lines[i].trim()
    // Match any return statement that involves NextResponse.next():
    //   return NextResponse.next()
    //   return response || NextResponse.next()
    //   return NextResponse.next({ request })
    if (trimmed.startsWith('return') && trimmed.includes('NextResponse.next(')) {
      insertIdx = i
      // Detect indentation from that line
      const match = lines[i].match(/^(\s+)/)
      if (match) indent = match[1]
      break
    }
  }

  if (insertIdx === -1) {
    // Fallback: couldn't find a return statement — append to end of file with a warning
    const block = trackingBlock('  ')
    const patched = source.trimEnd() + '\n\n' + block + '\n'
    fs.writeFileSync(filePath, patched, 'utf8')
    return { action: 'appended', path: filePath, warning: 'Could not find "return NextResponse.next()" — snippet appended at end of file. Review placement manually.' }
  }

  // Insert tracking block before the return line
  const block = trackingBlock(indent)
  lines.splice(insertIdx, 0, block)
  fs.writeFileSync(filePath, lines.join('\n'), 'utf8')
  return { action: 'injected', path: filePath }
}

module.exports = { createMiddleware, injectIntoMiddleware }
