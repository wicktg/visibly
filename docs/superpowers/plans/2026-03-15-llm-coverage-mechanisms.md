# LLM Coverage Mechanisms Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make LLMCoverageSection fully data-driven by wiring accurate robots.txt parsing, real bot visit timestamps, and per-LLM avg citation rank — replacing all mock data.

**Architecture:** Three independent backend changes (robots-parser swap, avg_rank query, bot_visits table + API) converge in a single frontend component update to LLMCoverageSection. Each mechanism can be shipped independently without breaking the others.

**Tech Stack:** Next.js 15 App Router, TypeScript, Supabase (Postgres), `robots-parser` npm library

**Spec:** `docs/superpowers/specs/2026-03-15-llm-coverage-mechanisms-design.md`

> **Note:** The `@visibly/cli` npm package (npx setup tool) is a separate deliverable not covered by this plan. It has no dependencies on this plan's work and can be built independently.

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `src/lib/bot-patterns.ts` | **Create** | Single source of truth for bot UA → canonical name mapping |
| `src/app/api/indexing/status/route.ts` | **Modify** | Swap manual robots.txt parser for `robots-parser` library |
| `src/app/api/citation/score/route.ts` | **Modify** | Add `avg_rank` per LLM model to response |
| `src/app/api/bot-visit/[domain_id]/route.ts` | **Create** | Public ingest endpoint — records bot visits |
| `src/app/api/bot-visit/route.ts` | **Create** | Authenticated query endpoint — returns last visit per bot |
| `src/components/dashboard/LLMCoverageSection.tsx` | **Modify** | Wire all 3 mechanisms, replace mock data, add setup callout |
| `supabase/migrations/20260315000000_bot_visits.sql` | **Create** | bot_visits table + indexes |

---

## Chunk 1: Mechanism 1 — Accurate robots.txt Parsing

### Task 1: Install robots-parser

**Files:**
- Modify: `package.json` (via npm install)

- [ ] **Step 1: Install the library**

  ```bash
  cd visibly-next
  npm install robots-parser
  npm install --save-dev @types/robots-parser
  ```

  Expected: `robots-parser` appears in `package.json` dependencies. Note: `@types/robots-parser` may not exist — if the install errors, skip it (the library ships its own types).

- [ ] **Step 2: Verify types are available**

  ```bash
  npx tsc --noEmit
  ```

  Expected: No new errors introduced. If you see `Cannot find module 'robots-parser'` errors, the library's types are not bundled and you need to create `src/types/robots-parser.d.ts`:

  ```ts
  declare module 'robots-parser' {
    interface Robot {
      isAllowed(url: string, ua?: string): boolean | undefined
    }
    function robotsParser(url: string, content: string): Robot
    export = robotsParser
  }
  ```

- [ ] **Step 3: Commit**

  ```bash
  git add package.json package-lock.json
  git commit -m "chore: install robots-parser for accurate UA parsing"
  ```

---

### Task 2: Swap manual robots.txt parser

**Files:**
- Modify: `src/app/api/indexing/status/route.ts`

**Context:** The current file (lines 48–72) manually splits the robots.txt by newline, looks for `User-agent:` and `Disallow:` lines, and checks for `Disallow: /`. This misses `Allow:` overrides, wildcard `*` agent resolution, and path specificity rules. We replace that block with `robots-parser`.

**Return contract stays identical:** `robots_crawlers: Record<string, 'allowed'|'blocked'|'unknown'>` — no callers break.

- [ ] **Step 1: Read the current file**

  Open `src/app/api/indexing/status/route.ts`. Locate lines 48–72 — the manual parser block.

- [ ] **Step 2: Delete the existing manual parser block**

  In `src/app/api/indexing/status/route.ts`, **delete lines 49–72 in their entirety** — from `const bots = [...]` through the closing `for` loop that sets `'allowed'` / `'unknown'`. This is the entire manual parsing section.

- [ ] **Step 3: Insert the robots-parser block**

  In place of the deleted lines, insert:

  ```ts
  // Parse AI bot access from robots.txt content
  import robotsParser from 'robots-parser'

  const bots = ['GPTBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended', 'ChatGPT-User', 'anthropic-ai', 'cohere-ai', 'ia_archiver']
  const robotsAnalysis: Record<string, 'allowed' | 'blocked' | 'unknown'> = {}

  if (results.robots_txt?.content) {
    const robotsUrl = `${base}/robots.txt`
    const robots = robotsParser(robotsUrl, results.robots_txt.content)
    for (const bot of bots) {
      const allowed = robots.isAllowed('/', bot)
      // isAllowed returns:
      //   false     → bot is explicitly Disallowed (blocked)
      //   true      → bot is explicitly Allowed
      //   undefined → no matching rule; robots.txt spec says default is allow
      // Since we have robots.txt content here, any non-false result = allowed.
      robotsAnalysis[bot] = allowed === false ? 'blocked' : 'allowed'
    }
  } else {
    // No content: if the file exists (non-200 or timeout), status is unknown.
    // If it doesn't exist at all, bots are implicitly allowed by convention.
    for (const bot of bots) {
      robotsAnalysis[bot] = results.robots_txt?.exists ? 'allowed' : 'unknown'
    }
  }
  ```

  Move the `import robotsParser from 'robots-parser'` line to the top of the file with the other imports.

- [ ] **Step 5: Type-check**

  ```bash
  npx tsc --noEmit
  ```

  Expected: No errors. If `robots-parser` import errors, ensure the type declaration from Task 1 Step 2 is in place.

- [ ] **Step 6: Smoke test**

  Start the dev server (`npm run dev`) and navigate to the LLM Coverage section in the dashboard. Open the Network tab and inspect the `/api/indexing/status?domain_id=<id>` response.

  Expected response shape:
  ```json
  {
    "robots_crawlers": {
      "GPTBot": "allowed",
      "ClaudeBot": "allowed",
      "PerplexityBot": "blocked",
      "Google-Extended": "allowed",
      "ChatGPT-User": "allowed",
      "anthropic-ai": "allowed",
      "cohere-ai": "allowed",
      "ia_archiver": "unknown"
    }
  }
  ```
  All values must be exactly `"allowed"`, `"blocked"`, or `"unknown"` — never `null`, `undefined`, or `true`/`false`. The Crawler Access card in the UI should show updated pills matching these values.

- [ ] **Step 7: Commit**

  ```bash
  git add src/app/api/indexing/status/route.ts
  git commit -m "feat(m1): replace manual robots.txt parser with robots-parser library"
  ```

---

## Chunk 2: Mechanism 3 — Avg. Citation Rank

### Task 3: Add avg_rank to citation score endpoint

**Files:**
- Modify: `src/app/api/citation/score/route.ts`

**Context:** The citations table has columns `llm_name` (values: `'chatgpt'`, `'perplexity'`, `'claude'`, `'gemini'`), `position` (values: `'first'`, `'top3'`, `'mentioned'`, `'not_found'`), `domain_id`, `prompt_id`. We need the weighted average rank per LLM across all prompts.

Rank map: `first → 1`, `top3 → 2`, `mentioned → 3`, `not_found → excluded from query via .neq()`. If all rows for a model are `not_found`, the query returns zero rows → `avgRankByModel[llm] = null` → shown as `—` in the UI. This is intentional: null means "not enough citation data to rank".

- [ ] **Step 1: Add avg_rank query after the existing `promptBreakdown` block**

  In `src/app/api/citation/score/route.ts`, after the `promptBreakdown` computation (around line 92) and **before the final `return NextResponse.json(...)` at line 97**, add:

  ```ts
  // Avg. Citation Rank per model
  const llmNames = ['chatgpt', 'perplexity', 'claude', 'gemini']
  const rankMap: Record<string, number> = { first: 1, top3: 2, mentioned: 3 }

  const avgRankByModel: Record<string, number | null> = {}

  await Promise.all(llmNames.map(async (llm) => {
    const { data: rows } = await supabase
      .from('citations')
      .select('position')
      .eq('domain_id', domain_id)
      .eq('llm_name', llm)
      .neq('position', 'not_found')

    if (!rows || rows.length === 0) {
      avgRankByModel[llm] = null
      return
    }

    const total = rows.reduce((sum, r) => sum + (rankMap[r.position] ?? 0), 0)
    avgRankByModel[llm] = Math.round((total / rows.length) * 10) / 10
  }))
  ```

- [ ] **Step 2: Include avg_rank in the response**

  In the `return NextResponse.json({...})` block, add `avg_rank: avgRankByModel` to the response object.

- [ ] **Step 3: Type-check**

  ```bash
  npx tsc --noEmit
  ```

  Expected: No errors.

- [ ] **Step 4: Smoke test**

  Call `GET /api/citation/score?domain_id=<id>` in the browser or with curl. Verify the response includes `avg_rank: { chatgpt: 1.5, perplexity: null, ... }`. Null means no non-`not_found` citations for that model.

- [ ] **Step 5: Commit**

  ```bash
  git add src/app/api/citation/score/route.ts
  git commit -m "feat(m3): add avg_rank per LLM model to citation score endpoint"
  ```

---

### Task 4: Replace "Crawlable Pages" with "Avg. Rank" in LLMCoverageSection table

**Files:**
- Modify: `src/components/dashboard/LLMCoverageSection.tsx`

**Context:** The Visibility table currently has columns: Model, Mentions, Coverage, Crawlable Pages. We replace "Crawlable Pages" with "Avg. Rank". The section already calls `/api/citation/score` — actually it does not yet; it uses MOCK data. This task only updates the table column header and display logic. Full data wiring happens in Chunk 4.

- [ ] **Step 1: Update column header**

  In `LLMCoverageSection.tsx`, find the `thead` row (around line 175):

  ```tsx
  {['Model', 'Mentions', 'Coverage', 'Crawlable Pages'].map(h => (
  ```

  Change to:

  ```tsx
  {['Model', 'Mentions', 'Coverage', 'Avg. Rank'].map(h => (
  ```

- [ ] **Step 2: Update the "Crawlable Pages" cell to "Avg. Rank" cell**

  Find the `{/* Crawlable pages */}` cell (around line 211):

  ```tsx
  {/* Crawlable pages */}
  <td style={{ padding: '11px 16px', borderBottom: rowBorder }}>
    <span style={{ fontSize: 13, color: blocked ? M.muted : M.dark }}>
      {blocked ? '0' : mock.pages}
    </span>
  </td>
  ```

  Replace with (still using mock data for now — wired to real data in Chunk 4):

  ```tsx
  {/* Avg. Rank */}
  <td style={{ padding: '11px 16px', borderBottom: rowBorder }}>
    <span style={{ fontSize: 13, color: blocked ? M.muted : M.dark }}>
      {blocked ? '—' : '—'}
    </span>
  </td>
  ```

  Note: Both cases show `'—'` — this is intentional. Real data wiring happens in Task 9 (Chunk 4).

- [ ] **Step 3: Type-check and visual check**

  ```bash
  npx tsc --noEmit
  ```

  Open dashboard → LLM Coverage. Confirm the table column reads "Avg. Rank" and shows `—` for all rows.

- [ ] **Step 4: Commit**

  ```bash
  git add src/components/dashboard/LLMCoverageSection.tsx
  git commit -m "feat(m3): replace Crawlable Pages column with Avg. Rank placeholder"
  ```

---

## Chunk 3: Mechanism 2 — Bot Visit Tracking (Backend)

### Task 5: Create bot-patterns shared module

**Files:**
- Create: `src/lib/bot-patterns.ts`

**Context:** This module is the single source of truth for which user-agents are accepted and what canonical name they map to. Used by the ingest API endpoint. Isolated here so the future CLI can reference the same list.

- [ ] **Step 1: Create the file**

  ```ts
  // src/lib/bot-patterns.ts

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
  ```

- [ ] **Step 2: Type-check**

  ```bash
  npx tsc --noEmit
  ```

  Expected: No errors.

- [ ] **Step 3: Commit**

  ```bash
  git add src/lib/bot-patterns.ts
  git commit -m "feat(m2): add bot-patterns module for UA normalisation"
  ```

---

### Task 6: Create bot_visits migration

**Files:**
- Create: `supabase/migrations/20260315000000_bot_visits.sql`

- [ ] **Step 1: Create migrations directory and file**

  ```bash
  mkdir -p visibly-next/supabase/migrations
  ```

  Create `supabase/migrations/20260315000000_bot_visits.sql`:

  ```sql
  -- bot_visits: records each visit by a known AI crawler to a user's domain.
  -- bot_name is the normalised canonical name (e.g. "GPTBot"), not the raw UA.
  -- Raw UA is stored in user_agent for audit purposes only.

  CREATE TABLE IF NOT EXISTS bot_visits (
    id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    domain_id   uuid        NOT NULL REFERENCES domains(id) ON DELETE CASCADE,
    bot_name    text        NOT NULL,
    visited_at  timestamptz NOT NULL DEFAULT now(),
    path        text,
    user_agent  text
  );

  -- Primary query: latest visit per bot for a domain (dashboard load)
  CREATE INDEX bot_visits_domain_bot_time_idx
    ON bot_visits (domain_id, bot_name, visited_at DESC);

  -- Secondary: future retention/pruning job (90-day TTL, not implemented in v1)
  CREATE INDEX bot_visits_visited_at_idx
    ON bot_visits (visited_at);

  -- RLS: users can only read bot_visits for domains they own.
  -- The ingest endpoint uses service-role and bypasses this policy.
  ALTER TABLE bot_visits ENABLE ROW LEVEL SECURITY;

  CREATE POLICY "users can read own domain bot visits"
    ON bot_visits FOR SELECT
    USING (
      domain_id IN (
        SELECT id FROM domains WHERE user_id = auth.uid()
      )
    );
  ```

- [ ] **Step 2: Run migration in Supabase**

  In the Supabase dashboard SQL editor, paste and run the migration SQL. Or, if using the Supabase CLI:

  ```bash
  supabase db push
  ```

  Verify the `bot_visits` table appears in the Table Editor with the correct columns.

- [ ] **Step 3: Commit the migration file**

  ```bash
  git add supabase/migrations/20260315000000_bot_visits.sql
  git commit -m "feat(m2): add bot_visits table migration"
  ```

---

### Task 7: Create bot visit ingest endpoint

**Files:**
- Create: `src/app/api/bot-visit/[domain_id]/route.ts`

**Context:** Public endpoint — no auth. Reads `user-agent` header, normalises to canonical bot name, inserts row. Returns 204. Rejects non-bot UAs without a DB write.

**Important — Supabase client on a public endpoint:** This endpoint has no session cookie, so `createClient()` (user-scoped) will behave as an anonymous client. The `domains` table likely has RLS restricting reads to authenticated users, which would make the domain existence check always return null. Use the **service-role client** (`createAdminClient`) for both the domain check and the insert. Check `src/lib/supabase/server.ts` (or equivalent) to confirm the admin client function name.

- [ ] **Step 1: Confirm the service-role client export**

  Open `src/lib/supabase/server.ts`. Look for a function that uses `SUPABASE_SERVICE_ROLE_KEY` or similar. It may be named `createAdminClient`, `createServiceClient`, or `createServerClient` with service role credentials. Note the exact function name — use it in the next step.

  The existing `src/lib/supabase/server.ts` uses `createServerClient` from `@supabase/ssr` — that is cookie-based and will not work for a public endpoint with no session. For service-role access, use `@supabase/supabase-js` directly (already installed as a dependency).

  Add to `src/lib/supabase/server.ts`:
  - Add this import at the top (alongside the existing `@supabase/ssr` import):
    ```ts
    import { createClient as createSupabaseClient } from '@supabase/supabase-js'
    ```
    The alias `createSupabaseClient` avoids a naming collision with the existing `createClient` export in the same file. This alias pattern is already used elsewhere in the codebase (e.g. `src/lib/citation/score.ts`).
  - Add this function at the bottom:
    ```ts
    export function createAdminClient() {
      // Service-role client: bypasses RLS. Only use in server-side code, never expose to client.
      return createSupabaseClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      )
    }
    ```

  Note: `@supabase/supabase-js` is already in `package.json` — no install needed.

  Also add `SUPABASE_SERVICE_ROLE_KEY` to your `.env.local` (copy from Supabase dashboard → Settings → API → service_role key).

- [ ] **Step 2: Create the ingest route**

  ```ts
  // src/app/api/bot-visit/[domain_id]/route.ts
  import { NextRequest, NextResponse } from 'next/server'
  import { createAdminClient } from '@/lib/supabase/server'  // service-role (added in Step 1)
  import { normaliseBotUA } from '@/lib/bot-patterns'

  export async function POST(
    req: NextRequest,
    { params }: { params: Promise<{ domain_id: string }> }
  ) {
    const { domain_id } = await params
    const ua = req.headers.get('user-agent') ?? ''

    // Reject non-bot UAs immediately — no DB write
    const botName = normaliseBotUA(ua)
    if (!botName) return new NextResponse(null, { status: 204 })

    // Validate domain_id is a real UUID — prevents spam writes for garbage IDs.
    // Uses service-role client because this endpoint has no session cookie.
    const supabase = createAdminClient()
    const { data: domain } = await supabase
      .from('domains')
      .select('id')
      .eq('id', domain_id)
      .single()

    if (!domain) return new NextResponse(null, { status: 204 })

    // Extract path from Referer header if present, else null
    const referer = req.headers.get('referer')
    let path: string | null = null
    if (referer) {
      try { path = new URL(referer).pathname } catch { /* ignore */ }
    }

    await supabase.from('bot_visits').insert({
      domain_id,
      bot_name: botName,
      user_agent: ua,
      path,
    })

    return new NextResponse(null, { status: 204 })
  }
  ```

- [ ] **Step 3: Type-check**

  ```bash
  npx tsc --noEmit
  ```

  Expected: No errors.

- [ ] **Step 4: Smoke test**

  ```bash
  # Simulate a GPTBot visit (replace DOMAIN_ID with a real domain UUID from your DB)
  curl -v -X POST http://localhost:3000/api/bot-visit/DOMAIN_ID \
    -H "user-agent: Mozilla/5.0 (compatible; GPTBot/1.0; +https://openai.com/gptbot)"
  # Expected: HTTP 204, no body. Check Supabase Table Editor → bot_visits: new row with bot_name="GPTBot".

  curl -v -X POST http://localhost:3000/api/bot-visit/DOMAIN_ID \
    -H "user-agent: Mozilla/5.0 Chrome/120"
  # Expected: HTTP 204, no body, NO new row in bot_visits (non-bot UA rejected).

  curl -v -X POST http://localhost:3000/api/bot-visit/00000000-0000-0000-0000-000000000000 \
    -H "user-agent: Mozilla/5.0 (compatible; GPTBot/1.0; +https://openai.com/gptbot)"
  # Expected: HTTP 204, no body, NO new row (garbage domain_id rejected).
  ```

- [ ] **Step 5: Commit**

  ```bash
  git add src/app/api/bot-visit/[domain_id]/route.ts src/lib/supabase/server.ts
  git commit -m "feat(m2): add bot visit ingest endpoint POST /api/bot-visit/[domain_id]"
  ```

---

### Task 8: Create bot visit query endpoint

**Files:**
- Create: `src/app/api/bot-visit/route.ts`

**Context:** Authenticated endpoint. Returns the most recent visit timestamp per canonical bot name for a given domain. Used by LLMCoverageSection to populate the "Last Crawled" card.

- [ ] **Step 1: Create the file**

  ```ts
  // src/app/api/bot-visit/route.ts
  import { NextRequest, NextResponse } from 'next/server'
  import { createClient } from '@/lib/supabase/server'
  import { BOT_PATTERNS } from '@/lib/bot-patterns'

  export async function GET(req: NextRequest) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const domain_id = req.nextUrl.searchParams.get('domain_id')
    if (!domain_id) return NextResponse.json({ error: 'domain_id required' }, { status: 400 })

    // Verify domain belongs to this user
    const { data: domain } = await supabase
      .from('domains')
      .select('id')
      .eq('id', domain_id)
      .eq('user_id', user.id)
      .single()

    if (!domain) return NextResponse.json({ error: 'Domain not found' }, { status: 404 })

    // Fetch latest visit per canonical bot name
    const canonicalNames = BOT_PATTERNS.map(b => b.canonical)

    const { data: rows } = await supabase
      .from('bot_visits')
      .select('bot_name, visited_at')
      .eq('domain_id', domain_id)
      .in('bot_name', canonicalNames)
      .order('visited_at', { ascending: false })

    // Build a map: canonical bot name → most recent ISO timestamp (or null)
    const visits: Record<string, string | null> = {}
    for (const name of canonicalNames) {
      visits[name] = rows?.find(r => r.bot_name === name)?.visited_at ?? null
    }

    return NextResponse.json({ visits })
  }
  ```

- [ ] **Step 2: Type-check**

  ```bash
  npx tsc --noEmit
  ```

  Expected: No errors.

- [ ] **Step 3: Smoke test**

  ```bash
  # In browser, navigate to dashboard (authenticated), then open DevTools console:
  fetch('/api/bot-visit?domain_id=YOUR_DOMAIN_ID').then(r => r.json()).then(console.log)
  # Expected: { visits: { GPTBot: "2026-03-15T...", ClaudeBot: null, ... } }
  ```

- [ ] **Step 4: Commit**

  ```bash
  git add src/app/api/bot-visit/route.ts
  git commit -m "feat(m2): add bot visit query endpoint GET /api/bot-visit"
  ```

---

## Chunk 4: LLMCoverageSection — Wire Real Data

### Task 9: Wire all three mechanisms into LLMCoverageSection

**Files:**
- Modify: `src/components/dashboard/LLMCoverageSection.tsx`

**Context:** Currently the component uses:
- `MOCK` object for Last Crawled hours, mentions, coverage (lines 60–65)
- `/api/indexing/status` for `robots_crawlers` (already real)
- Static `mock.pages` for Crawlable Pages (now replaced with Avg. Rank)

After this task:
- Last Crawled card: fetches `GET /api/bot-visit?domain_id=xxx`, shows real timestamps
- Avg. Rank column: fetches `GET /api/citation/score?domain_id=xxx`, uses `avg_rank` field
- Mentions and Coverage columns: remain on mock data for now (out of scope for this spec)
- Setup callout: shown in Last Crawled card when all visits are null

The `MOCK` object stays in the file but only `mentions` and `coverage` fields are still used from it — `hrsAgo` and `pages` are replaced with real data.

- [ ] **Step 1: Add state and fetch for bot visits**

  At the top of the `LLMCoverageSection` component function, add alongside the existing `crawlers` state:

  ```tsx
  const [botVisits, setBotVisits]           = useState<Record<string, string | null>>({})
  const [botVisitsLoaded, setBotVisitsLoaded] = useState(false)
  const [avgRanks, setAvgRanks]             = useState<Record<string, number | null>>({})
  ```

  The `botVisitsLoaded` flag prevents the setup callout from flashing on screen during the initial fetch. Without it, `Object.values({}).every(...)` returns `true` (empty array vacuous truth) and the callout appears briefly on every load.

  Add a new `useEffect` to fetch both bot visits and avg ranks when `domainId` changes (alongside the existing `fetchStatus` effect):

  ```tsx
  useEffect(() => {
    if (!domainId) return

    fetch(`/api/bot-visit?domain_id=${domainId}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        setBotVisits(data?.visits ?? {})
        setBotVisitsLoaded(true)
      })

    fetch(`/api/citation/score?domain_id=${domainId}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data?.avg_rank) setAvgRanks(data.avg_rank) })
  }, [domainId])
  ```

- [ ] **Step 2: Update the hrsText helper to work from ISO timestamps**

  The `hrsText` function currently takes `number | null`. Add a helper that converts an ISO timestamp to hours-ago:

  ```tsx
  function isoToHrsAgo(iso: string | null): number | null {
    if (!iso) return null
    const diff = Date.now() - new Date(iso).getTime()
    return Math.floor(diff / (1000 * 60 * 60))
  }
  ```

- [ ] **Step 3: Update the Last Crawled card (Card 2)**

  Find the Card 2 map block (around line 148). The current line:

  ```tsx
  const hrs = s === 'blocked' ? null : MOCK[m.name].hrsAgo
  ```

  Replace with:

  ```tsx
  // Map model bots to their most recent visit timestamp.
  // ISO 8601 strings are lexicographically sortable when in UTC (which Supabase timestamptz returns).
  // sort() ascending + pop() gives the maximum (most recent).
  const latestIso = m.bots
    .map(bot => botVisits[bot] ?? null)
    .filter((v): v is string => v !== null)
    .sort()
    .pop() ?? null
  const hrs = s === 'blocked' ? null : isoToHrsAgo(latestIso)
  ```

- [ ] **Step 4: Add the setup callout to Card 2**

  After the `CardHeader` of Card 2 and before the `<div style={{ display: 'grid'...` grid, insert:

  ```tsx
  {/* Setup callout — only shown after fetch completes and all visits are null */}
  {botVisitsLoaded && Object.values(botVisits).every(v => v === null) && (
    <div style={{ padding: '12px 16px', borderBottom: `1px solid ${M.soft}`, background: M.paper }}>
      <div style={{ fontSize: 11, color: M.mid, marginBottom: 6 }}>
        No bot visits recorded yet. Add tracking to your server:
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <code style={{ fontSize: 11, background: M.soft, border: `1px solid ${M.line}`, borderRadius: 5, padding: '4px 8px', color: M.dark, flex: 1 }}>
          {`npx visibly setup --domain-id ${domainId}`}
        </code>
        <button
          onClick={() => navigator.clipboard.writeText(`npx visibly setup --domain-id ${domainId}`)}
          style={{ fontSize: 11, padding: '4px 8px', border: `1px solid ${M.line}`, borderRadius: 5, background: M.white, color: M.mid, cursor: 'pointer', whiteSpace: 'nowrap' }}
        >
          Copy
        </button>
      </div>
    </div>
  )}
  ```

- [ ] **Step 5: Update Avg. Rank column in the Visibility table**

  Find the Avg. Rank cell added in Task 4 (the `{/* Avg. Rank */}` comment). The model name in the table maps to LLM names in citation data as: `ChatGPT → chatgpt`, `Claude → claude`, `Perplexity → perplexity`, `Gemini → gemini`.

  Add a helper at the top of the component:

  ```tsx
  const MODEL_TO_LLM: Record<string, string> = {
    ChatGPT: 'chatgpt',
    Claude: 'claude',
    Perplexity: 'perplexity',
    Gemini: 'gemini',
  }
  ```

  Update the Avg. Rank cell:

  ```tsx
  {/* Avg. Rank */}
  <td style={{ padding: '11px 16px', borderBottom: rowBorder }}>
    {(() => {
      if (blocked) return <span style={{ fontSize: 13, color: M.muted }}>—</span>
      const rank = avgRanks[MODEL_TO_LLM[m.name]] ?? null
      if (rank === null) return <span style={{ fontSize: 13, color: M.muted }}>—</span>
      const color = rank <= 1.5 ? '#16a34a' : rank <= 2.5 ? '#d97706' : M.dark
      return <span style={{ fontSize: 13, color }}>{rank.toFixed(1)}</span>
    })()}
  </td>
  ```

- [ ] **Step 6: Remove the now-unused `hrsAgo` and `pages` fields from MOCK**

  By this point, all references to `MOCK[m.name].hrsAgo` were replaced in Step 3 (Card 2 now uses `isoToHrsAgo`), and `mock.pages` was replaced in Task 4 / Chunk 2 (Cell now shows `'—'`). It is now safe to clean up the MOCK object.

  Find the `MOCK` object (around line 60). Update **both the type annotation and the object literal** — remove `hrsAgo` and `pages` from each:

  ```tsx
  const MOCK: Record<string, { mentions: number; coverage: number }> = {
    ChatGPT:    { mentions: 24, coverage: 68 },
    Claude:     { mentions: 18, coverage: 52 },
    Perplexity: { mentions:  3, coverage: 12 },
    Gemini:     { mentions: 31, coverage: 74 },
  }
  ```

- [ ] **Step 7: Type-check**

  ```bash
  npx tsc --noEmit
  ```

  Expected: No errors. If any `MOCK[m.name].hrsAgo` references remain elsewhere, remove them.

- [ ] **Step 8: Full visual verification**

  Start dev server. Open dashboard → LLM Coverage. Verify:
  - Crawler Access card: shows allowed/blocked/unknown pills (same as before)
  - Last Crawled card: shows "Never" for all models if no visits, OR real timestamps if bot visits exist in DB. Setup callout visible when all are null.
  - Visibility table: "Avg. Rank" column header, shows `—` if no citation data or `1.0`–`3.0` with correct colors if data exists

- [ ] **Step 9: Build check**

  ```bash
  npm run build
  ```

  Expected: Build completes with no TypeScript or compilation errors.

- [ ] **Step 10: Commit**

  ```bash
  git add src/components/dashboard/LLMCoverageSection.tsx
  git commit -m "feat: wire LLMCoverageSection to real bot visits and avg citation rank data"
  ```

---

## Summary

After all chunks are complete:

| Mechanism | Status | What changed |
|-----------|--------|-------------|
| M1: robots-parser | ✅ | `status/route.ts` now uses library for accurate parsing |
| M3: Avg. Rank | ✅ | `citation/score` returns `avg_rank`; table shows color-coded rank |
| M2: Bot visit API | ✅ | `bot_visits` table + ingest + query endpoints live |
| M2: Last Crawled UI | ✅ | Real timestamps shown; setup callout for new users |
| CLI (`@visibly/cli`) | ⏭ | Separate plan — not covered here |

**Pending follow-on (not in this plan):**
- Replace mock `mentions` and `coverage` with real citation data
- 90-day bot_visits retention pruning
- `@visibly/cli` npm package
