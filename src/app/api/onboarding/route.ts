import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/**
 * PATCH /api/onboarding
 * Saves onboarding profile fields to user_metadata and marks onboarding complete.
 */
export async function PATCH(request: Request) {
  const supabase = await createClient()

  const body = await request.json()

  const { error } = await supabase.auth.updateUser({
    data: {
      first_name:          body.first_name        ?? null,
      last_name:           body.last_name         ?? null,
      role:                body.role              ?? null,
      hear_about:          body.hear_about        ?? null,
      hear_about_other:    body.hear_about_other  ?? null,
      purposes:            body.purposes          ?? [],
      onboarding_completed: true,
    },
  })

  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}
