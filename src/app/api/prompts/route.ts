import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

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
