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
  const [open, setOpen]         = useState(false)
  const [view, setView]         = useState<'login' | 'register'>('login')
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]       = useState('')
  const [loading, setLoading]   = useState(false)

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
              {error && (
                <p className={`text-sm ${error.includes('Check your email') ? 'text-green-600' : 'text-red-500'}`}>
                  {error}
                </p>
              )}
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
