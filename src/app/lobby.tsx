'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../lib/supabase'
import { useGameStore, getPlayerId, fetchLobby, createRoom, joinRoom, type RoomInfo } from '../lib/multiplayer'
import { newGame } from '../game/game.ts'
import { defaultSeats } from './panels'
import { modes } from '../game/game.ts'
import type { Mode, Seat } from '../game/game.ts'
import { ArrowRightLeft, Copy, RefreshCw, Trophy, Users, Zap } from 'lucide-react'

export default function Lobby() {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  const [roomCode, setRoomCode] = useState('')
  const [rooms, setRooms] = useState<RoomInfo[]>([])
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  const setPlayerId = useGameStore((s) => s.setPlayerId)
  const showToast = useGameStore((s) => s.setToast)

  useEffect(() => {
    setPlayerId(getPlayerId())
    setMounted(true)
  }, [setPlayerId])

  const refreshRooms = useCallback(async () => {
    if (!supabase) return
    setLoading(true)
    try {
      const lobbyRooms = await fetchLobby()
      setRooms(lobbyRooms)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshRooms()
    const interval = setInterval(refreshRooms, 5000)
    return () => clearInterval(interval)
  }, [refreshRooms])

  const handleCreate = async (mode: Mode) => {
    if (!supabase) {
      showToast('Supabase not configured')
      return
    }
    setLoading(true)
    try {
      const seats = defaultSeats.slice(0, 4)
      const roomId = await createRoom(mode, seats)
      showToast('Room created! Share the code.')
      router.push('/room/' + roomId)
    } catch (err) {
      showToast('Could not create room: ' + (err as Error).message)
      setLoading(false)
    }
  }

  const handleJoin = async () => {
    if (!roomCode.trim() || !supabase) return
    setLoading(true)
    try {
      await joinRoom(roomCode.trim())
      router.push('/room/' + roomCode.trim())
    } catch {
      showToast('Room not found.')
      setLoading(false)
    }
  }

  const handlePlayLocal = () => { router.push('/') }

  const handleCopyCode = async (code: string) => {
    await navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
    showToast('Code copied!')
  }

  if (!mounted) {
    return (
      <div className="lobby-loading">
        <div className="spinner" />
        <p>Loading lobby…</p>
      </div>
    )
  }

  return (
    <div className="lobby">
      <header className="lobby-header">
        <div className="brand">
          <svg viewBox="0 0 40 40" aria-hidden="true" width="36" height="36">
            <path fill="currentColor" d="M2 30V16l9 3v15zm12 5V9l6-6 6 6v26l-6 3zm15-1V19l9-3v14z" />
          </svg>
          <span>Vyapaar <b>Empire</b></span>
        </div>
        <nav>
          <button className="ghost" onClick={handlePlayLocal}>Play local</button>
        </nav>
      </header>

      <main className="lobby-main">
        <div className="hero">
          <h1>Buy the city.<br/>Build the empire.</h1>
          <p className="hero-sub">Free social game · No real money, stakes or prizes</p>
        </div>

        <div className="lobby-grid">
          <section className="lobby-card join-card">
            <h2><Users size={20}/> Join a room</h2>
            <p>Enter a room code shared by a friend.</p>
            <div className="join-input">
              <input
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                placeholder="Enter room code"
                maxLength={8}
                onKeyDown={(e) => e.key === 'Enter' && handleJoin()}
              />
              <button onClick={handleJoin} disabled={loading || !roomCode.trim()}>
                Join <ArrowRightLeft size={16}/>
              </button>
            </div>
          </section>

          <section className="lobby-card create-card">
            <h2><Trophy size={20}/> Create a room</h2>
            <p>Choose a mode and invite up to 4 players.</p>
            <div className="mode-buttons">
              {(Object.keys(modes) as Mode[]).map((m) => (
                <button key={m} className="mode-btn" onClick={() => handleCreate(m)} disabled={loading}>
                  <Zap size={18}/>
                  <div className="mode-info">
                    <strong>{modes[m].name}</strong>
                    <small>{modes[m].goal}</small>
                  </div>
                </button>
              ))}
            </div>
          </section>

          <section className="lobby-card rooms-card">
            <div className="rooms-header">
              <h2><RefreshCw size={18}/> Public rooms</h2>
              <button className="ghost small" onClick={refreshRooms}>
                {loading ? '…' : 'Refresh'}
              </button>
            </div>
            {rooms.length === 0 ? (
              <p className="empty-rooms">No open rooms right now. Create one!</p>
            ) : (
              <div className="room-list">
                {rooms.map((r) => (
                  <button key={r.id} className="room-row" onClick={() => { setRoomCode(r.id); handleJoin() }}>
                    <div className="room-info">
                      <strong>{modes[r.mode]?.name || r.mode}</strong>
                      <small>{r.playerCount || '?'} players · Round {r.round}</small>
                    </div>
                    <div className="room-code">
                      <code>{r.id}</code>
                      <button className="icon" onClick={(e) => { e.stopPropagation(); handleCopyCode(r.id) }}>
                        {copied ? '✓' : <Copy size={14}/>}
                      </button>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      <footer>Free social game · No real money, stakes or prizes</footer>
    </div>
  )
}
