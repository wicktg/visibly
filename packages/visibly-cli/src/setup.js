'use strict'

const fs   = require('fs')
const path = require('path')
const { detectFramework, findNextMiddleware, findExpressEntry } = require('./detect')
const { createMiddleware, injectIntoMiddleware } = require('./inject-next')
const { injectIntoExpress } = require('./inject-express')
const { manualSnippet } = require('./snippets')

const ENV_KEY = 'VISIBLY_DOMAIN_ID'

/**
 * Writes or updates VISIBLY_DOMAIN_ID in .env.local.
 * Creates the file if it doesn't exist.
 * Updates the existing line if the key is already present.
 */
function writeEnvLocal(domainId, cwd = process.cwd()) {
  const envPath = path.join(cwd, '.env.local')
  const line = `${ENV_KEY}=${domainId}`

  if (!fs.existsSync(envPath)) {
    fs.writeFileSync(envPath, line + '\n', 'utf8')
    return { action: 'created', path: envPath }
  }

  let contents = fs.readFileSync(envPath, 'utf8')

  if (contents.includes(ENV_KEY)) {
    // Replace existing line
    contents = contents.replace(new RegExp(`^${ENV_KEY}=.*$`, 'm'), line)
    fs.writeFileSync(envPath, contents, 'utf8')
    return { action: 'updated', path: envPath }
  }

  // Append to end (ensure trailing newline before appending)
  if (!contents.endsWith('\n')) contents += '\n'
  fs.writeFileSync(envPath, contents + line + '\n', 'utf8')
  return { action: 'appended', path: envPath }
}

/**
 * Main setup command.
 * @param {string} domainId
 * @param {{ cwd?: string }} options
 */
function runSetup(domainId, { cwd = process.cwd() } = {}) {
  if (!domainId) {
    console.error('\nError: --domain-id is required.\n')
    console.error('  Usage: npx visibly-cli setup --domain-id <your-domain-id>\n')
    process.exit(1)
  }

  console.log('\n  Setting up Visibly bot tracking...\n')

  const framework = detectFramework(cwd)

  // ── Next.js ────────────────────────────────────────────────────────────────
  if (framework === 'next') {
    const { path: mwPath, exists } = findNextMiddleware(cwd)

    let result
    if (exists) {
      result = injectIntoMiddleware(mwPath)
    } else {
      result = createMiddleware(mwPath, domainId)
    }

    const relPath = path.relative(cwd, result.path)

    if (result.action === 'already_injected') {
      console.log(`  ✓ Tracking already present in ${relPath} — no changes made.`)
    } else if (result.action === 'created') {
      console.log(`  ✓ Created ${relPath}`)
    } else if (result.action === 'injected') {
      console.log(`  ✓ Injected tracking into ${relPath}`)
    } else if (result.action === 'appended') {
      console.log(`  ✓ Appended tracking to ${relPath}`)
      if (result.warning) console.log(`  ⚠ ${result.warning}`)
    }

    const envResult = writeEnvLocal(domainId, cwd)
    console.log(`  ✓ ${envResult.action === 'created' ? 'Created' : 'Updated'} .env.local with ${ENV_KEY}`)

    console.log('\n  Done! Deploy your site to start recording bot visits.\n')
    return
  }

  // ── Express ────────────────────────────────────────────────────────────────
  if (framework === 'express') {
    const entryPath = findExpressEntry(cwd)

    if (!entryPath) {
      console.log('  Express detected but entry file not found.')
      console.log(manualSnippet(domainId))
      process.exit(0)
    }

    const result = injectIntoExpress(entryPath)
    const relPath = path.relative(cwd, result.path)

    if (result.action === 'already_injected') {
      console.log(`  ✓ Tracking already present in ${relPath} — no changes made.`)
    } else if (result.action === 'injected') {
      console.log(`  ✓ Injected tracking into ${relPath}`)
    } else if (result.action === 'appended') {
      console.log(`  ✓ Appended tracking to ${relPath}`)
      if (result.warning) console.log(`  ⚠ ${result.warning}`)
    }

    const envResult = writeEnvLocal(domainId, cwd)
    console.log(`  ✓ ${envResult.action === 'created' ? 'Created' : 'Updated'} .env.local with ${ENV_KEY}`)

    console.log('\n  Done! Deploy your site to start recording bot visits.\n')
    return
  }

  // ── Unknown / fallback ─────────────────────────────────────────────────────
  console.log('  Framework not detected automatically.')
  console.log(manualSnippet(domainId))
}

module.exports = { runSetup }
