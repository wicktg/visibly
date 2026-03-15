'use strict'

const fs   = require('fs')
const path = require('path')

/**
 * Reads package.json from cwd and returns the detected framework.
 * @returns {'next' | 'express' | 'unknown'}
 */
function detectFramework(cwd = process.cwd()) {
  const pkgPath = path.join(cwd, 'package.json')

  if (!fs.existsSync(pkgPath)) {
    return 'unknown'
  }

  let pkg
  try {
    pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
  } catch {
    return 'unknown'
  }

  const deps = {
    ...pkg.dependencies,
    ...pkg.devDependencies,
  }

  // Next.js takes precedence — a custom Express server inside a Next.js app
  // is still a Next.js project at its core.
  if (deps['next']) return 'next'
  if (deps['express']) return 'express'
  return 'unknown'
}

/**
 * Finds the middleware file for a Next.js project.
 * Returns the path if it exists, or null if it needs to be created.
 * @returns {{ path: string, exists: boolean }}
 */
function findNextMiddleware(cwd = process.cwd()) {
  const candidates = [
    'middleware.ts',
    'middleware.js',
    'src/middleware.ts',
    'src/middleware.js',
  ]

  for (const rel of candidates) {
    const abs = path.join(cwd, rel)
    if (fs.existsSync(abs)) return { path: abs, exists: true }
  }

  // Default creation path: src/middleware.ts if src/ exists, else middleware.ts at root
  const srcDir = path.join(cwd, 'src')
  const defaultPath = fs.existsSync(srcDir)
    ? path.join(srcDir, 'middleware.ts')
    : path.join(cwd, 'middleware.ts')

  return { path: defaultPath, exists: false }
}

/**
 * Finds the Express entry file.
 * @returns {string | null} absolute path, or null if not found
 */
function findExpressEntry(cwd = process.cwd()) {
  const candidates = [
    'server.js',
    'server.ts',
    'app.js',
    'app.ts',
    'index.js',
    'index.ts',
    'src/server.js',
    'src/server.ts',
    'src/app.js',
    'src/app.ts',
    'src/index.js',
    'src/index.ts',
  ]

  for (const rel of candidates) {
    const abs = path.join(cwd, rel)
    if (fs.existsSync(abs)) return abs
  }

  return null
}

module.exports = { detectFramework, findNextMiddleware, findExpressEntry }
