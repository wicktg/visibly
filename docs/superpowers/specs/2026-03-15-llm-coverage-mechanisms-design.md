# LLM Coverage: Three Interconnected Mechanisms
**Date:** 2026-03-15
**Status:** Approved (v2 — blocker fixes applied)

---

## Overview

Three mechanisms that together make the LLM Coverage section fully functional and data-driven:

1. **Mechanism 1** — Accurate robots.txt parsing via `robots-parser`
2. **Mechanism 2** — Bot visit tracking with zero-friction setup CLI
3. **Mechanism 3** — Avg. Citation Rank column wired to existing citation data

Each mechanism is independently deployable. They share the LLMCoverageSection UI but have no runtime coupling.

---

## Mechanism 1: Accurate Crawler Access Detection

**What it does:** Replaces the manual line-by-line robots.txt parser in `/api/indexing/status` with the `robots-parser` npm library, which handles edge cases correctly (wildcards, `Allow`/`Disallow` precedence, `$` anchors, encoded paths).

**Change scope:** One file — `src/app/api/indexing/status/route.ts`.

**Return contract (unchanged):** The route already returns `{ robots_crawlers: Record<string, 'allowed'|'blocked'|'unknown'> }`. This shape is preserved — only the parser internals change. No callers break.

**Caching:** The route fetches robots.txt live on each call. This is acceptable for v1 (the endpoint is called on dashboard load, not in a hot loop). A `Cache-Control` header from the origin is respected by `fetch`. No additional caching layer is added now.

**Before:**
- Manual string parsing: splits by newline, checks for `User-agent:` and `Disallow:` lines
- Misses `Allow:` overrides, `*` wildcard agent, path specificity rules

**After:**
```ts
import robotsParser from 'robots-parser'

const robots = robotsParser(url, body)
const status = robots.isAllowed('/', botName) ? 'allowed' : 'blocked'
```

**Bot names to test per model:**

| Model | Bots |
|---|---|
| ChatGPT | `GPTBot`, `ChatGPT-User` |
| Claude | `ClaudeBot`, `anthropic-ai` |
| Perplexity | `PerplexityBot` |
| Gemini | `Google-Extended` |

**Status derivation (unchanged):** if any bot is `blocked` → `blocked`; all `allowed` → `allowed`; else `unknown`.

**Install:** `npm install robots-parser`

---

## Mechanism 2: Bot Visit Tracking

**What it does:** Records when real AI crawlers visit the user's site and surfaces "Last Crawled" timestamps in the dashboard — replacing static mock data.

### Database

New table: `bot_visits`

```sql
CREATE TABLE bot_visits (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  domain_id   uuid REFERENCES domains(id) ON DELETE CASCADE,
  bot_name    text NOT NULL,          -- normalised name, e.g. "GPTBot" (not raw UA)
  visited_at  timestamptz NOT NULL DEFAULT now(),
  path        text,                   -- optional, the URL path visited
  user_agent  text                    -- raw UA string for auditing only
);

-- Primary query pattern: latest visit per bot for a domain
CREATE INDEX bot_visits_domain_bot_time_idx ON bot_visits (domain_id, bot_name, visited_at DESC);
-- Pruning / TTL scans
CREATE INDEX bot_visits_visited_at_idx ON bot_visits (visited_at);
```

**Grouping key:** `bot_name` is the grouping key, not `user_agent`. The ingest endpoint normalises the incoming UA to a canonical bot name (e.g. any UA matching `GPTBot` → stored as `"GPTBot"`). Different UA versions of the same bot are collapsed to the same `bot_name`. Raw UA is kept in `user_agent` for auditing but never used for aggregation.

**Data retention:** Rows older than 90 days are pruned by a scheduled Supabase cron or a manual SQL job. This is not implemented in v1 but the `visited_at` index above is added in anticipation.

### API Endpoints

**Ingest:** `POST /api/bot-visit/[domain_id]`
- Reads `user-agent` header
- Matches against known bot patterns; ignores requests with no matching bot UA (early return 204)
- Normalises matched UA to canonical `bot_name` (see table above)
- Inserts row into `bot_visits`
- Returns `204 No Content` (fast, fire-and-forget friendly)

**UA normalisation:** The ingest endpoint uses a static lookup table — a hardcoded array of `{ pattern: RegExp, canonicalName: string }` entries. This table is the single source of truth for which UAs are accepted and what they map to:

```ts
const BOT_PATTERNS = [
  { pattern: /GPTBot/i,          canonical: 'GPTBot'          },
  { pattern: /ChatGPT-User/i,    canonical: 'ChatGPT-User'    },
  { pattern: /ClaudeBot/i,       canonical: 'ClaudeBot'       },
  { pattern: /anthropic-ai/i,    canonical: 'anthropic-ai'    },
  { pattern: /PerplexityBot/i,   canonical: 'PerplexityBot'   },
  { pattern: /Google-Extended/i, canonical: 'Google-Extended' },
]
// Returns canonical name or null (rejected)
function normaliseBotUA(ua: string): string | null {
  return BOT_PATTERNS.find(b => b.pattern.test(ua))?.canonical ?? null
}
```

Adding a new bot is a one-line change to this table. No library dependency needed.

**Security model:** The endpoint is intentionally public — domain_id is a UUID (128-bit, unguessable) which serves as the shared secret, consistent with how analytics tracking pixels work (Plausible, Fathom, etc.). The endpoint only writes a `bot_name` + timestamp — no PII, no user data. Spam mitigation: requests that do not match a known bot UA pattern are rejected immediately without a DB write, limiting useful spam surface. Rate limiting is **not implemented in v1** — deferred to the same point the 90-day retention pruning is added. If Vercel is the deployment target, Vercel's built-in DDoS protection covers gross abuse. This tradeoff is explicitly accepted for v1.

**Query:** `GET /api/bot-visit?domain_id=xxx`
- Returns last visit timestamp per bot name
- Response shape: `{ visits: Record<string, string | null> }` (ISO timestamps)

### LLMCoverageSection UI Change

The "Last Crawled" card currently uses static `MOCK` data. After this mechanism:
- On load, fetches `GET /api/bot-visit?domain_id=xxx`
- Maps bot names → model names → displays real timestamps
- Falls back to "Never" if no visits recorded

The card also shows a **"Setup Tracking"** callout when `visits` is empty for all models:

```
┌─────────────────────────────────────────┐
│ Last Crawled                            │
│ Most recent bot visit per model         │
├─────────────────────────────────────────┤
│ ⚠ No visits recorded yet               │
│ Run setup in your project to start      │
│ tracking bot visits:                    │
│                                         │
│ npx visibly setup --domain-id abc123    │
│                                [Copy]   │
└─────────────────────────────────────────┘
```

### Setup CLI: `@visibly/cli`

A standalone npm package users run once to instrument their server.

**Command:**
```bash
npx visibly setup --domain-id <your-domain-id>
```

**What it does:**

1. Reads `package.json` dependencies to detect framework:
   - `"next"` present in `dependencies` or `devDependencies` → Next.js path
   - `"express"` present → Express path
   - Both present → Next.js path takes precedence (custom Express server is a Next.js pattern)
   - Neither → print manual snippet and exit with code 0

2. **Next.js path:**
   - If `middleware.ts` / `middleware.js` exists → injects tracking block non-destructively before the final `return NextResponse.next()`
   - If it doesn't exist → creates `middleware.ts` from template with correct `config.matcher`

3. **Express path:**
   - Finds entry file (`server.js`, `app.js`, `index.js`, `src/index.ts` — checked in that order)
   - Injects `app.use(visiblyTracker)` near top, after `const app = express()`

4. Writes `VISIBLY_DOMAIN_ID=<id>` to `.env.local` (creates file if absent, appends if present)

5. Prints success summary: what was created/modified

**Injected snippet (Next.js):**
```ts
// Visibly bot tracking — added by npx visibly setup
const _vua = request.headers.get('user-agent') ?? ''
if (/GPTBot|ClaudeBot|anthropic-ai|PerplexityBot|Google-Extended|ChatGPT-User/.test(_vua))
  fetch(`https://visibly.io/api/bot-visit/${process.env.VISIBLY_DOMAIN_ID}`, {
    method: 'POST', headers: { 'user-agent': _vua }
  })
// end Visibly
```

**Injected snippet (Express):**
```js
// Visibly bot tracking — added by npx visibly setup
app.use((req, _res, next) => {
  const _vua = req.headers['user-agent'] || ''
  if (/GPTBot|ClaudeBot|anthropic-ai|PerplexityBot|Google-Extended|ChatGPT-User/.test(_vua))
    fetch(`https://visibly.io/api/bot-visit/${process.env.VISIBLY_DOMAIN_ID}`, {
      method: 'POST', headers: { 'user-agent': _vua }
    })
  next()
})
// end Visibly
```

**Manual snippet (fallback, printed to terminal):**
```
Framework not detected. Add this to your server's request handler:

fetch('https://visibly.io/api/bot-visit/<domain-id>', {
  method: 'POST',
  headers: { 'user-agent': <incoming-user-agent-header> }
})
```

**Package structure:**
```
packages/visibly-cli/
  bin/visibly.js        ← entry, parses args
  src/setup.js          ← main logic
  src/detect.js         ← framework detection
  src/inject-next.js    ← Next.js file manipulation
  src/inject-express.js ← Express file manipulation
  src/snippets.js       ← snippet strings
  package.json          ← name: "@visibly/cli", bin: { visibly: "./bin/visibly.js" }
```

---

## Mechanism 3: Avg. Citation Rank

**What it does:** Replaces the "Crawlable Pages" column in the Visibility table with "Avg. Rank" — a per-LLM metric derived from existing citation data already in the database.

**Why it's better than Crawlable Pages:**
- Crawlable pages from robots.txt is the same number for all LLMs (robots.txt uses `*` or per-agent rules that don't differentiate page counts)
- Avg. Rank is genuinely per-LLM and directly reflects visibility quality

**Rank mapping:**

| Citation position | Rank value |
|---|---|
| `first` | 1 |
| `top3` | 2 |
| `mentioned` | 3 |
| `not_found` | (excluded) |

Lower is better (rank 1 = cited first consistently).

**Computation:** Added to `/api/citation/score` (or a new `/api/citation/rank` endpoint):

```ts
// For each model, query citations table:
SELECT position, COUNT(*) as n
FROM citations
WHERE domain_id = $1 AND model = $2 AND position != 'not_found'
GROUP BY position

// Map and average:
const rankMap = { first: 1, top3: 2, mentioned: 3 }
const avgRank = weightedAvg(rows, r => rankMap[r.position], r => r.n)
```

**Null average case:** If all citations for an LLM are `not_found` (or there are zero citation rows), `avgRank` is `null`. Display as `—` in M.muted. This prevents division-by-zero and clearly communicates "no data yet."

**Display in table:**
- `null` → `—` in M.muted
- `≤ 1.5` → shown in green (M.success = `#16a34a`)
- `> 1.5 and ≤ 2.5` → shown in amber (M.warning = `#d97706`)
- `> 2.5` → shown in M.dark (`#374151`)
- Values are always between 1.0 and 3.0 by construction (rank map only produces 1, 2, 3); no out-of-range case is possible.

**Citations table fields depended on:** `position` column with enum values `'first' | 'top3' | 'mentioned' | 'not_found'`, `domain_id` uuid, `model` text. These are the only fields read for this feature.

**Column header:** "Avg. Rank" with subtitle tooltip "Lower = cited earlier"

**Crawlable Pages column:** permanently removed from the UI. It is not referenced anywhere else in the dashboard.

---

## Implementation Order

1. Mechanism 1 — smallest change, immediate quality improvement, no new infra
2. Mechanism 3 — piggybacks existing data, no new tables, high value
3. Mechanism 2 (API + DB) — new endpoint + table
4. Mechanism 2 (CLI package) — separate package, can ship after dashboard is live

---

## Files Affected

| File | Change |
|---|---|
| `src/app/api/indexing/status/route.ts` | Use robots-parser (M1) |
| `src/app/api/citation/score/route.ts` | Add avg_rank per model (M3) |
| `src/app/api/bot-visit/[domain_id]/route.ts` | New — ingest visits (M2) |
| `src/app/api/bot-visit/route.ts` | New — query visits (M2) |
| `src/components/dashboard/LLMCoverageSection.tsx` | Wire real data for all 3 mechanisms |
| `supabase/migrations/YYYYMMDD_bot_visits.sql` | New table (M2) |
| `packages/visibly-cli/` | New package (M2 CLI) |
