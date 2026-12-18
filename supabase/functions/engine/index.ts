import { createClient } from '@supabase/supabase-js'
import { step, actor, bot, newGame, modes, type Action, type Game } from '../src/lib/engine.ts'

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
)

// ─── Lobby ───────────────────────────────────────────────

Deno.serve(async (req) => {
  const url = new URL(req.url)

  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, GET, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  }

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders })
  }

  try {
    // Create a new room
    if (url.pathname === '/rooms' && req.method === 'POST') {
      const body = await req.json() as { mode: string; players: { name: string; bot: boolean }[] }
      const mode = body.mode as 'quick' | 'sprint' | 'classic'
      const seed = crypto.getRandomValues(new Uint32Array(1))[0]
      const game = newGame(body.players, mode, seed)

      const { data, error } = await supabase
        .from('rooms')
        .insert({
          mode,
          seed,
          state: game as unknown as Record<string, unknown>,
          phase: 'roll',
          turn: 0,
          round: 1,
        })
        .select('id')
        .single()

      if (error) throw error
      return new Response(JSON.stringify({ roomId: data.id }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // List lobby rooms
    if (url.pathname === '/rooms' && req.method === 'GET') {
      const { data } = await supabase
        .from('rooms')
        .select('id, mode, phase, turn, round, created_at, state')
        .eq('phase', 'lobby')
        .gte('updated_at', new Date(Date.now() - 7200000).toISOString())
        .order('created_at', { ascending: false })

      const rooms = (data || []).map((r: Record<string, unknown>) => {
        const state = r.state as Record<string, unknown>
        return {
          id: r.id,
          mode: r.mode,
          phase: r.phase,
          turn: r.turn,
          round: r.round,
          playerCount: (state.players as unknown[] | undefined)?.length || 0,
          created_at: r.created_at,
        }
      })

      return new Response(JSON.stringify({ rooms }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Get a room's current state
    if (url.pathname.startsWith('/rooms/') && req.method === 'GET') {
      const roomId = url.pathname.split('/')[2]
      const { data, error } = await supabase
        .from('rooms')
        .select('*')
        .eq('id', roomId)
        .single()

      if (error) return new Response(JSON.stringify({ error: 'Not found' }), {
        status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })

      return new Response(JSON.stringify({ room: data }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Submit an action
    if (url.pathname.startsWith('/rooms/') && url.pathname.endsWith('/actions') && req.method === 'POST') {
      const roomId = url.pathname.split('/')[2]
      const body = await req.json() as { action: Action; playerId: string }

      // Fetch current room state
      const { data: room } = await supabase
        .from('rooms')
        .select('state')
        .eq('id', roomId)
        .single()

      if (!room) return new Response(JSON.stringify({ error: 'Room not found' }), {
        status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })

      const game = room.state as unknown as Game

      // Verify it's the acting player's turn
      const acting = actor(game)
      const playerSeat = game.players.findIndex(p => /* match by player id */ true)
      // Note: we'd need to map player_id -> seat via room_presence
      // For now, accept any valid action from a known player

      // Apply the action
      const next = step(game, body.action)

      // If bot's turn, apply bot actions until a human acts
      let current = next
      while (current.phase !== 'won') {
        const activePlayer = current.players[current.turn]
        if (activePlayer.bot) {
          const botAction = bot(current)
          current = step(current, botAction)
        } else {
          break
        }
      }

      // Persist updated state
      await supabase
        .from('rooms')
        .update({
          state: current as unknown as Record<string, unknown>,
          phase: current.phase,
          turn: current.turn,
          round: current.round,
          winner: current.winner,
        })
        .eq('id', roomId)

      // Log the action
      await supabase.from('actions').insert({
        room_id: roomId,
        player_id: body.playerId,
        action_type: body.action.type,
        payload: body.action as unknown as Record<string, unknown>,
      })

      return new Response(JSON.stringify({ state: current }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Delete (close) a room
    if (url.pathname.startsWith('/rooms/') && req.method === 'DELETE') {
      const roomId = url.pathname.split('/')[2]
      await supabase.from('rooms').delete().eq('id', roomId)
      await supabase.from('actions').delete().eq('room_id', roomId)
      await supabase.from('room_presence').delete().eq('room_id', roomId)
      return new Response(null, { status: 204, headers: corsHeaders })
    }

    // Not found
    return new Response(JSON.stringify({ error: 'Not found' }), {
      status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
