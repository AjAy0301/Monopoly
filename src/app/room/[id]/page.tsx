'use client'

import { useEffect, useState, useRef, useCallback, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { supabase } from '../../../lib/supabase'
import { useGameStore, getPlayerId } from '../../../lib/multiplayer'
import { Board, Avatar, Dice, tokenStyle } from '../../board'
import { Turn, type Panel } from '../../turn'
import { defaultSeats, Dialog, History, Ledger, Property, TradeForm, Guide } from '../../panels'
import { ShakeWrapper, BurstLayer, ToastContainer, useEffects, TurnTimer } from '../../fx'
import {
  Users, Wifi, WifiOff, LogOut, ArrowRightLeft, BriefcaseBusiness,
  HistoryIcon, List, MapPin, Trophy, Building2, Maximize2, Copy, Zap, Volume2, VolumeX
} from 'lucide-react'
import { newGame, modes, actor, owned, worth, fmt } from '../../../game/game.ts'
import type { Game, Seat, Action, Mode } from '../../../game/game.ts'

function RoomInner() {
  const [roomId, setRoomId] = useState('')
  const [game, setGame] = useState<Game | null>(null)
  const [players, setPlayers] = useState<Seat[]>([])
  const [mySeat, setMySeat] = useState(0)
  const [panels, setPanels] = useState<Panel[]>([])
  const [phase, setPhase] = useState<'lobby' | 'playing' | 'won'>('lobby')
  const [connection, setConnection] = useState<'connecting' | 'connected' | 'disconnected' | 'error'>('connecting')
  const [onlineSeats, setOnlineSeats] = useState<Set<number>>(new Set())
  const [sound, setSound] = useState(false)
  const [fast, setFast] = useState(false)
  const [ready, setReady] = useState(false)
  const channelRef = useRef<unknown>(null)
  const audioRef = useRef<AudioContext | null>(null)
  const fx = useEffects()
  const fxRef = useRef(fx)
  fxRef.current = fx

  const searchParams = useSearchParams()
  const roomParam = searchParams.get('room') || ''

  const ensureAudio = useCallback(() => {
    if (!audioRef.current) audioRef.current = new AudioContext()
    if (audioRef.current.state === 'suspended') void audioRef.current.resume()
    return audioRef.current
  }, [])

  const playSound = useCallback((type: string) => {
    if (!sound) return
    try {
      const ctx = ensureAudio()
      const now = ctx.currentTime
      const table: Record<string, [number, number, number][]> = {
        roll: [[260, 0, 0.15], [320, 0.08, 0.15], [410, 0.16, 0.2]],
        buy: [[523, 0, 0.12], [659, 0.1, 0.15], [784, 0.2, 0.25]],
        build: [[392, 0, 0.1], [523, 0.1, 0.15], [659, 0.2, 0.2]],
        win: [[523, 0, 0.15], [659, 0.15, 0.15], [784, 0.3, 0.15], [1047, 0.45, 0.4]],
        lose: [[392, 0, 0.2], [330, 0.2, 0.2], [262, 0.4, 0.3]],
        click: [[440, 0, 0.05]],
      }
      const notes = table[type] || []
      notes.forEach(([freq, delay, dur]) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = (type === 'lose' || type === 'tax') ? 'sawtooth' : 'sine'
        osc.frequency.setValueAtTime(freq, now + delay)
        gain.gain.setValueAtTime(0.04, now + delay)
        gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur)
        osc.connect(gain).connect(ctx.destination)
        osc.start(now + delay)
        osc.stop(now + delay + dur + 0.05)
      })
    } catch { /* */ }
  }, [sound, ensureAudio])

  useEffect(() => {
    if (!roomParam || !supabase) return
    const ch = supabase.channel('room:' + roomParam, {
      config: { broadcast: { self: false }, presence: { key: getPlayerId() } },
    })
    ch.on('broadcast', { event: 'game' }, (payload: any) => {
      if (payload.payload?.type === 'state') {
        const newState = payload.payload.state as Game
        setGame(newState)
        setPhase(newState.phase === 'won' ? 'won' : 'playing')
        const f = fxRef.current
        const a = payload.payload.action
        if (a?.action_type === 'roll') { f.play('roll'); f.startTurnTimer(30) }
        else if (a?.action_type === 'buy') f.play('buy')
        else if (a?.action_type === 'build') f.play('build')
        else if (a?.action_type === 'win') { f.play('win'); f.showToast('Game over!', 'success') }
      }
    }).on('presence', { event: 'sync' }, () => {
      const state = (ch as any).presenceState as Record<string, { seat?: number }[]>
      const online = new Set<number>()
      Object.values(state).forEach((presences) => {
        presences.forEach((p) => { if (p.seat !== undefined) online.add(p.seat) })
      })
      setOnlineSeats(online)
    }).on('presence', { event: 'join' }, () => {
      fxRef.current.showToast('A player joined', 'info')
    }).on('presence', { event: 'leave' }, () => {
      fxRef.current.showToast('A player left', 'warning')
    }).subscribe(async (status: string) => {
      if (status === 'SUBSCRIBED') {
        setConnection('connected')
        const pid = getPlayerId()
        await (ch as any).track({ seat: mySeat, playerId: pid, online_at: new Date().toISOString() })
      } else if (status === 'CHANNEL_ERROR') {
        setConnection('error')
      } else if (status === 'CLOSED') {
        setConnection('disconnected')
      }
    })
    channelRef.current = ch
    return () => { if (supabase) supabase.removeChannel(ch) }
  }, [roomParam, mySeat])

  useEffect(() => {
    if (!roomParam) return
    const init = async () => {
      try {
        setRoomId(roomParam)
        setConnection('connecting')
        if (supabase) {
          const { data } = await supabase.from('rooms').select('*').eq('id', roomParam).single()
          if (data) {
            const g = data.state as unknown as Game
            setGame(g)
            setPlayers(g.players)
            const myIdx = g.players.findIndex((p: any) => !p.bot)
            setMySeat(myIdx >= 0 ? myIdx : 0)
            setPhase(g.phase === 'won' ? 'won' : 'playing')
            if (data.phase === 'lobby') {
              handleStartGame(g.players, g.mode, (data as any).seed)
            }
          }
        }
      } catch {
        setConnection('error')
      } finally {
        setReady(true)
      }
    }
    init()
  }, [roomParam])

  const handleStartGame = async (seats: Seat[], mode: Mode, seed: number) => {
    const g = newGame(seats, mode, seed)
    setGame(g)
    setPlayers(seats)
    setPhase('playing')
  }

  const handleAction = useCallback((action: Action) => {
    if (!game) return
    const f = fxRef.current
    const next = { ...game, ...action } as Game
    setGame(next)
    setPhase(next.phase === 'won' ? 'won' : 'playing')
    if ((action as any).type === 'roll') { f.play('roll'); f.startTurnTimer(30) }
    else if ((action as any).type === 'buy') { f.play('buy'); f.showToast('Property acquired!', 'success') }
    else if ((action as any).type === 'build') { f.play('build'); f.showToast('Developed!', 'success') }
    else if ((action as any).type === 'win') { f.play('win'); f.showToast('Victory!', 'success') }
    try { localStorage.setItem('vyapaar.local.v1', JSON.stringify(next)) } catch { /* */ }
  }, [game])

  const send = useCallback((action: Action) => {
    handleAction(action)
    const f = fxRef.current
    if (connection === 'connected' && roomId && supabase) {
      fetch('/api/rooms/' + roomId + '/actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, playerId: getPlayerId() }),
      }).catch(() => {
        f.showToast('Connection lost — playing locally', 'warning')
      })
    }
  }, [connection, roomId, handleAction])

  const open = useCallback((next: Panel) => setPanels((p) => [...p, next]), [])
  const close = useCallback(() => setPanels([]), [])
  const panel = panels.at(-1)
  const title = !panel
    ? ''
    : typeof panel === 'string'
      ? ({ new: 'New game', help: 'How to play', trade: 'Propose a trade', list: 'All spaces', log: 'Game log' } as Record<string, string>)[panel] || ''
      : 'tile' in (panel as any)
        ? 'Space details'
        : players[(panel as any).portfolio]?.name + ' · Portfolio'

  const activeSeat = game ? actor(game) : 0
  const isFinished = phase === 'won'

  if (!ready || !game) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <p>Connecting…</p>
      </div>
    )
  }

  return (
    <>
      <ShakeWrapper active={fx.shake}>
        <BurstLayer />
        <ToastContainer toasts={fx.toasts} />

        <header>
          <div className="wrap top">
            <div className="brand">
              <svg viewBox="0 0 40 40" aria-hidden="true" width="36" height="36">
                <path fill="currentColor" d="M2 30V16l9 3v15zm12 5V9l6-6 6 6v26l-6 3zm15-1V19l9-3v14z" />
              </svg>
              <span>Vyapaar <b>Empire</b></span>
            </div>
            <div className="map">
              <MapPin size={16} />
              {roomParam ? 'Room ' + roomParam : 'Local'}
              <span />
              <Zap size={15} />
              {modes[game.mode].name}
            </div>
            <nav>
              <button className="icon-btn" onClick={() => setSound(!sound)} aria-label={sound ? 'Mute' : 'Sound'}>
                {sound ? <Volume2 size={21} /> : <VolumeX size={21} />}
              </button>
              {connection === 'connected' && <span className="connection-indicator connected"><Wifi size={16}/></span>}
              {connection === 'disconnected' && <span className="connection-indicator disconnected"><WifiOff size={16}/></span>}
              <button className="icon-btn" onClick={() => navigator.clipboard.writeText(roomParam)} title="Copy code">
                <Copy size={16} />
              </button>
              <button className="new-btn" onClick={() => { window.location.href = '/lobby' }}>
                <LogOut size={14} /> Leave
              </button>
            </nav>
          </div>
        </header>

        <main className="wrap">
          {phase === 'lobby' ? (
            <div className="room-lobby">
              <h1>Room {roomParam}</h1>
              <p>Share this code with friends to play together.</p>
              <div className="player-cards">
                {players.map((p, i) => (
                  <div key={i} className={'player-card' + (i === mySeat ? ' you' : '')}>
                    <Avatar seat={i} />
                    <strong>{p.name}</strong>
                    <small>{i === mySeat ? 'You' : p.bot ? 'Bot' : 'Player ' + (i + 1)}</small>
                    {onlineSeats.has(i) && !p.bot && <span className="online-dot" />}
                  </div>
                ))}
              </div>
              <button className="gold wide" onClick={() => handleStartGame(players, game.mode, game.seed)}>
                Start Game <ArrowRightLeft size={18}/>
              </button>
            </div>
          ) : (
            <>
              <div className="mobile-bar">
                <span>
                  <MapPin size={16} />
                  {roomParam ? 'Room ' + roomParam : 'Local'} · {modes[game.mode].name}
                </span>
                <button onClick={() => open('list')}>
                  <List size={16} /> All
                </button>
              </div>

              <Board g={game} fast={fast} inspect={(tile) => open({ tile })}>
                <div className="stage" aria-live="polite">
                  {connection !== 'connected' && connection !== 'connecting' && (
                    <div className="offline-banner">
                      <WifiOff size={16}/> Offline mode
                    </div>
                  )}
                  <Turn g={game} send={send} open={open} />
                </div>
              </Board>

              <aside>
                <section className="players box">
                  <div className="section-title">
                    <Users size={20} />
                    <h2>Players</h2>
                    <button className="target" title={modes[game.mode].goal} onClick={() => open('help')}>
                      <Trophy size={16} />
                      {game.mode === 'quick' ? '4,00,000' : game.mode === 'sprint' ? '8 rounds' : 'Last standing'}
                    </button>
                  </div>
                  <div className="roster">
                    {game.players.map((p, i) => {
                      const playing = i === (isFinished ? game.winner : activeSeat)
                      return (
                        <button
                          key={i}
                          className={'row' + (playing ? ' active' : '') + (p.out ? ' out' : '')}
                          style={tokenStyle(i)}
                          onClick={() => open({ portfolio: i })}
                        >
                          <Avatar seat={i} />
                          <span className="player-details">
                            <strong>
                              {p.name}
                              {p.bot && <span style={{ display: 'inline-flex', color: 'var(--soft)' }}><Building2 size={14} /></span>}
                              {p.hold > 0 && !p.out && <small>Held</small>}
                              {playing && <i />}
                            </strong>
                            <span className="cash">
                              {!p.out && <span className="coin-icon" />}
                              {p.out ? 'Bankrupt' : fmt(p.cash)}
                            </span>
                          </span>
                          <span className="totals">
                            <span className="count"><Building2 size={15} />{owned(game, i).length}</span>
                            {onlineSeats.has(i) && !p.bot && <span className="online-dot" />}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                  <div className="shortcuts">
                    <button onClick={() => open({ portfolio: mySeat })}>
                      <BriefcaseBusiness size={17} /> Portfolio
                    </button>
                    <button onClick={() => open('trade')}>
                      <ArrowRightLeft size={17} /> Trade
                    </button>
                  </div>
                </section>

                <section className="box activity">
                  <div className="section-title">
                    <HistoryIcon size={20} />
                    <h2>Log</h2>
                    <button className="icon" onClick={() => open('log')}>
                      <Maximize2 size={16} />
                    </button>
                  </div>
                  <div className="feed">
                    <History g={game} />
                  </div>
                </section>
              </aside>
            </>
          )}
        </main>

        {connection === 'connected' && phase === 'playing' && (
          <div className="turn-timer-container">
            <TurnTimer seconds={fx.turnTimeLeft} />
          </div>
        )}

        <footer>Free social game · No real money, stakes or prizes</footer>

        {panel && (
          <Dialog title={title} close={close} back={panels.length > 1 ? () => setPanels((p) => p.slice(0, -1)) : undefined}>
            {panel === 'help' && <Guide g={game} />}
            {panel === 'log' && <History g={game} />}
            {panel === 'list' && <Ledger g={game} open={open} />}
            {panel === 'trade' && <TradeForm g={game} send={send} open={open} />}
            {typeof panel === 'object' && 'portfolio' in panel && (
              <Ledger g={game} seat={(panel as any).portfolio} open={open} />
            )}
            {typeof panel === 'object' && 'tile' in panel && (
              <Property g={game} id={(panel as any).tile} send={send} />
            )}
          </Dialog>
        )}
      </ShakeWrapper>
    </>
  )
}

export default function Room() {
  return (
    <Suspense fallback={
      <div className="loading-screen">
        <div className="spinner" />
        <p>Loading room…</p>
      </div>
    }>
      <RoomInner />
    </Suspense>
  )
}
