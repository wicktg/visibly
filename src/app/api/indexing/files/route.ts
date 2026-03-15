import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const domain_id = searchParams.get('domain_id')
  if (!domain_id) return NextResponse.json({ error: 'domain_id required' }, { status: 400 })

  const { data: files } = await supabase
    .from('generated_files')
    .select('*')
    .eq('domain_id', domain_id)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(100)

  return NextResponse.json({ files: files || [] })
}
