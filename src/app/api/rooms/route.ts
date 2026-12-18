import { NextResponse } from 'next/server'
import { supabase } from '../../../lib/supabase'
import { fetchLobby, createRoom } from '../../../lib/multiplayer'

export async function GET() {
  if (!supabase) return NextResponse.json({ rooms: [] })
  const rooms = await fetchLobby()
  return NextResponse.json({ rooms })
}

export async function POST(request: Request) {
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase not configured' }, { status: 500 })
  }
  try {
    const body = await request.json()
    const mode = body.mode || 'quick'
    const players = body.players || [
      { name: 'You', bot: false },
      { name: 'Arjun', bot: true },
      { name: 'Meera', bot: true },
      { name: 'Kabir', bot: true },
    ]
    const roomId = await createRoom(mode, players)
    return NextResponse.json({ roomId })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 })
  }
}
