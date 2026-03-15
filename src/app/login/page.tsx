'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { createClient } from '@/lib/supabase/client'

export default function LoginPage() {
  const router = useRouter()
  const supabase = createClient()
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]       = useState('')
  const [loading, setLoading]   = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    setLoading(false)
    if (error) { setError(error.message); return }
    const onboarded = data.user?.user_metadata?.onboarding_completed === true
    router.push(onboarded ? '/dashboard' : '/onboarding')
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
