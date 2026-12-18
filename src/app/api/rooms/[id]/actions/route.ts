import { NextResponse } from 'next/server'
import { supabase } from '../../../../../lib/supabase'
import { step, actor, bot, newGame, modes } from '../../../../../game/game.ts'

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase not configured' }, { status: 500 })
  }
  try {
    const body = await request.json()
    const { id } = await params
    const { action, playerId } = body

    // Fetch current room state
    const { data: room, error: fetchError } = await supabase
      .from('rooms')
      .select('*')
      .eq('id', id)
      .single()

    if (fetchError || !room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 })
    }

    const game = room.state as any

    // Log the action
    await supabase.from('actions').insert({
      room_id: id,
      player_id: playerId,
      action_type: action.type,
      payload: action,
    })

    // For single-player or offline mode, just broadcast the action
    // The game engine runs client-side for this build
    // Server-side engine is in supabase/functions/engine/index.ts (Deno)

    return NextResponse.json({ ok: true })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 })
  }
}
