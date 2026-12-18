import { createClient } from '@supabase/supabase-js'
import type { RealtimeChannel } from '@supabase/supabase-js'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''

export const supabase = url && key
  ? createClient(url, key, {
      realtime: { params: { broadcast: { self: false } } },
    })
  : null

export type { RealtimeChannel }
