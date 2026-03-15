#!/usr/bin/env node
'use strict'

const { runSetup } = require('../src/setup')

const args = process.argv.slice(2)
const command = args[0]

if (!command || command === 'help' || command === '--help' || command === '-h') {
  console.log(`
  Visibly CLI

  Commands:
    setup   Instrument your server to track AI bot visits

  Usage:
    npx visibly-cli setup --domain-id <your-domain-id>

  Options:
    --domain-id   Your Visibly domain ID (found in the dashboard)
    --help        Show this help message
`)
  process.exit(0)
}

if (command === 'setup') {
  // Parse --domain-id flag
  const domainIdIdx = args.indexOf('--domain-id')
  const domainId = domainIdIdx !== -1 ? args[domainIdIdx + 1] : null

  runSetup(domainId)
  process.exit(0)
}

console.error(`\n  Unknown command: ${command}\n  Run "npx visibly-cli --help" for usage.\n`)
process.exit(1)
