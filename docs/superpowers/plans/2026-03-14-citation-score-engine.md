# Citation Score Engine — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a fully functional, production-grade Citation Score engine that probes 4 LLMs weekly (via OpenRouter), stores results in Supabase, and replaces all static mock data in CitationScoreSection.tsx with real data — while wiring up real Supabase Auth throughout.

**Architecture:** Next.js 15 API routes handle user-facing operations (domains, prompts, score reads); 4 Vercel Edge Functions each probe one LLM in parallel; Upstash QStash triggers the weekly cron and fans out to edge functions; Supabase Postgres stores all data; all LLM calls route through a single OpenRouter API key.

**Tech Stack:** Next.js 15.1, React 19, TypeScript, Supabase (Auth + Postgres), @supabase/ssr, OpenRouter API, Upstash QStash (@upstash/qstash), Tailwind CSS, lucide-react

---

## File Map

### New files
| File | Responsibility |
|---|---|
| `src/lib/supabase/client.ts` | Browser-side Supabase client (singleton) |
| `src/lib/supabase/server.ts` | Server-side Supabase client (cookie-based) |
| `src/lib/openrouter.ts` | OpenRouter fetch wrapper (single function) |
| `src/lib/citation/score.ts` | Weighted score formula + DB write |
| `src/lib/citation/checks.ts` | Domain health checks (robots.txt, llms.txt, schema) |
| `src/middleware.ts` | Protect /dashboard; refresh Supabase session cookies |
| `src/app/api/domains/route.ts` | POST: save domain, fetch homepage, generate 15 prompts |
| `src/app/api/prompts/route.ts` | GET / POST / DELETE user prompts |
| `src/app/api/citation/run/route.ts` | POST: manual Force Refresh (enqueues QStash job) |
| `src/app/api/citation/score/route.ts` | GET: latest score, LLM breakdown, history, issues, prompt table |
| `src/app/api/edge/probe-chatgpt/route.ts` | Vercel Edge — probe GPT-4o-mini, parse, store citations |
| `src/app/api/edge/probe-perplexity/route.ts` | Vercel Edge — probe sonar-small-online |
| `src/app/api/edge/probe-claude/route.ts` | Vercel Edge — probe claude-haiku-3-5 |
| `src/app/api/edge/probe-gemini/route.ts` | Vercel Edge — probe gemini-2.0-flash |
| `src/app/api/webhooks/qstash/route.ts` | Receive QStash cron, fan out 4 edge probers per user |
| `src/components/dashboard/AddDomainModal.tsx` | Domain input → Analyze → Prompt review → Save |
| `.env.local` | All secret keys (never committed) |

### Modified files
| File | Change |
|---|---|
| `src/components/AuthModal.tsx` | Replace mock logic with Supabase signIn/signUp (email-based) |
| `src/app/login/page.tsx` | Replace mock logic with Supabase signIn, update field to email |
| `src/app/dashboard/page.tsx` | Add auth guard, load user domains, pass domain_id to CitationScoreSection |
| `src/components/dashboard/DashboardSidebar.tsx` | Load real domains from DB, wire "Add domain" to open AddDomainModal |
| `src/components/dashboard/CitationScoreSection.tsx` | Replace ALL static data with real API calls to /api/citation/score |

---

## Chunk 1: Foundation — Supabase, Auth, Middleware

### Task 1: Install dependencies

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Install packages**

```bash
cd d:/test.design.4/visibly-next
npm install @supabase/supabase-js @supabase/ssr @upstash/qstash
```

Expected: packages added to node_modules, no errors.

- [ ] **Step 2: Verify install**

```bash
cat package.json | grep -E "supabase|qstash"
```

Expected output contains `@supabase/supabase-js`, `@supabase/ssr`, `@upstash/qstash`.

---

### Task 2: Create Supabase project and run schema

**Files:**
- No code files — manual Supabase dashboard steps

- [ ] **Step 1: Create Supabase project**

Go to https://supabase.com → New project → note the Project URL and anon key.

- [ ] **Step 2: Run SQL schema in Supabase SQL Editor**

```sql
-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Domains tracked per user
create table public.domains (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  domain text not null,
  brand_name text,
  created_at timestamptz default now()
);
alter table public.domains enable row level security;
create policy "Users see own domains" on public.domains for all using (auth.uid() = user_id);

-- Prompts per domain
create table public.prompts (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  domain_id uuid not null references public.domains(id) on delete cascade,
  text text not null,
  is_active boolean default true,
  created_at timestamptz default now()
);
alter table public.prompts enable row level security;
create policy "Users see own prompts" on public.prompts for all using (auth.uid() = user_id);

-- Citation results per probe run
create table public.citations (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  domain_id uuid not null references public.domains(id) on delete cascade,
  prompt_id uuid not null references public.prompts(id) on delete cascade,
  llm_name text not null check (llm_name in ('chatgpt','perplexity','claude','gemini')),
  is_mentioned boolean not null default false,
  position text not null check (position in ('first','top3','mentioned','not_found')) default 'not_found',
  raw_response text,
  checked_at timestamptz default now()
);
alter table public.citations enable row level security;
create policy "Users see own citations" on public.citations for all using (auth.uid() = user_id);

-- Weekly score rollup
create table public.citation_scores (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  domain_id uuid not null references public.domains(id) on delete cascade,
  score numeric(5,2) not null,
  week_start date not null,
  breakdown jsonb not null default '{}',
  created_at timestamptz default now(),
  unique(domain_id, week_start)
);
alter table public.citation_scores enable row level security;
create policy "Users see own scores" on public.citation_scores for all using (auth.uid() = user_id);
```

Expected: 4 tables created with no errors in SQL Editor output.

- [ ] **Step 3: Get service role key**

In Supabase dashboard → Settings → API → copy `service_role` key (keep secret, server-only).

---

### Task 3: Create .env.local

**Files:**
- Create: `.env.local`

- [ ] **Step 1: Create the file**

Create `d:/test.design.4/visibly-next/.env.local` with:

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key_here
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here

# OpenRouter
OPENROUTER_API_KEY=sk-or-v1-your_key_here

# Upstash QStash
QSTASH_TOKEN=your_qstash_token_here
QSTASH_CURRENT_SIGNING_KEY=your_current_signing_key_here
QSTASH_NEXT_SIGNING_KEY=your_next_signing_key_here
```

- [ ] **Step 2: Verify .env.local is gitignored**

```bash
cat d:/test.design.4/visibly-next/.gitignore | grep env
```

Expected: `.env.local` is listed. If not, add it.

---

### Task 4: Supabase client utilities

**Files:**
- Create: `src/lib/supabase/client.ts`
- Create: `src/lib/supabase/server.ts`

- [ ] **Step 1: Create browser client**

Create `src/lib/supabase/client.ts`:

```typescript
import { createBrowserClient } from '@supabase/ssr'

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}
```

- [ ] **Step 2: Create server client**

Create `src/lib/supabase/server.ts`:

```typescript
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export async function createClient() {
  const cookieStore = await cookies()
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return cookieStore.getAll() },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {}
        },
      },
    }
  )
}
```

---

### Task 5: Next.js middleware — protect /dashboard

**Files:**
- Create: `src/middleware.ts`

- [ ] **Step 1: Create middleware**

Create `src/middleware.ts`:

```typescript
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return request.cookies.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  if (!user && request.nextUrl.pathname.startsWith('/dashboard')) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  return supabaseResponse
}

export const config = {
  matcher: ['/dashboard/:path*'],
}
```

- [ ] **Step 2: Restart dev server and verify**

```bash
# Stop server, restart
npm run dev
```

Visit `/dashboard` without being logged in → should redirect to `/login`.

---

### Task 6: Wire up AuthModal.tsx with real Supabase Auth

**Files:**
- Modify: `src/components/AuthModal.tsx`

Key changes:
- `username` field → `email` field in login view
- `handleLogin` calls `supabase.auth.signInWithPassword({ email, password })`
- Register form calls `supabase.auth.signUp({ email, password })`
- On success → `router.push('/dashboard')`

- [ ] **Step 1: Replace mock login logic**

Replace the entire `AuthModal.tsx` content with:

```typescript
'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

const GoogleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <path d="M17.64 9.205c0-.639-.057-1.252-.164-1.841H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4"/>
    <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" fill="#34A853"/>
    <path d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05"/>
    <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 6.29C4.672 4.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
  </svg>
)

const CloseIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
  </svg>
)

export default function AuthModal() {
  const router = useRouter()
  const supabase = createClient()
  const [open, setOpen]       = useState(false)
  const [view, setView]       = useState<'login' | 'register'>('login')
  const [email, setEmail]     = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]     = useState('')
  const [loading, setLoading] = useState(false)

  const isLogin = view === 'login'

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [open])

  function handleOpen() {
    setOpen(true)
    setView('login')
    setEmail('')
    setPassword('')
    setError('')
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setLoading(false)
    if (error) { setError(error.message); return }
    setOpen(false)
    router.push('/dashboard')
    router.refresh()
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    const { error } = await supabase.auth.signUp({ email, password })
    setLoading(false)
    if (error) { setError(error.message); return }
    setError('Check your email to confirm your account.')
  }

  return (
    <>
      <button
        onClick={handleOpen}
        className="inline-flex items-center justify-center px-4 py-2 rounded-full text-[15px] font-bold bg-[#0a0a0a] text-white border border-[#0a0a0a] hover:bg-[#333] transition-colors cursor-pointer"
      >
        Login
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/40 backdrop-blur-sm px-4 min-h-screen"
          onClick={() => setOpen(false)}
        >
          <div
            className="relative w-full max-w-md bg-white border border-[#e5e5e5] rounded-2xl p-8 flex flex-col gap-6 shadow-2xl my-auto"
            onClick={e => e.stopPropagation()}
          >
            <button
              onClick={() => setOpen(false)}
              className="absolute top-4 right-4 text-[#a3a3a3] hover:text-[#0a0a0a] transition-colors cursor-pointer"
            >
              <CloseIcon />
            </button>

            <div className="flex flex-col gap-1">
              <h2 className="font-bricolage text-2xl font-bold text-[#0a0a0a]">
                {isLogin ? 'Welcome back' : 'Create your account'}
              </h2>
              <p className="text-sm text-[#737373]">
                {isLogin ? 'Sign in to your Visibly account' : 'Start tracking your AI visibility today'}
              </p>
            </div>

            <button
              disabled
              className="w-full flex items-center justify-center gap-3 h-11 rounded-lg border border-[#e5e5e5] bg-white text-[#0a0a0a] text-sm font-semibold opacity-50 cursor-not-allowed"
            >
              <GoogleIcon />
              Continue with Google
            </button>

            <div className="flex items-center gap-3">
              <div className="flex-1 h-px bg-[#e5e5e5]" />
              <span className="text-xs text-[#a3a3a3]">or</span>
              <div className="flex-1 h-px bg-[#e5e5e5]" />
            </div>

            <form onSubmit={isLogin ? handleLogin : handleRegister} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-[#737373] uppercase tracking-wide">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={e => { setEmail(e.target.value); setError('') }}
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                  className="w-full h-11 px-4 rounded-lg bg-white border border-[#d4d4d4] text-[#0a0a0a] text-sm placeholder:text-[#a3a3a3] outline-none focus:border-[#0a0a0a] transition-colors"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-[#737373] uppercase tracking-wide">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={e => { setPassword(e.target.value); setError('') }}
                  placeholder="••••••••"
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  required
                  className="w-full h-11 px-4 rounded-lg bg-white border border-[#d4d4d4] text-[#0a0a0a] text-sm placeholder:text-[#a3a3a3] outline-none focus:border-[#0a0a0a] transition-colors"
                />
              </div>
              {error && <p className={`text-sm ${error.includes('Check your email') ? 'text-green-600' : 'text-red-500'}`}>{error}</p>}
              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-lg bg-[#0a0a0a] hover:bg-[#333] text-white font-bold text-sm transition-colors cursor-pointer mt-1 disabled:opacity-60"
              >
                {loading ? 'Loading...' : isLogin ? 'Sign In' : 'Sign Up'}
              </button>
            </form>

            <p className="text-center text-sm text-[#737373]">
              {isLogin ? (
                <>Not a user?{' '}
                  <button onClick={() => { setView('register'); setError('') }} className="text-[#0a0a0a] font-semibold hover:underline cursor-pointer">
                    Create an account.
                  </button>
                </>
              ) : (
                <>Already have an account?{' '}
                  <button onClick={() => setView('login')} className="text-[#0a0a0a] font-semibold hover:underline cursor-pointer">
                    Sign in.
                  </button>
                </>
              )}
            </p>
          </div>
        </div>
      )}
    </>
  )
}
```

- [ ] **Step 2: Test login with real Supabase account**

In Supabase dashboard → Authentication → Users → Create a test user manually (or use signup form). Then test login in browser.

Expected: on successful login → redirected to `/dashboard`.

---

### Task 7: Wire up login/page.tsx with real Supabase Auth

**Files:**
- Modify: `src/app/login/page.tsx`

- [ ] **Step 1: Replace mock login**

Replace entire `src/app/login/page.tsx` with:

```typescript
'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { createClient } from '@/lib/supabase/client'

export default function LoginPage() {
  const router = useRouter()
  const supabase = createClient()
  const [email, setEmail]     = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]     = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setLoading(false)
    if (error) { setError(error.message); return }
    router.push('/dashboard')
    router.refresh()
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-white">
      <div className="w-full max-w-sm bg-white border border-[#e5e5e5] rounded-2xl p-8 flex flex-col gap-6 shadow-sm">
        <div className="flex flex-col items-center gap-2">
          <Image src="/logo.png" alt="Visibly" width={40} height={40} className="rounded-lg" />
          <h1 className="font-bricolage text-2xl font-bold text-[#0a0a0a]">Sign in to Visibly</h1>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-sm text-[#737373]">Email</label>
            <input
              type="email"
              value={email}
              onChange={e => { setEmail(e.target.value); setError('') }}
              className="bg-white border border-[#d4d4d4] rounded-lg px-4 py-2.5 text-[#0a0a0a] outline-none focus:border-[#0a0a0a] transition-colors"
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-sm text-[#737373]">Password</label>
            <input
              type="password"
              value={password}
              onChange={e => { setPassword(e.target.value); setError('') }}
              className="bg-white border border-[#d4d4d4] rounded-lg px-4 py-2.5 text-[#0a0a0a] outline-none focus:border-[#0a0a0a] transition-colors"
              placeholder="••••••••"
              autoComplete="current-password"
              required
            />
          </div>
          {error && <p className="text-red-500 text-sm">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#0a0a0a] hover:bg-[#333] text-white font-semibold rounded-lg py-2.5 transition-colors disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Commit Chunk 1**

```bash
git add src/lib/ src/middleware.ts src/components/AuthModal.tsx src/app/login/page.tsx .env.local
git commit -m "feat: add Supabase auth, client/server utils, route protection"
```

---

## Chunk 2: Domain + Prompt Management

### Task 8: OpenRouter utility

**Files:**
- Create: `src/lib/openrouter.ts`

- [ ] **Step 1: Create the file**

```typescript
const OPENROUTER_BASE = 'https://openrouter.ai/api/v1'

interface Message {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export async function openrouterChat(model: string, messages: Message[]): Promise<string> {
  const res = await fetch(`${OPENROUTER_BASE}/chat/completions`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://visibly.ai',
      'X-Title': 'Visibly Citation Engine',
    },
    body: JSON.stringify({ model, messages, max_tokens: 1024 }),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`OpenRouter error ${res.status}: ${text}`)
  }

  const data = await res.json()
  return data.choices?.[0]?.message?.content ?? ''
}
```

---

### Task 9: POST /api/domains — save domain + generate prompts

**Files:**
- Create: `src/app/api/domains/route.ts`

This route:
1. Authenticates the user via Supabase
2. Fetches the domain's homepage HTML (server-side, avoids CORS)
3. Strips HTML to plain text (basic regex)
4. Calls GPT-4o-mini via OpenRouter to extract brand name + generate 15 prompts
5. Returns `{ domain_id, brand_name, prompts: string[] }` (does NOT save prompts yet — user reviews first)

- [ ] **Step 1: Create the route**

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { openrouterChat } from '@/lib/openrouter'

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 4000) // limit tokens
}

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { domain } = await req.json()
  if (!domain) return NextResponse.json({ error: 'domain required' }, { status: 400 })

  const cleanDomain = domain.replace(/^https?:\/\//, '').replace(/\/$/, '')

  // Fetch homepage
  let pageText = ''
  try {
    const res = await fetch(`https://${cleanDomain}`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; VisiblyBot/1.0)' },
      signal: AbortSignal.timeout(8000),
    })
    const html = await res.text()
    pageText = stripHtml(html)
  } catch {
    // fallback: use domain name only
    pageText = `Website: ${cleanDomain}`
  }

  // Generate brand name + prompts
  const content = await openrouterChat('openai/gpt-4o-mini', [
    {
      role: 'system',
      content: 'You are a search intent analyst. Given a website\'s homepage text, extract the brand name and generate exactly 15 buyer-intent prompts that someone would ask an AI assistant when looking for a product like this. Return valid JSON only, no markdown. Format: { "brand_name": "...", "prompts": ["...","...",...] }',
    },
    {
      role: 'user',
      content: `Homepage text from ${cleanDomain}:\n\n${pageText}`,
    },
  ])

  let parsed: { brand_name: string; prompts: string[] }
  try {
    parsed = JSON.parse(content)
  } catch {
    return NextResponse.json({ error: 'Failed to parse AI response' }, { status: 500 })
  }

  // Save domain to DB
  const { data: savedDomain, error: domainError } = await supabase
    .from('domains')
    .insert({ user_id: user.id, domain: cleanDomain, brand_name: parsed.brand_name })
    .select()
    .single()

  if (domainError) return NextResponse.json({ error: domainError.message }, { status: 500 })

  return NextResponse.json({
    domain_id: savedDomain.id,
    brand_name: parsed.brand_name,
    prompts: parsed.prompts.slice(0, 15),
  })
}
```

- [ ] **Step 2: Also add GET to list user's domains**

Append to the same file:

```typescript
export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data, error } = await supabase
    .from('domains')
    .select('id, domain, brand_name, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ domains: data })
}
```

---

### Task 10: GET/POST/DELETE /api/prompts

**Files:**
- Create: `src/app/api/prompts/route.ts`

- [ ] **Step 1: Create the route**

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// GET /api/prompts?domain_id=xxx
export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const domain_id = req.nextUrl.searchParams.get('domain_id')
  if (!domain_id) return NextResponse.json({ error: 'domain_id required' }, { status: 400 })

  const { data, error } = await supabase
    .from('prompts')
    .select('id, text, is_active, created_at')
    .eq('user_id', user.id)
    .eq('domain_id', domain_id)
    .eq('is_active', true)
    .order('created_at', { ascending: true })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ prompts: data })
}

// POST /api/prompts — save reviewed prompts (batch)
// Body: { domain_id: string, prompts: string[] }
export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { domain_id, prompts } = await req.json()
  if (!domain_id || !Array.isArray(prompts)) {
    return NextResponse.json({ error: 'domain_id and prompts array required' }, { status: 400 })
  }

  const rows = prompts
    .filter((p: string) => p.trim())
    .map((text: string) => ({ user_id: user.id, domain_id, text: text.trim(), is_active: true }))

  const { error } = await supabase.from('prompts').insert(rows)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}

// DELETE /api/prompts — deactivate a prompt
// Body: { prompt_id: string }
export async function DELETE(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { prompt_id } = await req.json()
  const { error } = await supabase
    .from('prompts')
    .update({ is_active: false })
    .eq('id', prompt_id)
    .eq('user_id', user.id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
```

---

### Task 11: AddDomainModal component

**Files:**
- Create: `src/components/dashboard/AddDomainModal.tsx`

This component has 3 internal views:
1. **Input view** — text field for domain + "Analyze Domain" button + loading state
2. **Review view** — list of 15 AI-generated prompts (editable, deletable, addable) + "Save & Start Tracking" button
3. **Done view** — success message, auto-closes after 2s

- [ ] **Step 1: Create the component**

```typescript
'use client'

import { useState } from 'react'

interface Props {
  open: boolean
  onClose: () => void
  onDomainAdded: (domainId: string, domain: string) => void
}

export default function AddDomainModal({ open, onClose, onDomainAdded }: Props) {
  const [view, setView] = useState<'input' | 'review' | 'done'>('input')
  const [domain, setDomain] = useState('')
  const [analyzing, setAnalyzing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [domainId, setDomainId] = useState('')
  const [brandName, setBrandName] = useState('')
  const [prompts, setPrompts] = useState<string[]>([])
  const [newPrompt, setNewPrompt] = useState('')

  if (!open) return null

  async function handleAnalyze() {
    if (!domain.trim()) return
    setAnalyzing(true)
    setError('')
    try {
      const res = await fetch('/api/domains', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: domain.trim() }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to analyze domain')
      setDomainId(data.domain_id)
      setBrandName(data.brand_name)
      setPrompts(data.prompts)
      setView('review')
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Something went wrong')
    } finally {
      setAnalyzing(false)
    }
  }

  async function handleSave() {
    setSaving(true)
    setError('')
    try {
      const res = await fetch('/api/prompts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain_id: domainId, prompts }),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Failed to save prompts')
      }
      setView('done')
      setTimeout(() => {
        onDomainAdded(domainId, domain)
        onClose()
        setView('input')
        setDomain('')
        setPrompts([])
      }, 1800)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Something went wrong')
    } finally {
      setSaving(false)
    }
  }

  function removePrompt(i: number) {
    setPrompts(p => p.filter((_, idx) => idx !== i))
  }

  function addPrompt() {
    if (!newPrompt.trim()) return
    setPrompts(p => [...p, newPrompt.trim()])
    setNewPrompt('')
  }

  return (
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/40 backdrop-blur-sm px-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg bg-white border border-[#e5e7eb] rounded-2xl flex flex-col overflow-hidden shadow-xl"
        style={{ maxHeight: '85vh' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#e5e7eb] shrink-0">
          <div>
            <h2 className="font-semibold text-[#111827]" style={{ fontSize: 15 }}>
              {view === 'input' ? 'Add Domain' : view === 'review' ? `Review prompts for ${brandName}` : 'Domain added!'}
            </h2>
            {view === 'review' && (
              <p className="text-xs text-[#6b7280] mt-0.5">{prompts.length} prompts · edit, delete, or add your own</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="text-[#9ca3af] hover:text-[#111827] transition-colors"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {view === 'input' && (
            <div className="flex flex-col gap-4">
              <p className="text-sm text-[#6b7280]">
                Enter any domain. We&apos;ll fetch the homepage and generate 15 prompts buyers would use to find your product in AI.
              </p>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-[#374151]">Domain</label>
                <input
                  type="text"
                  value={domain}
                  onChange={e => { setDomain(e.target.value); setError('') }}
                  placeholder="freshbooks.com"
                  className="w-full h-10 px-3 rounded-lg bg-white border border-[#d1d5db] text-[#111827] text-sm placeholder:text-[#9ca3af] outline-none focus:border-[#111827] transition-colors"
                  onKeyDown={e => e.key === 'Enter' && handleAnalyze()}
                />
              </div>
              {error && <p className="text-sm text-red-500">{error}</p>}
            </div>
          )}

          {view === 'review' && (
            <div className="flex flex-col gap-3">
              {prompts.map((p, i) => (
                <div key={i} className="flex items-center gap-2 group">
                  <input
                    type="text"
                    value={p}
                    onChange={e => setPrompts(prev => prev.map((x, idx) => idx === i ? e.target.value : x))}
                    className="flex-1 h-9 px-3 rounded-lg bg-[#f9fafb] border border-[#e5e7eb] text-sm text-[#111827] outline-none focus:border-[#111827] focus:bg-white transition-colors"
                  />
                  <button
                    onClick={() => removePrompt(i)}
                    className="shrink-0 text-[#d1d5db] hover:text-[#ef4444] transition-colors opacity-0 group-hover:opacity-100"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                  </button>
                </div>
              ))}
              <div className="flex items-center gap-2 mt-1">
                <input
                  type="text"
                  value={newPrompt}
                  onChange={e => setNewPrompt(e.target.value)}
                  placeholder="Add a custom prompt..."
                  className="flex-1 h-9 px-3 rounded-lg bg-white border border-dashed border-[#d1d5db] text-sm text-[#111827] placeholder:text-[#9ca3af] outline-none focus:border-[#111827] transition-colors"
                  onKeyDown={e => e.key === 'Enter' && addPrompt()}
                />
                <button
                  onClick={addPrompt}
                  className="shrink-0 h-9 px-3 rounded-lg bg-[#f3f4f6] text-xs font-medium text-[#374151] hover:bg-[#e5e7eb] transition-colors"
                >
                  Add
                </button>
              </div>
              {error && <p className="text-sm text-red-500">{error}</p>}
            </div>
          )}

          {view === 'done' && (
            <div className="flex flex-col items-center gap-3 py-6">
              <div className="w-10 h-10 rounded-full bg-[#f0fdf4] border border-[#86efac] flex items-center justify-center">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
              </div>
              <p className="text-sm font-medium text-[#111827]">Domain added successfully</p>
              <p className="text-xs text-[#6b7280]">Citation tracking starts now.</p>
            </div>
          )}
        </div>

        {/* Footer */}
        {view !== 'done' && (
          <div className="shrink-0 flex items-center justify-end gap-2 px-6 py-4 border-t border-[#e5e7eb]">
            {view === 'review' && (
              <button
                onClick={() => setView('input')}
                className="h-9 px-4 rounded-lg border border-[#e5e7eb] text-sm font-medium text-[#374151] hover:bg-[#f3f4f6] transition-colors"
              >
                Back
              </button>
            )}
            <button
              onClick={view === 'input' ? handleAnalyze : handleSave}
              disabled={analyzing || saving || (view === 'input' && !domain.trim())}
              className="h-9 px-4 rounded-lg bg-[#111827] text-sm font-medium text-white hover:bg-[#374151] transition-colors disabled:opacity-50"
            >
              {view === 'input'
                ? analyzing ? 'Analyzing...' : 'Analyze Domain'
                : saving ? 'Saving...' : 'Save & Start Tracking'
              }
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
```

---

### Task 12: Update DashboardSidebar + dashboard/page.tsx to support real domains

**Files:**
- Modify: `src/components/dashboard/DashboardSidebar.tsx`
- Modify: `src/app/dashboard/page.tsx`

The sidebar needs to:
- Accept `domains`, `activeDomain`, `onDomainChange`, `onAddDomain` as props (instead of hardcoded list)
- Wire "Add domain" button to call `onAddDomain()` prop

The dashboard page needs to:
- Load user's domains from `/api/domains` on mount
- Track active domain in state
- Render `AddDomainModal` and pass `onDomainAdded` callback
- Pass domain info to `CitationScoreSection`

- [ ] **Step 1: Update DashboardSidebar props interface**

In `DashboardSidebar.tsx`, change the Props interface and hardcoded `domains` array:

Replace:
```typescript
const domains = ['demo.com', 'acme.io']

interface Props {
  activeSection: Section
  onSectionChange: (s: Section) => void
}

export default function DashboardSidebar({ activeSection, onSectionChange }: Props) {
  const [currentDomain, setCurrentDomain] = useState('demo.com')
```

With:
```typescript
interface DomainOption { id: string; domain: string }

interface Props {
  activeSection: Section
  onSectionChange: (s: Section) => void
  domains: DomainOption[]
  activeDomainId: string | null
  onDomainChange: (id: string) => void
  onAddDomain: () => void
}

export default function DashboardSidebar({ activeSection, onSectionChange, domains, activeDomainId, onDomainChange, onAddDomain }: Props) {
  const currentDomain = domains.find(d => d.id === activeDomainId)?.domain ?? 'Select domain'
```

- [ ] **Step 2: Wire domain items and "Add domain" button**

Replace the domain items map and "Add domain" button in the dropdown:

Domain items map — replace:
```typescript
{domains.map((d) => (
  <button
    key={d}
    onClick={() => { setCurrentDomain(d); setDomainMenuOpen(false) }}
    ...
    style={{ ... background: currentDomain === d ? '#f3f4f6' : 'transparent', ... }}
  >
    ...
    <span className="flex-1">{d}</span>
    {currentDomain === d && <svg ...checkmark/>}
  </button>
))}
```

With:
```typescript
{domains.map((d) => (
  <button
    key={d.id}
    onClick={() => { onDomainChange(d.id); setDomainMenuOpen(false) }}
    className="flex items-center gap-2 w-full rounded-md border-none cursor-pointer text-left transition-colors hover:bg-[#e5e7eb]"
    style={{ padding: '6px 8px', background: activeDomainId === d.id ? '#f3f4f6' : 'transparent', fontSize: 12, fontWeight: 500, color: '#111827' }}
  >
    <div className="flex items-center justify-center shrink-0 rounded-[4px] bg-[#f3f4f6] border border-[#e5e7eb]" style={{ width: 18, height: 18 }}>
      <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>
    </div>
    <span className="flex-1">{d.domain}</span>
    {activeDomainId === d.id && <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#111827" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5"/></svg>}
  </button>
))}
```

"Add domain" button — replace `setDomainMenuOpen(false)` onClick with:
```typescript
onClick={() => { setDomainMenuOpen(false); onAddDomain() }}
```

- [ ] **Step 3: Update dashboard/page.tsx**

Replace the entire `src/app/dashboard/page.tsx`:

```typescript
'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import DashboardSidebar from '@/components/dashboard/DashboardSidebar'
import OverviewSection from '@/components/dashboard/OverviewSection'
import PromptVolumeSection from '@/components/dashboard/PromptVolumeSection'
import CitationScoreSection from '@/components/dashboard/CitationScoreSection'
import AddDomainModal from '@/components/dashboard/AddDomainModal'

type Section = 'overview' | 'prompts' | 'citation'
interface DomainOption { id: string; domain: string }

const sectionTitles: Record<Section, string> = {
  overview: 'Home',
  prompts: 'Prompt Volume',
  citation: 'Citation Score',
}

export default function DashboardPage() {
  const router = useRouter()
  const supabase = createClient()
  const [activeSection, setActiveSection] = useState<Section>('overview')
  const [domains, setDomains] = useState<DomainOption[]>([])
  const [activeDomainId, setActiveDomainId] = useState<string | null>(null)
  const [addDomainOpen, setAddDomainOpen] = useState(false)

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) router.push('/login')
    })
    fetchDomains()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function fetchDomains() {
    const res = await fetch('/api/domains')
    if (!res.ok) return
    const data = await res.json()
    setDomains(data.domains ?? [])
    if (data.domains?.length > 0 && !activeDomainId) {
      setActiveDomainId(data.domains[0].id)
    }
  }

  function handleDomainAdded(domainId: string) {
    fetchDomains()
    setActiveDomainId(domainId)
  }

  return (
    <div className="db-shell" style={{ display: 'flex', height: '100vh', width: '100vw', overflow: 'hidden', background: '#f9fafb' }}>
      <DashboardSidebar
        activeSection={activeSection}
        onSectionChange={setActiveSection}
        domains={domains}
        activeDomainId={activeDomainId}
        onDomainChange={setActiveDomainId}
        onAddDomain={() => setAddDomainOpen(true)}
      />

      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <header style={{ height: 48, flexShrink: 0, borderBottom: '1px solid #e5e7eb', background: '#ffffff', display: 'flex', alignItems: 'center', paddingLeft: 20, paddingRight: 16 }}>
          <span style={{ fontSize: 14, fontWeight: 500, color: '#111827' }}>{sectionTitles[activeSection]}</span>
        </header>

        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {activeSection === 'overview' && <OverviewSection />}
          {activeSection === 'prompts' && <PromptVolumeSection />}
          {activeSection === 'citation' && <CitationScoreSection domainId={activeDomainId} />}
        </div>
      </div>

      <AddDomainModal
        open={addDomainOpen}
        onClose={() => setAddDomainOpen(false)}
        onDomainAdded={handleDomainAdded}
      />
    </div>
  )
}
```

- [ ] **Step 4: Commit Chunk 2**

```bash
git add src/lib/openrouter.ts src/app/api/domains/ src/app/api/prompts/ src/components/dashboard/AddDomainModal.tsx src/components/dashboard/DashboardSidebar.tsx src/app/dashboard/page.tsx
git commit -m "feat: domain management, prompt generation, AddDomainModal"
```

---

## Chunk 3: LLM Probers (Edge Functions)

### Task 13: Parser utility (shared by all probers)

The parser is called after each LLM response. It sends the raw response + brand name to Claude Haiku and returns structured JSON.

**Note:** All 4 probers share the same parser logic. Extract it as a module-level function inside each prober (copy-paste is fine here — each file is an independent edge runtime).

Parser prompt (copy into each prober file as a constant):
```typescript
const PARSER_SYSTEM = `You are a brand mention extractor. Return JSON only, no markdown.
Schema: { "mentioned": boolean, "position": "first" | "top3" | "mentioned" | "not_found", "brands_cited": string[] }
Rules:
- "first": the brand is the very first tool/product mentioned
- "top3": the brand is in the first 3 tools mentioned but not first
- "mentioned": brand appears but not in top 3
- "not_found": brand is not mentioned at all
- De-duplicate: if brand appears multiple times, count once`
```

---

### Task 14: POST /api/edge/probe-chatgpt

**Files:**
- Create: `src/app/api/edge/probe-chatgpt/route.ts`

- [ ] **Step 1: Create the edge function**

```typescript
export const runtime = 'edge'

import { createClient as createSupabaseClient } from '@supabase/supabase-js'

const OPENROUTER_BASE = 'https://openrouter.ai/api/v1'

const PARSER_SYSTEM = `You are a brand mention extractor. Return JSON only, no markdown.
Schema: { "mentioned": boolean, "position": "first" | "top3" | "mentioned" | "not_found", "brands_cited": string[] }
Rules:
- "first": the brand is the very first tool/product mentioned
- "top3": the brand is in the first 3 tools mentioned but not first
- "mentioned": brand appears but not in top 3
- "not_found": brand is not mentioned at all
- De-duplicate: if brand appears multiple times, count once`

async function orChat(model: string, messages: { role: string; content: string }[]) {
  const res = await fetch(`${OPENROUTER_BASE}/chat/completions`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://visibly.ai',
      'X-Title': 'Visibly Citation Engine',
    },
    body: JSON.stringify({ model, messages, max_tokens: 512 }),
  })
  const data = await res.json()
  return data.choices?.[0]?.message?.content ?? ''
}

async function parseResponse(rawResponse: string, brandName: string) {
  const content = await orChat('anthropic/claude-haiku-3-5', [
    { role: 'system', content: PARSER_SYSTEM },
    { role: 'user', content: `Brand: "${brandName}"\n\nAI Response:\n${rawResponse}` },
  ])
  try {
    return JSON.parse(content)
  } catch {
    return { mentioned: false, position: 'not_found', brands_cited: [] }
  }
}

export async function POST(req: Request) {
  const { user_id, domain_id, brand_name, prompts } = await req.json()

  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const citationRows = []

  for (const prompt of prompts as { id: string; text: string }[]) {
    try {
      const rawResponse = await orChat('openai/gpt-4o-mini', [
        { role: 'user', content: prompt.text },
      ])

      const parsed = await parseResponse(rawResponse, brand_name)

      citationRows.push({
        user_id,
        domain_id,
        prompt_id: prompt.id,
        llm_name: 'chatgpt',
        is_mentioned: parsed.mentioned,
        position: parsed.position,
        raw_response: rawResponse,
        checked_at: new Date().toISOString(),
      })
    } catch {
      citationRows.push({
        user_id,
        domain_id,
        prompt_id: prompt.id,
        llm_name: 'chatgpt',
        is_mentioned: false,
        position: 'not_found',
        raw_response: null,
        checked_at: new Date().toISOString(),
      })
    }
  }

  await supabase.from('citations').insert(citationRows)

  return Response.json({ ok: true, count: citationRows.length })
}
```

---

### Task 15: POST /api/edge/probe-perplexity

**Files:**
- Create: `src/app/api/edge/probe-perplexity/route.ts`

- [ ] **Step 1: Create the edge function**

Copy the probe-chatgpt file and change two things:
1. The `llm_name` value: `'chatgpt'` → `'perplexity'`
2. The model in the probe call: `'openai/gpt-4o-mini'` → `'perplexity/sonar-small-online'`

Full file (only differing lines shown — copy full structure from Task 14):

```typescript
export const runtime = 'edge'
// ... (same imports and helpers as probe-chatgpt)

// In the loop, change:
const rawResponse = await orChat('perplexity/sonar-small-online', [
  { role: 'user', content: prompt.text },
])

// change llm_name:
llm_name: 'perplexity',
```

---

### Task 16: POST /api/edge/probe-claude

**Files:**
- Create: `src/app/api/edge/probe-claude/route.ts`

- [ ] **Step 1: Create the edge function**

Same structure, change:
- Model: `'anthropic/claude-haiku-3-5'`
- llm_name: `'claude'`

---

### Task 17: POST /api/edge/probe-gemini

**Files:**
- Create: `src/app/api/edge/probe-gemini/route.ts`

- [ ] **Step 1: Create the edge function**

Same structure, change:
- Model: `'google/gemini-2.0-flash'`
- llm_name: `'gemini'`

- [ ] **Step 2: Commit Chunk 3**

```bash
git add src/lib/openrouter.ts src/app/api/edge/
git commit -m "feat: add 4 LLM edge function probers (chatgpt, perplexity, claude, gemini)"
```

---

## Chunk 4: Orchestration + Scoring

### Task 18: Score calculator utility

**Files:**
- Create: `src/lib/citation/score.ts`

- [ ] **Step 1: Create the file**

```typescript
import { createClient as createSupabaseClient } from '@supabase/supabase-js'

const WEIGHTS: Record<string, number> = {
  first: 1.0,
  top3: 0.7,
  mentioned: 0.4,
  not_found: 0.0,
}

interface CitationRow {
  prompt_id: string
  llm_name: string
  position: string
}

export async function calculateAndStoreScore(
  userId: string,
  domainId: string,
  weekStart: string
): Promise<number> {
  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  // Get all citations for this run (same week_start)
  const checkedAfter = weekStart
  const { data: citations } = await supabase
    .from('citations')
    .select('prompt_id, llm_name, position')
    .eq('domain_id', domainId)
    .gte('checked_at', checkedAfter)

  if (!citations || citations.length === 0) return 0

  // De-duplicate per prompt: take best position across all LLMs
  const byPrompt = new Map<string, Set<string>>()
  citations.forEach((c: CitationRow) => {
    if (!byPrompt.has(c.prompt_id)) byPrompt.set(c.prompt_id, new Set())
    byPrompt.get(c.prompt_id)!.add(c.position)
  })

  let total = 0
  byPrompt.forEach((positions) => {
    const best = ['first', 'top3', 'mentioned', 'not_found'].find(p => positions.has(p)) ?? 'not_found'
    total += WEIGHTS[best]
  })

  const score = Math.round((total / byPrompt.size) * 100 * 100) / 100

  // Build per-LLM breakdown
  const llms = ['chatgpt', 'perplexity', 'claude', 'gemini']
  const breakdown: Record<string, number> = {}
  llms.forEach(llm => {
    breakdown[llm] = citations.filter((c: CitationRow) => c.llm_name === llm && c.position !== 'not_found').length
  })

  await supabase
    .from('citation_scores')
    .upsert({
      user_id: userId,
      domain_id: domainId,
      score,
      week_start: weekStart,
      breakdown,
    }, { onConflict: 'domain_id,week_start' })

  return score
}
```

---

### Task 19: POST /api/webhooks/qstash — weekly cron orchestrator

**Files:**
- Create: `src/app/api/webhooks/qstash/route.ts`

This route:
1. Verifies the QStash signature
2. For each active user domain, fetches their active prompts
3. Fans out 4 parallel edge function calls (one per LLM)
4. After all 4 resolve, calls the score calculator

- [ ] **Step 1: Create the route**

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { Receiver } from '@upstash/qstash'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { calculateAndStoreScore } from '@/lib/citation/score'

const receiver = new Receiver({
  currentSigningKey: process.env.QSTASH_CURRENT_SIGNING_KEY!,
  nextSigningKey: process.env.QSTASH_NEXT_SIGNING_KEY!,
})

const PROBE_URLS = [
  '/api/edge/probe-chatgpt',
  '/api/edge/probe-perplexity',
  '/api/edge/probe-claude',
  '/api/edge/probe-gemini',
]

export async function POST(req: NextRequest) {
  // Verify QStash signature
  const signature = req.headers.get('upstash-signature') ?? ''
  const body = await req.text()

  try {
    await receiver.verify({ signature, body })
  } catch {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
  }

  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  // Parse body — QStash sends { domain_id, user_id } or we run all domains
  let payload: { domain_id?: string; user_id?: string } = {}
  try { payload = JSON.parse(body) } catch {}

  // Get domains to probe
  let domainsQuery = supabase.from('domains').select('id, user_id, brand_name')
  if (payload.domain_id) domainsQuery = domainsQuery.eq('id', payload.domain_id)
  const { data: domains } = await domainsQuery

  if (!domains || domains.length === 0) {
    return NextResponse.json({ ok: true, message: 'No domains to probe' })
  }

  const weekStart = new Date().toISOString().split('T')[0]
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'

  for (const domain of domains) {
    // Get active prompts for this domain
    const { data: prompts } = await supabase
      .from('prompts')
      .select('id, text')
      .eq('domain_id', domain.id)
      .eq('is_active', true)

    if (!prompts || prompts.length === 0) continue

    const probePayload = {
      user_id: domain.user_id,
      domain_id: domain.id,
      brand_name: domain.brand_name ?? domain.id,
      prompts,
    }

    // Fan out 4 parallel probers
    await Promise.all(
      PROBE_URLS.map(url =>
        fetch(`${baseUrl}${url}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(probePayload),
        })
      )
    )

    // Calculate and store score after probers complete
    await calculateAndStoreScore(domain.user_id, domain.id, weekStart)
  }

  return NextResponse.json({ ok: true })
}
```

---

### Task 20: POST /api/citation/run — manual Force Refresh

**Files:**
- Create: `src/app/api/citation/run/route.ts`

- [ ] **Step 1: Create the route**

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { domain_id } = await req.json()
  if (!domain_id) return NextResponse.json({ error: 'domain_id required' }, { status: 400 })

  // Trigger the webhook handler directly (bypasses QStash verification)
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'

  // Call the qstash handler via internal fetch — skip signature verification for manual runs
  // by using a dedicated internal endpoint
  const res = await fetch(`${baseUrl}/api/citation/run-internal`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-internal-key': process.env.INTERNAL_API_KEY ?? 'dev' },
    body: JSON.stringify({ domain_id, user_id: user.id }),
  })

  if (!res.ok) return NextResponse.json({ error: 'Probe failed' }, { status: 500 })
  return NextResponse.json({ ok: true })
}
```

- [ ] **Step 2: Create /api/citation/run-internal**

Create `src/app/api/citation/run-internal/route.ts`:

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { calculateAndStoreScore } from '@/lib/citation/score'

const PROBE_URLS = [
  '/api/edge/probe-chatgpt',
  '/api/edge/probe-perplexity',
  '/api/edge/probe-claude',
  '/api/edge/probe-gemini',
]

export async function POST(req: NextRequest) {
  const internalKey = req.headers.get('x-internal-key')
  if (internalKey !== (process.env.INTERNAL_API_KEY ?? 'dev')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { domain_id, user_id } = await req.json()

  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const { data: domain } = await supabase
    .from('domains')
    .select('id, user_id, brand_name')
    .eq('id', domain_id)
    .single()

  if (!domain) return NextResponse.json({ error: 'Domain not found' }, { status: 404 })

  const { data: prompts } = await supabase
    .from('prompts')
    .select('id, text')
    .eq('domain_id', domain_id)
    .eq('is_active', true)

  if (!prompts || prompts.length === 0) {
    return NextResponse.json({ error: 'No prompts found' }, { status: 400 })
  }

  const weekStart = new Date().toISOString().split('T')[0]
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'

  const probePayload = {
    user_id,
    domain_id,
    brand_name: domain.brand_name ?? domain_id,
    prompts,
  }

  await Promise.all(
    PROBE_URLS.map(url =>
      fetch(`${baseUrl}${url}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(probePayload),
      })
    )
  )

  await calculateAndStoreScore(user_id, domain_id, weekStart)

  return NextResponse.json({ ok: true })
}
```

Add `INTERNAL_API_KEY=some_random_secret` to `.env.local`.

---

### Task 21: Domain health checks utility

**Files:**
- Create: `src/lib/citation/checks.ts`

- [ ] **Step 1: Create the file**

```typescript
interface HealthIssue {
  dot: string
  text: string
  pts: string
}

export async function runDomainHealthChecks(domain: string): Promise<HealthIssue[]> {
  const issues: HealthIssue[] = []
  const cleanDomain = domain.replace(/^https?:\/\//, '').replace(/\/$/, '')

  // Check robots.txt
  try {
    const res = await fetch(`https://${cleanDomain}/robots.txt`, { signal: AbortSignal.timeout(5000) })
    const txt = await res.text()
    const bots = ['PerplexityBot', 'GPTBot', 'ClaudeBot', 'GoogleExtendedBot']
    const blockedBots = bots.filter(bot => {
      const lines = txt.split('\n')
      let currentAgent = ''
      for (const line of lines) {
        if (line.toLowerCase().startsWith('user-agent:')) {
          currentAgent = line.split(':')[1].trim()
        }
        if ((currentAgent === '*' || currentAgent === bot) && line.toLowerCase().startsWith('disallow: /')) {
          if (line.trim() === 'Disallow: /') return true
        }
      }
      return false
    })
    blockedBots.forEach(bot => {
      issues.push({ dot: '#ef4444', text: `${bot} blocked in robots.txt`, pts: '-12 pts potential' })
    })
  } catch {}

  // Check llms.txt
  try {
    const res = await fetch(`https://${cleanDomain}/llms.txt`, { signal: AbortSignal.timeout(4000) })
    if (!res.ok) {
      issues.push({ dot: '#ef4444', text: 'No llms.txt detected', pts: '-9 pts potential' })
    }
  } catch {
    issues.push({ dot: '#ef4444', text: 'No llms.txt detected', pts: '-9 pts potential' })
  }

  // Check FAQ schema
  try {
    const res = await fetch(`https://${cleanDomain}`, { signal: AbortSignal.timeout(6000) })
    const html = await res.text()
    if (!html.includes('"@type":"FAQPage"') && !html.includes('"@type": "FAQPage"')) {
      issues.push({ dot: '#f59e0b', text: 'No FAQ schema on homepage', pts: '-6 pts potential' })
    }
  } catch {}

  return issues
}
```

---

### Task 22: GET /api/citation/score

**Files:**
- Create: `src/app/api/citation/score/route.ts`

This is the main data endpoint for CitationScoreSection. Returns:
- `score`: latest score (0–100)
- `delta`: change from previous week
- `breakdown`: per-LLM citation counts
- `history`: array of `{ week_start, score }` for the chart
- `issues`: domain health check results
- `prompts`: prompt-level breakdown with per-LLM citation status + raw responses
- `last_checked`: ISO timestamp of last citation run
- `next_refresh`: ISO date string (7 days from last_checked)

- [ ] **Step 1: Create the route**

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { runDomainHealthChecks } from '@/lib/citation/checks'

export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const domain_id = req.nextUrl.searchParams.get('domain_id')
  if (!domain_id) return NextResponse.json({ error: 'domain_id required' }, { status: 400 })

  // Get domain info
  const { data: domain } = await supabase
    .from('domains')
    .select('domain, brand_name')
    .eq('id', domain_id)
    .eq('user_id', user.id)
    .single()

  if (!domain) return NextResponse.json({ error: 'Domain not found' }, { status: 404 })

  // Get score history (last 90 days)
  const ninetyDaysAgo = new Date()
  ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90)

  const { data: scoreHistory } = await supabase
    .from('citation_scores')
    .select('score, week_start, breakdown')
    .eq('domain_id', domain_id)
    .gte('week_start', ninetyDaysAgo.toISOString().split('T')[0])
    .order('week_start', { ascending: true })

  const history = scoreHistory ?? []
  const latest = history[history.length - 1]
  const previous = history[history.length - 2]
  const score = latest?.score ?? 0
  const delta = latest && previous ? Math.round((latest.score - previous.score) * 10) / 10 : 0
  const breakdown = latest?.breakdown ?? { chatgpt: 0, perplexity: 0, claude: 0, gemini: 0 }

  // Get prompt count for total denominator
  const { data: promptRows } = await supabase
    .from('prompts')
    .select('id')
    .eq('domain_id', domain_id)
    .eq('is_active', true)

  const totalPrompts = promptRows?.length ?? 0

  // Get last citation run timestamp
  const { data: lastCitation } = await supabase
    .from('citations')
    .select('checked_at')
    .eq('domain_id', domain_id)
    .order('checked_at', { ascending: false })
    .limit(1)
    .single()

  const lastChecked = lastCitation?.checked_at ?? null
  const nextRefresh = lastChecked
    ? new Date(new Date(lastChecked).getTime() + 7 * 24 * 60 * 60 * 1000).toISOString()
    : null

  // Get prompt-level breakdown (latest run per prompt)
  const { data: prompts } = await supabase
    .from('prompts')
    .select('id, text')
    .eq('domain_id', domain_id)
    .eq('is_active', true)

  const promptBreakdown = await Promise.all(
    (prompts ?? []).map(async (p) => {
      const { data: citations } = await supabase
        .from('citations')
        .select('llm_name, position, raw_response, checked_at')
        .eq('prompt_id', p.id)
        .order('checked_at', { ascending: false })
        .limit(8) // max 4 LLMs x 2 runs buffer

      const llmMap: Record<string, { position: string; raw_response: string | null }> = {}
      ;['chatgpt', 'perplexity', 'claude', 'gemini'].forEach(llm => {
        const row = citations?.find(c => c.llm_name === llm)
        llmMap[llm] = { position: row?.position ?? 'not_found', raw_response: row?.raw_response ?? null }
      })

      return { id: p.id, text: p.text, llms: llmMap }
    })
  )

  // Run domain health checks (cached per domain — just run fresh for now)
  const issues = await runDomainHealthChecks(domain.domain)

  return NextResponse.json({
    score,
    delta,
    breakdown,
    total_prompts: totalPrompts,
    history,
    issues,
    prompts: promptBreakdown,
    last_checked: lastChecked,
    next_refresh: nextRefresh,
  })
}
```

- [ ] **Step 2: Set up QStash weekly cron**

In Upstash console → QStash → Schedules → Create:
- URL: `https://your-vercel-domain.vercel.app/api/webhooks/qstash`
- Schedule: `0 9 * * 1` (Monday 9AM UTC)
- Body: `{}` (probes all domains)

- [ ] **Step 3: Commit Chunk 4**

```bash
git add src/lib/citation/ src/app/api/citation/ src/app/api/webhooks/
git commit -m "feat: QStash orchestrator, score calculator, health checks, citation score API"
```

---

## Chunk 5: CitationScoreSection — Replace Static Data with Real API

### Task 23: Update CitationScoreSection.tsx

**Files:**
- Modify: `src/components/dashboard/CitationScoreSection.tsx`

The component now accepts `domainId: string | null` as a prop. On mount + when domainId changes, it fetches from `/api/citation/score?domain_id=xxx`.

Key changes:
1. Add `domainId` prop
2. Add `loading` state + skeleton render
3. Add `empty` state (no domain selected or no data yet)
4. Replace `llms` hardcoded array with data from `breakdown` + `total_prompts`
5. Replace `issues` with API `issues` array
6. Replace `cprRows` with API `prompts` array (4 LLMs: chatgpt, perplexity, claude, gemini)
7. Replace hardcoded score (47) with API `score`
8. Replace delta badge (-3) with API `delta`
9. Replace hardcoded chart SVG paths with dynamically generated paths from `history` array
10. Replace "Next Refresh" static dates with API `last_checked` / `next_refresh`
11. Wire "Force Refresh" button to `POST /api/citation/run`

- [ ] **Step 1: Rewrite CitationScoreSection.tsx**

```typescript
'use client'

import { useState, useEffect, useRef, useCallback } from 'react'

type Period = 30 | 60 | 90

interface LlmResult { position: string; raw_response: string | null }
interface PromptRow {
  id: string
  text: string
  llms: Record<string, LlmResult>
}
interface ScoreData {
  score: number
  delta: number
  breakdown: Record<string, number>
  total_prompts: number
  history: { week_start: string; score: number }[]
  issues: { dot: string; text: string; pts: string }[]
  prompts: PromptRow[]
  last_checked: string | null
  next_refresh: string | null
}

const LLM_NAMES = ['chatgpt', 'perplexity', 'claude', 'gemini'] as const
const LLM_LABELS: Record<string, string> = {
  chatgpt: 'ChatGPT', perplexity: 'Perplexity', claude: 'Claude', gemini: 'Gemini',
}

const XSvg = ({ color = '#ef4444' }: { color?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
)
const OkSvg = ({ color = '#16a34a' }: { color?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
)
const ChevronSvg = ({ open }: { open: boolean }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-[#9ca3af] transition-transform" style={{ transform: open ? 'rotate(180deg)' : '' }}><path d="m6 9 6 6 6-6"/></svg>
)
const ArrowSvg = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
)

function formatDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
}

// Convert history data to SVG path for a given period
function historyToSvgPath(
  history: { week_start: string; score: number }[],
  period: number,
  width = 600,
  height = 130,
  minScore = 0,
  maxScore = 100
): string {
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - period)
  const filtered = history.filter(h => new Date(h.week_start) >= cutoff)
  if (filtered.length < 2) return ''

  const points = filtered.map((h, i) => {
    const x = (i / (filtered.length - 1)) * width
    const y = height - ((h.score - minScore) / (maxScore - minScore)) * height
    return { x, y }
  })

  if (points.length === 0) return ''
  let d = `M ${points[0].x},${points[0].y}`
  for (let i = 1; i < points.length; i++) {
    const cp1x = (points[i - 1].x + points[i].x) / 2
    d += ` C ${cp1x},${points[i - 1].y} ${cp1x},${points[i].y} ${points[i].x},${points[i].y}`
  }
  return d
}

export default function CitationScoreSection({ domainId }: { domainId: string | null }) {
  const [period, setPeriod] = useState<Period>(30)
  const [barWidth, setBarWidth] = useState(0)
  const [openCpr, setOpenCpr] = useState<Record<string, boolean>>({})
  const [data, setData] = useState<ScoreData | null>(null)
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const prevDomainId = useRef<string | null>(null)

  const toggleCpr = (id: string) => setOpenCpr(p => ({ ...p, [id]: !p[id] }))

  const fetchScore = useCallback(async () => {
    if (!domainId) return
    setLoading(true)
    setBarWidth(0)
    try {
      const res = await fetch(`/api/citation/score?domain_id=${domainId}`)
      if (!res.ok) throw new Error('Failed to load')
      const json = await res.json()
      setData(json)
      setTimeout(() => setBarWidth(json.score), 80)
    } catch {
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [domainId])

  useEffect(() => {
    if (domainId !== prevDomainId.current) {
      prevDomainId.current = domainId
      fetchScore()
    }
  }, [domainId, fetchScore])

  async function handleForceRefresh() {
    if (!domainId || refreshing) return
    setRefreshing(true)
    try {
      await fetch('/api/citation/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain_id: domainId }),
      })
      await fetchScore()
    } finally {
      setRefreshing(false)
    }
  }

  if (!domainId) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#f9fafb]">
        <div className="text-center">
          <p className="text-sm text-[#6b7280]">No domain selected. Add a domain to start tracking.</p>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#f9fafb]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-[#111827] border-t-transparent animate-spin" />
          <p className="text-sm text-[#6b7280]">Loading citation data...</p>
        </div>
      </div>
    )
  }

  const score = data?.score ?? 0
  const delta = data?.delta ?? 0
  const breakdown = data?.breakdown ?? {}
  const totalPrompts = data?.total_prompts ?? 0
  const history = data?.history ?? []
  const issues = data?.issues ?? []
  const cprRows = data?.prompts ?? []

  // Chart paths
  const path30 = historyToSvgPath(history, 30)
  const path60 = historyToSvgPath(history, 60)
  const path90 = historyToSvgPath(history, 90)
  const activePath = period === 30 ? path30 : period === 60 ? path60 : path90

  const xStartLabel: Record<Period, string> = {
    30: history.length > 0 ? new Date(history[Math.max(0, history.length - 5)].week_start).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Feb 14',
    60: history.length > 0 ? new Date(history[Math.max(0, history.length - 9)].week_start).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Jan 14',
    90: history.length > 0 ? new Date(history[0].week_start).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Dec 14',
  }

  return (
    <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden no-scrollbar bg-[#f9fafb]" style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '8px 8px 72px' }}>

      {/* Top Score */}
      <div className="rounded-xl bg-white border border-[#e5e7eb] flex flex-col items-center justify-center py-10 gap-5">
        <div className="flex flex-col items-center gap-2">
          <div className="flex items-baseline gap-2">
            <span className="font-semibold leading-none tracking-tighter text-[#111827]" style={{ fontSize: 80, fontVariantNumeric: 'tabular-nums' }}>{Math.round(score)}</span>
            <span className="font-light text-[#6b7280]" style={{ fontSize: 28 }}>/ 100</span>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-md bg-[#f3f4f6] px-2.5 py-1 text-xs font-medium text-[#111827]">
            {delta >= 0
              ? <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m6 15 6-6 6 6"/></svg>
              : <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg>
            }
            {delta >= 0 ? `+${delta}` : delta} from last week
          </div>
        </div>
        <div className="w-full flex flex-col gap-1.5" style={{ maxWidth: 320 }}>
          <div className="h-1.5 w-full rounded-full overflow-hidden bg-[#e5e7eb]">
            <div className="h-full rounded-full bg-[#111827]" style={{ width: `${barWidth}%`, transition: 'width 0.9s cubic-bezier(0.4,0,0.2,1)' }} />
          </div>
          <div className="flex justify-between">
            <span className="text-xs text-[#6b7280]">0</span>
            <span className="text-xs text-[#6b7280]">{Math.round(score)} / 100</span>
            <span className="text-xs text-[#6b7280]">100</span>
          </div>
        </div>
      </div>

      {/* LLM Breakdown — 4 models */}
      <div className="grid gap-2.5" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>
        {LLM_NAMES.map(llm => {
          const cited = breakdown[llm] ?? 0
          const ok = cited >= Math.ceil(totalPrompts / 2)
          return (
            <div key={llm} className="rounded-xl bg-white border border-[#e5e7eb] flex flex-col items-center gap-2.5 px-3 py-4">
              <span className="text-xs font-medium text-[#111827]">{LLM_LABELS[llm]}</span>
              {ok ? <OkSvg color="#22c55e" /> : <XSvg color="#ef4444" />}
              <div className="flex flex-col items-center gap-0.5">
                <span className="text-sm font-semibold text-[#111827] tabular-nums">{cited} / {totalPrompts}</span>
                <span className="text-xs text-[#6b7280]">prompts cited</span>
              </div>
            </div>
          )
        })}
      </div>

      {/* Score History */}
      <div className="rounded-xl bg-white border border-[#e5e7eb] flex flex-col">
        <header className="shrink-0 flex items-center gap-1 pl-3 pr-1.5 min-h-[40px] border-b border-transparent">
          <span className="mr-1">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-[#6b7280]"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg>
          </span>
          <h1 className="font-medium text-sm text-[#111827] truncate">
            Score History<span className="text-[#6b7280] font-medium"><span className="mx-1">·</span>Citation score over time</span>
          </h1>
          <div className="flex-1" />
          <div className="flex items-center gap-1 pr-1">
            {([30, 60, 90] as Period[]).map(p => (
              <button key={p} onClick={() => setPeriod(p)} className="px-2.5 py-1 rounded-md text-xs font-medium transition-colors" style={period === p ? { background: '#111827', color: '#ffffff' } : { color: '#6b7280' }}>{p}d</button>
            ))}
          </div>
        </header>
        <div className="shrink-0 h-px w-full bg-[#e5e7eb]" />
        <div style={{ padding: '16px 16px 12px' }}>
          {activePath ? (
            <div style={{ display: 'flex', gap: 0, alignItems: 'stretch' }}>
              <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '4px 8px 0 0', minWidth: 26, textAlign: 'right' }}>
                {['55', '50', '45', '40'].map(l => <span key={l} style={{ fontSize: 9, color: '#6b7280', lineHeight: 1 }}>{l}</span>)}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <svg viewBox="0 0 600 130" width="100%" height="130" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="chart-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#111827" stopOpacity="0.06"/>
                      <stop offset="100%" stopColor="#111827" stopOpacity="0"/>
                    </linearGradient>
                  </defs>
                  <line x1="0" y1="5" x2="600" y2="5" stroke="#e5e7eb" strokeWidth="1"/>
                  <line x1="0" y1="47" x2="600" y2="47" stroke="#e5e7eb" strokeWidth="1"/>
                  <line x1="0" y1="89" x2="600" y2="89" stroke="#e5e7eb" strokeWidth="1"/>
                  <line x1="0" y1="125" x2="600" y2="125" stroke="#e5e7eb" strokeWidth="1"/>
                  <path d={activePath} stroke="#111827" strokeWidth="1.5" strokeLinecap="round" fill="none"/>
                  <path d={`${activePath} L 600,128 L 0,128 Z`} fill="url(#chart-fill)"/>
                </svg>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center h-[130px]">
              <p className="text-xs text-[#9ca3af]">No history yet — run your first citation check to see the chart.</p>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', paddingLeft: 34, marginTop: 4 }}>
            <span style={{ fontSize: 9, color: '#6b7280' }}>{xStartLabel[period]}</span>
            <span style={{ fontSize: 9, color: '#6b7280' }}>Now</span>
          </div>
        </div>
      </div>

      {/* What's Pulling Your Score Down */}
      <div className="rounded-xl bg-white border border-[#e5e7eb] flex flex-col overflow-hidden">
        <header className="shrink-0 flex items-center gap-1 pl-3 pr-1.5 min-h-[40px] border-b border-transparent">
          <span className="mr-1">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-[#6b7280]"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          </span>
          <h1 className="font-medium text-sm text-[#111827] truncate">
            What&#39;s Pulling Your Score Down<span className="text-[#6b7280] font-medium"><span className="mx-1">·</span>Ranked by impact</span>
          </h1>
          <div className="flex-1" />
        </header>
        <div className="shrink-0 h-px w-full bg-[#e5e7eb]" />
        {issues.length === 0 ? (
          <div className="px-4 py-6 text-center text-sm text-[#6b7280]">No issues detected — your domain health looks good.</div>
        ) : (
          <div className="flex flex-col divide-y divide-[#e5e7eb]">
            {issues.map(issue => (
              <div key={issue.text} className="flex items-center gap-3 px-4 py-3">
                <span className="shrink-0 w-2 h-2 rounded-full" style={{ background: issue.dot }} />
                <span className="flex-1 text-sm text-[#111827]">{issue.text}</span>
                <span className="text-xs text-[#6b7280] tabular-nums shrink-0 w-28 text-right">{issue.pts}</span>
                <button className="shrink-0 ml-2 px-2.5 py-1 rounded-md border border-[#e5e7eb] text-xs font-medium text-[#111827] hover:bg-[#f3f4f6] transition-colors">Fix</button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Prompt Level Breakdown — 4 LLM columns */}
      <div className="rounded-xl bg-white border border-[#e5e7eb] flex flex-col">
        <header className="shrink-0 flex items-center gap-1 pl-3 pr-1.5 min-h-[40px] border-b border-transparent">
          <span className="mr-1">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-[#6b7280]"><path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"/></svg>
          </span>
          <h1 className="font-medium text-sm text-[#111827] truncate">
            Prompt Level Breakdown<span className="text-[#6b7280] font-medium"><span className="mx-1">·</span>Every prompt fired, what the AI said, who got cited</span>
          </h1>
          <div className="flex-1" />
        </header>
        <div className="shrink-0 h-px w-full bg-[#e5e7eb]" />

        <div className="grid items-center px-4 py-2 border-b border-[#e5e7eb]" style={{ gridTemplateColumns: '1fr 80px 80px 80px 80px 32px' }}>
          <span className="text-xs font-medium text-[#6b7280]">Prompt</span>
          {LLM_NAMES.map(llm => (
            <span key={llm} className="text-xs font-medium text-[#6b7280] text-center">{LLM_LABELS[llm]}</span>
          ))}
          <span />
        </div>

        {cprRows.length === 0 ? (
          <div className="px-4 py-6 text-center text-sm text-[#6b7280]">No citation data yet. Run a refresh to see results.</div>
        ) : (
          <div className="flex flex-col divide-y divide-[#e5e7eb]">
            {cprRows.map(row => {
              const open = openCpr[row.id]
              return (
                <div key={row.id}>
                  <div
                    className="grid items-center px-4 py-2.5 cursor-pointer hover:bg-[rgba(243,244,246,0.35)] transition-colors"
                    style={{ gridTemplateColumns: '1fr 80px 80px 80px 80px 32px' }}
                    onClick={() => toggleCpr(row.id)}
                  >
                    <span className="text-sm text-[#111827] truncate pr-2">{row.text}</span>
                    {LLM_NAMES.map(llm => {
                      const cited = row.llms[llm]?.position !== 'not_found'
                      return (
                        <span key={llm} className="flex justify-center">
                          {cited ? <OkSvg color="#16a34a" /> : <XSvg />}
                        </span>
                      )
                    })}
                    <span className="flex justify-center"><ChevronSvg open={open} /></span>
                  </div>
                  {open && (
                    <div className="border-t border-[#e5e7eb] bg-[#f9fafb]">
                      <div className="px-4 py-4 flex flex-col gap-3">
                        <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>
                          {LLM_NAMES.map(llm => {
                            const result = row.llms[llm]
                            const cited = result?.position !== 'not_found'
                            return (
                              <div
                                key={llm}
                                className="flex flex-col gap-1.5 rounded-lg border p-3"
                                style={cited ? { background: '#f0fdf4', borderColor: '#86efac' } : { background: '#ffffff', borderColor: '#e5e7eb' }}
                              >
                                <div className="flex items-center gap-1.5">
                                  {cited ? <OkSvg color="#22c55e" /> : <XSvg />}
                                  <span className="text-xs font-medium text-[#111827]">{LLM_LABELS[llm]}</span>
                                  {cited
                                    ? <span className="text-xs font-medium ml-auto capitalize" style={{ color: '#16a34a' }}>{result?.position}</span>
                                    : <span className="text-xs text-[#6b7280] ml-auto">Not cited</span>
                                  }
                                </div>
                                <p className="text-xs text-[#111827] leading-relaxed line-clamp-4">
                                  {result?.raw_response ?? 'No response data'}
                                </p>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Next Refresh */}
      <div className="rounded-xl bg-white border border-[#e5e7eb] flex items-center justify-between px-4 py-3 gap-4">
        <div className="flex items-center gap-6">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-[#6b7280]">Last checked</span>
            <span className="text-xs font-medium text-[#111827]">{formatDate(data?.last_checked ?? null)}</span>
          </div>
          <div className="w-px h-6 bg-[#e5e7eb]" />
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-[#6b7280]">Next refresh</span>
            <span className="text-xs font-medium text-[#111827]">{data?.next_refresh ? formatDate(data.next_refresh) : 'Run a refresh to start'}</span>
          </div>
        </div>
        <button
          onClick={handleForceRefresh}
          disabled={refreshing}
          className="shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-[#e5e7eb] px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#f3f4f6] transition-colors disabled:opacity-50"
        >
          {refreshing ? 'Running...' : <><span>Force Refresh</span><ArrowSvg /></>}
        </button>
      </div>

    </div>
  )
}
```

- [ ] **Step 2: Verify TypeScript**

```bash
cd d:/test.design.4/visibly-next && npx tsc --noEmit 2>&1 | head -30
```

Expected: exit code 0, no errors.

- [ ] **Step 3: End-to-end smoke test**

1. Start dev server: `npm run dev`
2. Go to `http://localhost:3000`, click Login → sign up with a test email
3. Should redirect to `/dashboard`
4. Click domain switcher → "Add domain" → type `stripe.com` → Analyze Domain
5. Review the 15 prompts → Save & Start Tracking
6. Navigate to Citation Score section
7. Click "Force Refresh"
8. After ~30s, reload — score, LLM breakdown, and prompt table should show real data

- [ ] **Step 4: Commit Chunk 5**

```bash
git add src/components/dashboard/CitationScoreSection.tsx src/app/api/citation/score/ src/app/api/citation/run/ src/app/api/citation/run-internal/
git commit -m "feat: wire CitationScoreSection to real API, replace all static data"
```

---

## Final Env Variables Checklist

Add to `.env.local` before deploying:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
OPENROUTER_API_KEY=
QSTASH_TOKEN=
QSTASH_CURRENT_SIGNING_KEY=
QSTASH_NEXT_SIGNING_KEY=
NEXT_PUBLIC_SITE_URL=https://your-vercel-domain.vercel.app
INTERNAL_API_KEY=some_random_32char_secret
```

When deploying to Vercel, add all of these as environment variables in the Vercel dashboard.

---

## Deployment Checklist

- [ ] All env vars set in Vercel dashboard
- [ ] Supabase SQL schema run
- [ ] QStash schedule created (`0 9 * * 1` → `/api/webhooks/qstash`)
- [ ] Test signup → dashboard redirect works
- [ ] Test "Add Domain" → prompts generated → saved
- [ ] Test "Force Refresh" → citations stored → score displayed
- [ ] Verify `/dashboard` redirects to `/login` when not authenticated
