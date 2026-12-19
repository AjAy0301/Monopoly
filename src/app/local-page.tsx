'use client'

import { useEffect, useRef, useState } from 'react'
import {
  actor,
  bot,
  fmt,
  modes,
  newGame,
  owned,
  step,
  worth,
  type Action,
  type Game,
  type Seat,
} from '../game/game.ts'
import { Board, Avatar, Coin, Dice, tokenStyle } from './board'
import { defaultSeats, Dialog, Guide, History, Ledger, Property, Setup, TradeForm } from './panels'
import { Turn, type Panel } from './turn'
import {
  ArrowRightLeft,
  Bot,
  BriefcaseBusiness,
  CircleHelp,
  History as HistoryIcon,
  List,
  MapPin,
  Maximize2,
  Plus,
  Trophy,
  UsersRound,
  Volume2,
  VolumeX,
  Zap,
  Building2,
  FastForward,
} from 'lucide-react'

const saveKey = 'vyapaar.local.v1'
function fresh(players: Seat[], mode: string) {
  return newGame(players, mode as any, crypto.getRandomValues(new Uint32Array(1))[0])
}
function readGame() {
  try {
    const saved = JSON.parse(localStorage.getItem(saveKey) ?? 'null') as Game | null
    if (
      saved &&
      modes[saved.mode] &&
      saved.players[actor(saved)] &&
      saved.deeds.length === 40 &&
      saved.log.length
    )
      return saved
  } catch { /* Private browsing may disable storage. */ }
  return fresh(defaultSeats, 'quick')
}
function chime(audio: AudioContext, notes: number[]) {
  notes.forEach((freq, i) => {
    const osc = audio.createOscillator(),
      volume = audio.createGain(),
      at = audio.currentTime + i * 0.08
    osc.frequency.value = freq
    volume.gain.setValueAtTime(0.065, at)
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.25)
    osc.connect(volume).connect(audio.destination)
    osc.start(at)
    osc.stop(at + 0.25)
  })
}
export default function LocalPage() {
  const [g, setGame] = useState<Game>(() => newGame(defaultSeats, 'quick', 1))
  const [ready, setReady] = useState(false)
  const [cantSave, setCantSave] = useState(false)
  const [panels, setPanels] = useState<Panel[]>([])
  const [sound, setSound] = useState(false)
  const [fast, setFast] = useState(false)
  const audio = useRef<AudioContext | null>(null)
  const panel = panels.at(-1)
  const seat = actor(g),
    active = g.players[seat],
    finished = g.phase === 'won'
  const isBot = active.bot && !finished
  const viewer = isBot || finished ? 0 : seat
  const open = (next: Panel) => setPanels((p) => [...p, next])
  const close = () => setPanels([])
  const title = !panel
    ? ''
    : typeof panel === 'string'
      ? {
          new: 'New game',
          help: 'How to play',
          trade: 'Propose a trade',
          list: 'All spaces',
          log: 'Game log',
        }[panel]
      : 'tile' in panel
        ? 'Space details'
        : g.players[panel.portfolio].name + ' · Portfolio'
  useEffect(() => {
    setGame(readGame())
    setReady(true)
    return () => { void audio.current?.close() }
  }, [])
  function save(next: Game) {
    try {
      localStorage.setItem(saveKey, JSON.stringify(next))
      setCantSave(false)
    } catch { setCantSave(true) }
    setGame(next)
  }
  function send(action: Action) {
    const next = step(g, action)
    if (action.type !== 'manage' || g.phase === 'debt' || next.phase === 'won') close()
    if (sound && audio.current) {
      chime(
        audio.current,
        next.phase === 'won'
          ? [440, 554, 659, 880]
          : action.type === 'roll'
            ? [260, 320, 410]
            : action.type === 'buy'
              ? [740, 988]
              : [488],
      )
    }
    save(next)
  }
  useEffect(() => {
    if (!ready || panel || !isBot) return
    const wait = fast ? 100 : g.phase === 'end' ? 400 : g.phase === 'card' ? 1200 : 680
    const id = window.setTimeout(() => send(bot(g)), wait)
    return () => clearTimeout(id)
  }, [g, panel, isBot, ready, fast, sound])
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (!ready || panel || isBot || e.repeat || e.target !== document.body || e.code !== 'Space') return
      if (g.phase === 'roll' || g.phase === 'end') {
        e.preventDefault()
        send({ type: g.phase })
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [g, panel, isBot, ready, sound])
  function toggleSound() {
    if (!sound) {
      audio.current ??= new AudioContext()
      void audio.current.resume()
      chime(audio.current, [554, 659])
    }
    setSound(!sound)
  }
  const controls = { g, send, open }
  const canTrade = !isBot && (g.phase === 'roll' || g.phase === 'end')

  return (
    <>
      <header>
        <div className="wrap top">
          <div className="brand">
            <svg viewBox="0 0 40 40" aria-hidden="true">
              <path fill="currentColor" d="M2 30V16l9 3v15zm12 5V9l6-6 6 6v26l-6 3zm15-1V19l9-3v14z" />
            </svg>
            <span>Vyapaar <b>Empire</b></span>
          </div>
          <div className="map">
            <MapPin />
            Metro India
            <span />
            <Zap />
            {modes[g.mode].name}
          </div>
          <nav aria-label="Game menu">
            <button
              className="icon-btn"
              onClick={toggleSound}
              aria-label={sound ? 'Mute sound' : 'Enable sound'}
              title={sound ? 'Mute sound' : 'Enable sound'}
            >
              {sound ? <Volume2 /> : <VolumeX />}
            </button>
            <button
              className="icon-btn"
              onClick={() => open('help')}
              aria-label="How to play"
              title="How to play"
            >
              <CircleHelp />
            </button>
            <button className="icon-btn" onClick={() => window.location.href = '/lobby'} title="Multiplayer lobby">
              <UsersRound />
            </button>
            <button className="new-btn" onClick={() => open('new')}>
              <Plus />
              New game
            </button>
          </nav>
        </div>
      </header>
      <main className="wrap">
        <div className="mobile-bar">
          <span>
            <MapPin />
            Metro India · {modes[g.mode].name}
          </span>
          <button onClick={() => open('list')}>
            <List />
            All spaces
          </button>
        </div>
        <Board g={g} fast={fast} inspect={(tile) => open({ tile })}>
          <div className="stage" aria-live="polite" key={g.rolls}>
            {ready ? <Turn {...controls} /> : <span>Opening market…</span>}
            {g.rolls > 0 && !fast && (
              <div className="toss" aria-hidden="true">
                <Dice g={g} />
              </div>
            )}
          </div>
        </Board>
        <aside>
          <section className="players box">
            <div className="card-header">
              <UsersRound />
              <h2>Players</h2>
              <button className="target" title={modes[g.mode].goal} onClick={() => open('help')}>
                <Trophy />
                {g.mode === 'quick' ? '4,00,000' : g.mode === 'sprint' ? '8 rounds' : 'Last standing'}
              </button>
            </div>
            <div className="roster">
              {g.players.map((p, i) => {
                const playing = i === (finished ? g.winner : seat)
                return (
                  <button
                    key={i}
                    className={'row' + (playing ? ' active' : '') + (p.out ? ' out' : '')}
                    style={tokenStyle(i)}
                    onClick={() => open({ portfolio: i })}
                    aria-label={
                      p.name + ' portfolio, cash ' + fmt(p.cash) + ', net worth ' + fmt(worth(g, i))
                    }
                  >
                    <Avatar seat={i} />
                    <span className="player-details">
                      <strong>
                        {p.name}
                        {p.bot && <Bot aria-label="Bot" />}
                        {p.hold > 0 && !p.out && <small>Held</small>}
                        {playing && <i />}
                      </strong>
                      <span className="cash">
                        {!p.out && <Coin />}
                        {p.out ? 'Bankrupt' : fmt(p.cash)}
                      </span>
                    </span>
                    <span className="totals">
                      <span className="count" title="Properties">
                        <Building2 />
                        {owned(g, i).length}
                      </span>
                      <small>Worth {fmt(worth(g, i))}</small>
                    </span>
                  </button>
                )
              })}
            </div>
            <div className="shortcuts">
              <button onClick={() => open({ portfolio: viewer })}>
                <BriefcaseBusiness />
                Portfolio
              </button>
              <button disabled={!canTrade} onClick={() => open('trade')}>
                <ArrowRightLeft />
                Trade
              </button>
            </div>
          </section>
          <section className="box activity">
            <div className="card-header">
              <HistoryIcon />
              <h2>Game log</h2>
              <button className="icon-btn" onClick={() => open('log')} aria-label="Expand game log">
                <Maximize2 />
              </button>
            </div>
            <div className="feed">
              {!g.rolls && (
                <div className="first">
                  <Zap />
                  <span>
                    <b>{g.players[0].name}</b> {g.players[0].name === 'You' ? 'go' : 'goes'} first. Roll the
                    dice to start.
                  </span>
                </div>
              )}
              <History g={g} />
            </div>
          </section>
          <div className="tools">
            <button onClick={() => open('list')}>
              <List />
              All spaces
            </button>
            <button aria-pressed={fast} onClick={() => setFast(!fast)}>
              <FastForward />
              {fast ? 'Fast bots' : 'Normal speed'}
            </button>
          </div>
        </aside>
      </main>
      {cantSave && (
        <p role="alert" className="notice">
          Browser storage is unavailable. Refreshing will lose this match.
        </p>
      )}
      <footer>Free social game · No real money, stakes or prizes</footer>
      {panel && (
        <Dialog
          key={title}
          title={title}
          close={close}
          back={panels.length > 1 ? () => setPanels((p) => p.slice(0, -1)) : undefined}
        >
          {panel === 'new' && (
            <Setup
              g={g}
              start={(players, mode) => {
                save(fresh(players, mode))
                close()
              }}
            />
          )}
          {panel === 'help' && <Guide g={g} />}
          {panel === 'log' && <History g={g} />}
          {panel === 'list' && <Ledger g={g} open={open} />}
          {panel === 'trade' && <TradeForm g={g} send={send} open={open} />}
          {typeof panel === 'object' &&
            ('portfolio' in panel ? (
              <Ledger g={g} seat={panel.portfolio} open={open} />
            ) : (
              <Property g={g} id={panel.tile} send={send} />
            ))}
        </Dialog>
      )}
    </>
  )
}
