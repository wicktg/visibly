'use strict'

const fs = require('fs')
const { expressBlock } = require('./snippets')

const ALREADY_INJECTED_MARKER = '// Visibly bot tracking'

/**
 * Injects the Visibly tracking middleware into an Express entry file.
 *
 * Strategy: find the line where `express()` is called and assigned
 * (e.g. `const app = express()`) and insert the app.use() block
 * immediately after it. Falls back to appending at end of file.
 */
function injectIntoExpress(filePath) {
  const source = fs.readFileSync(filePath, 'utf8')

  // Guard: already injected
  if (source.includes(ALREADY_INJECTED_MARKER)) {
    return { action: 'already_injected', path: filePath }
  }

  const lines = source.split('\n')

  // Look for the app initialisation line: `= express()` or `express()`
  let insertIdx = -1
  for (let i = 0; i < lines.length; i++) {
    if (/=\s*express\s*\(/.test(lines[i]) || /^const app\s*=/.test(lines[i])) {
      insertIdx = i
      break
    }
  }

  const block = expressBlock()

  if (insertIdx === -1) {
    // Fallback: append at end of file
    const patched = source.trimEnd() + '\n' + block + '\n'
    fs.writeFileSync(filePath, patched, 'utf8')
    return { action: 'appended', path: filePath, warning: 'Could not find Express app initialisation — snippet appended at end of file. Review placement manually.' }
  }

  // Insert after the found line
  lines.splice(insertIdx + 1, 0, block)
  fs.writeFileSync(filePath, lines.join('\n'), 'utf8')
  return { action: 'injected', path: filePath }
}

module.exports = { injectIntoExpress }
