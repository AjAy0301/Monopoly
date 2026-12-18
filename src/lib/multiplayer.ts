import { create } from 'zustand'
import type { Game, Mode, Seat, Action } from '../game/game.ts'
import { newGame, step, bot, actor } from '../game/game.ts'
import { supabase } from './supabase.ts'

// ─── Types ───────────────────────────────────────────────

export type ConnectionState = 'idle' | 'connecting' | 'connected' | 'disconnected' | 'error'
export type RoomInfo = { id: string; mode: Mode; phase: string; turn: number; round: number; playerCount: number; created_at: string }

export type MultiplayerStore = {
  // Connection
  connection: ConnectionState
  setConnection: (c: ConnectionState) => void

  // Identity
  playerId: string | null
  setPlayerId: (id: string) => void

  // Room
  roomId: string | null
  roomInfo: RoomInfo | null
  players: Seat[]
  setRoom: (id: string, info: RoomInfo, players: Seat[]) => void
  clearRoom: () => void

  // Game state (authoritative from server, or local)
  game: Game | null
  setGame: (g: Game) => void
  applyAction: (action: Action) => Game

  // Bot control
  fast: boolean
  setFast: (f: boolean) => void

  // Online players set
  onlinePlayers: Set<string>
  setOnlinePlayers: (ids: string[]) => void

  // Actions log (remote)
  remoteActions: Action[]
  addRemoteAction: (a: Action) => void

  // Channel reference
  channel: unknown
  setChannel: (ch: unknown) => void

  // Notifications
  toast: string | null
  setToast: (msg: string | null) => void
}

// ─── Generate stable player ID ──────────────────────────

let cachedId: string | null = null
export function getPlayerId(): string {
  if (cachedId) return cachedId
  try {
    cachedId = localStorage.getItem('vyapaar.playerId')
    if (!cachedId) {
      cachedId = crypto.randomUUID()
      localStorage.setItem('vyapaar.playerId', cachedId)
    }
  } catch {
    cachedId = crypto.randomUUID()
  }
  return cachedId
}

// ─── Store ───────────────────────────────────────────────

export const useGameStore = create<MultiplayerStore>((set, get) => ({
  connection: 'idle',
  setConnection: (c) => set({ connection: c }),

  playerId: null,
  setPlayerId: (id) => set({ playerId: id }),

  roomId: null,
  roomInfo: null,
  players: [],
  setRoom: (id, info, players) => set({ roomId: id, roomInfo: info, players, connection: 'connecting', remoteActions: [] }),
  clearRoom: () => set({
    roomId: null, roomInfo: null, players: [], game: null, connection: 'idle', remoteActions: [], channel: null
  }),

  game: null,
  setGame: (g) => set({ game: g }),

  applyAction: (action) => {
    const { game } = get()
    if (!game) throw new Error('No game state')
    // Run the deterministic engine step
    const next = step(game, action)
    set({ game: next })
    return next
  },

  fast: false,
  setFast: (f) => set({ fast: f }),

  onlinePlayers: new Set(),
  setOnlinePlayers: (ids) => set({ onlinePlayers: new Set(ids) }),

  remoteActions: [],
  addRemoteAction: (a) => set((s) => ({ remoteActions: [...s.remoteActions, a] })),

  channel: null,
  setChannel: (ch) => set({ channel: ch }),

  toast: null,
  setToast: (msg) => {
    set({ toast: msg })
    if (msg) setTimeout(() => set({ toast: null }), 3000)
  },
}))

// ─── Helper: create a room on the server ─────────────────

export async function createRoom(mode: Mode, players: Seat[]): Promise<string> {
  if (!supabase) throw new Error('Supabase not configured')

  const roomId = crypto.randomUUID().slice(0, 8)
  const seed = crypto.getRandomValues(new Uint32Array(1))[0]
  const gameState = newGame(players, mode, seed)
  const playerId = getPlayerId()

  // Create room
  const { error } = await supabase
    .from('rooms')
    .insert({
      id: roomId,
      mode,
      seed,
      state: gameState as unknown as Record<string, unknown>,
      phase: 'roll',
      turn: 0,
      round: 1,
    })

  if (error) throw error

  // Add presence for all players
  for (let i = 0; i < players.length; i++) {
    await supabase.from('room_presence').upsert({
      room_id: roomId,
      player_id: playerId,
      name: players[i].name,
      seat: i,
      online: true,
      last_seen: new Date().toISOString(),
    })
  }

  return roomId
}

// ─── Helper: join an existing room ───────────────────────

export async function joinRoom(roomId: string): Promise<{ game: Game; players: Seat[]; mySeat: number }> {
  if (!supabase) throw new Error('Supabase not configured')

  const { data, error } = await supabase
    .from('rooms')
    .select('*')
    .eq('id', roomId)
    .single()

  if (error || !data) throw new Error('Room not found')

  const game = data.state as unknown as Game
  const players = game.players.map((p: { name: string; bot: boolean }) => ({
    name: p.name,
    bot: p.bot,
  }))
  const playerId = getPlayerId()
  const mySeat = players.findIndex((p: Seat) => p.name !== '???') // find first non-bot slot

  // Update presence
  await supabase.from('room_presence').upsert({
    room_id: roomId,
    player_id: playerId,
    name: players[mySeat >= 0 ? mySeat : 0].name,
    seat: mySeat >= 0 ? mySeat : 0,
    online: true,
    last_seen: new Date().toISOString(),
  })

  return { game, players, mySeat: mySeat >= 0 ? mySeat : 0 }
}

// ─── Helper: submit an action to the server ──────────────

export async function submitAction(roomId: string, action: Action): Promise<void> {
  if (!supabase) throw new Error('Supabase not configured')

  const playerId = getPlayerId()
  const { error } = await supabase.from('actions').insert({
    room_id: roomId,
    player_id: playerId,
    action_type: action.type,
    payload: action as unknown as Record<string, unknown>,
  })

  if (error) throw error
}

// ─── Helper: fetch lobby rooms ───────────────────────────

export async function fetchLobby(): Promise<RoomInfo[]> {
  if (!supabase) return []

  const { data } = await supabase
    .from('rooms')
    .select('id, mode, phase, turn, round, created_at')
    .eq('phase', 'lobby')
    .gte('updated_at', new Date(Date.now() - 3600000).toISOString())
  // .order('created_at', { ascending: false })

  return (data || []).map((r: Record<string, unknown>) => ({
    id: r.id as string,
    mode: r.mode as Mode,
    phase: r.phase as string,
    turn: r.turn as number,
    round: r.round as number,
    playerCount: 0,
    created_at: r.created_at as string,
  }))
}

// ─── Helper: cleanup on disconnect ───────────────────────

export async function leaveRoom(roomId: string): Promise<void> {
  if (!supabase) return

  const playerId = getPlayerId()
  await supabase
    .from('room_presence')
    .update({ online: false })
    .eq('room_id', roomId)
    .eq('player_id', playerId)
}
