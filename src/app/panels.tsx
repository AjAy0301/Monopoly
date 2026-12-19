import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowRight,
  ArrowLeft,
  ChevronRight,
  X,
  Dices,
  Handshake,
  Trophy,
  Landmark,
  Tickets,
  Flag,
  Building2,
  Coins,
  Gavel,
} from 'lucide-react'
import {
  actor,
  charge,
  cost,
  fmt,
  levels,
  modes,
  offerValue,
  options,
  owned,
  proceeds,
  tiles,
  tradable,
  validOffer,
  worth,
  type Game,
  type Mode,
  type Seat,
} from '../game/game.ts'
import { Avatar, tint } from './board'
import type { Controls, Panel } from './turn'

export function Dialog({
  title,
  back,
  close,
  children,
}: {
  title: string
  back?: () => void
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="glass-card">
        <div className="card-header">
          {back && (
            <button className="icon" aria-label="Back" onClick={back}>
              <ArrowLeft />
            </button>
          )}
          <h2>{title}</h2>
          <button className="icon" onClick={close} aria-label="Close">
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export const defaultSeats: Seat[] = [
  { name: 'You', bot: false },
  { name: 'Arjun', bot: true },
  { name: 'Meera', bot: true },
  { name: 'Kabir', bot: true },
]
export function Setup({ g, start }: { g: Game; start: (players: Seat[], mode: Mode) => void }) {
  const [seats, setSeats] = useState(
    defaultSeats.map((p, i) => (g.players[i] ? { name: g.players[i].name, bot: g.players[i].bot } : p)),
  )
  const [count, setCount] = useState(g.players.length)
  const [mode, setMode] = useState(g.mode)
  const selected = seats.slice(0, count).map((p) => ({ ...p, name: p.name.trim() }))
  const valid =
    selected.every((p) => p.name) && new Set(selected.map((p) => p.name.toLowerCase())).size === count
  function update(i: number, changes: Partial<Seat>) {
    setSeats(seats.map((p, j) => (i === j ? { ...p, ...changes } : p)))
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (valid) start(selected, mode)
      }}
    >
      <p>Play against bots or pass this device between friends.</p>
      <h3>Game mode</h3>
      <div className="segment-grid">
        {(Object.keys(modes) as Mode[]).map((m) => (
          <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>
            {modes[m].name}
          </button>
        ))}
      </div>
      <p className="mode-hint">
        {modes[mode].goal} · {modes[mode].limit} rounds max · {fmt(modes[mode].start)} starting credits
      </p>
      <h3>Players</h3>
      <div className="segment-grid">
        {[2, 3, 4].map((i) => (
          <button key={i} type="button" aria-pressed={i === count} onClick={() => setCount(i)}>
            {i} players
          </button>
        ))}
      </div>
      {seats.slice(0, count).map((p, i) => (
        <div className="player-row" key={i}>
          <Avatar seat={i} />
          <input
            aria-label={'Player ' + (i + 1) + ' name'}
            maxLength={12}
            value={p.name}
            onChange={(e) => update(i, { name: e.target.value })}
          />
          {i === 0 ? (
            <span>Human</span>
          ) : (
            <select
              aria-label={'Player ' + (i + 1) + ' control'}
              value={p.bot ? 'Bot' : 'Human'}
              onChange={(e) => update(i, { bot: e.target.value === 'Bot' })}
            >
              <option>Human</option>
              <option>Bot</option>
            </select>
          )}
        </div>
      ))}
      {!valid ? (
        <p>Give each player a different name.</p>
      ) : (
        g.rolls > 0 && g.phase !== 'won' && <p>Starting over will replace this saved match.</p>
      )}
      <button className="primary-btn wide-btn" disabled={!valid}>
        Start game <ArrowRight />
      </button>
    </form>
  )
}

export function Ledger({ g, open, seat }: { g: Game; open: (p: Panel) => void; seat?: number }) {
  const assets = seat === undefined ? tiles : owned(g, seat)
  const groups = Array.from(new Set(assets.map((t) => t.group))).sort()
  const p = seat === undefined ? null : g.players[seat]
  return (
    <>
      {seat !== undefined && p && (
        <>
          <div className="balance">
            <div>
              Cash<strong>{fmt(p.cash)}</strong>
            </div>
            <div>
              Net worth<strong>{fmt(worth(g, seat))}</strong>
            </div>
            <div>
              Properties<strong>{assets.length}</strong>
            </div>
          </div>
          {p.pass && <p>Free release pass held</p>}
          {p.slowUntil > g.round && <p>Half rent on Tech Corridors until round {p.slowUntil}</p>}
          {g.phase === 'debt' && seat === actor(g) ? (
            <p>
              Raise {fmt(g.payments[0].sum - p.cash)} more. Select a property to sell development or mortgage
              it.
            </p>
          ) : (
            <p>
              {assets.length
                ? 'Select a property for rents, upgrades and mortgages.'
                : 'Land on an available property to buy it or take it to auction.'}
            </p>
          )}
        </>
      )}
      {groups.map((group) => (
        <section key={group}>
          <h3>{group === '—' ? 'Events & special spaces' : group.replace(/^\d /, '')}</h3>
          {assets
            .filter((t) => t.group === group)
            .map((t) => {
              const d = g.deeds[t.id]
              return (
                <button className="ledger-item" key={t.id} onClick={() => open({ tile: t.id })}>
                  <i style={{ backgroundColor: tint(t.id) }} />
                  <span>
                    {t.name}
                    <small>
                      {d.owner >= 0
                        ? g.players[d.owner].name +
                          ' · ' +
                          (d.pledged
                            ? 'Mortgaged'
                            : (d.level ? levels[d.level] + ' · ' : '') +
                              'Rent ' +
                              fmt(charge(g, t.id, g.dice[0] + g.dice[1])))
                        : t.price
                          ? 'Available'
                          : t.type}
                    </small>
                  </span>
                  {t.price > 0 && <b>{fmt(t.price)}</b>}
                  <ChevronRight size={16} />
                </button>
              )
            })}
        </section>
      ))}
    </>
  )
}
const special: Record<number, string> = {
  0: 'Collect the Market Open reward each time you reach or pass here.',
  4: 'Pay 20,000 or 10% of net worth, whichever you prefer.',
  10: 'Just visiting unless sent here. Roll doubles, pay 5,000 or use a release pass. After three misses pay 5,000 and move.',
  20: 'Take a break. No fees here.',
  30: 'Move directly to Compliance Hold. Your turn ends, even on doubles.',
  38: 'Pay a corporate surcharge of 10,000.',
}
export function Property({ g, id, send }: { g: Game; id: number; send: Controls['send'] }) {
  const t = tiles[id],
    d = g.deeds[id],
    roll = g.dice[0] + g.dice[1]
  const set = tiles.filter((s) => s.group === t.group)
  const ops = options(g, id)
  const names = { build: 'Develop', sell: 'Sell level', mortgage: 'Mortgage', release: 'Lift mortgage' }
  return (
    <div className="glass-card property-detail">
      <span className="property-tag" style={{ color: tint(id) }}>
        {t.group === '—' ? t.type : t.group.replace(/^\d /, ' ')} · Space {id + 1}
      </span>
      <h2>{t.name}</h2>
      {g.players.map(
        (p, i) =>
          p.pos === id &&
          !p.out && (
            <small className="present" key={i}>
              <Avatar seat={i} />
              {p.name}
            </small>
          ),
      )}
      {t.price === 0 ? (
        <p>
          {special[id] ??
            (t.type === 'Card: Opportunity'
              ? 'Draw a Boardroom card for a business opportunity.'
              : 'Draw a Market Move card and resolve the market change.')}
        </p>
      ) : (
        <>
          <div className="balance">
            <div>
              Price<strong>{fmt(t.price)}</strong>
            </div>
            <div>
              Owner<strong>{d.owner < 0 ? 'Available' : g.players[d.owner].name}</strong>
            </div>
            <div>
              Rent now<strong>{fmt(charge(g, id, roll))}</strong>
            </div>
          </div>
          {d.pledged && <p>Mortgaged. No rent is due here.</p>}
          {t.rents ? (
            <>
              <h3>Rent schedule</h3>
              {t.rents.map((r, i) => (
                <div className="rate-row" key={i}>
                  <span>
                    {levels[i]} {d.owner >= 0 && d.level === i ? '· Current' : ''}
                  </span>
                  <strong>{fmt(r)}</strong>
                </div>
              ))}
              <p>
                Empty plots earn double rent in a complete group. Develop all plots evenly for{' '}
                {fmt(cost(g, id))} per level. Sell a level for {fmt(proceeds(g, id, 'sell'))}.
              </p>
            </>
          ) : (
            <p>
              {t.type === 'Utility'
                ? 'Rent is 400 × the roll, or 1,000 × with both utilities.'
                : 'Rent for owning 1, 2, 3 or 4 transport spaces is 1,000, 2,000, 4,000 or 8,000.'}
            </p>
          )}
          <p>
            Mortgage for {fmt(t.mortgage!)} · Lift for {fmt(t.release!)}
          </p>
          <h3>Group ownership</h3>
          {set.map((s) => (
            <div className="rate-row" key={s.id}>
              <span>{s.name}</span>
              <b>
                {g.players[g.deeds[s.id].owner]?.name ?? '—'}{' '}
                {g.deeds[s.id].level ? '· L' + g.deeds[s.id].level : ''}
              </b>
            </div>
          ))}
          {d.owner === actor(g) && !g.players[d.owner].bot && (
            <div className="action-grid">
              {ops.map((op) => (
                <button
                  key={op}
                  className={op === 'build' ? 'primary-btn' : 'secondary-btn'}
                  onClick={() => send({ type: 'manage', id, op })}
                >
                  {names[op]} · {fmt(Math.abs(proceeds(g, id, op)))}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

export function TradeForm({ g, send }: Controls) {
  const others = g.players.map((_, i) => i).filter((i) => !g.players[i].out && i !== g.turn)
  const [to, setTo] = useState(others[0])
  const [ids, setIds] = useState<number[]>([])
  const [pay, setPay] = useState(0),
    [ask, setAsk] = useState(0)
  const give = ids.filter((i) => g.deeds[i].owner === g.turn),
    take = ids.filter((i) => g.deeds[i].owner === to)
  const offer = { to, give, take, pay, ask }
  const delta = offerValue(take, ask) - offerValue(give, pay)
  return (
    <>
      <label>
        Trade with{' '}
        <select
          value={to}
          onChange={(e) => {
            setTo(Number(e.target.value))
            setIds([])
            setAsk(0)
          }}
        >
          {others.map((i) => (
            <option key={i} value={i}>
              {g.players[i].name}
              {g.players[i].bot ? ' · Bot' : ''}
            </option>
          ))}
        </select>
      </label>
      <p>Include at least one property. Clear mortgages and sell group development before trading.</p>
      <div className="trade-exchange">
        {[g.turn, to].map((seat, k) => (
          <div key={seat}>
            <h3>{g.players[seat].name} gives</h3>
            <label>
              Credits
              <input
                type="number"
                min={0}
                max={g.players[seat].cash}
                value={(k ? ask : pay) || ''}
                placeholder="0"
                onChange={(e) => (k ? setAsk : setPay)(Number(e.target.value))}
              />
            </label>
            {tradable(g, seat).map((t) => (
              <label key={t.id} className="asset-label">
                <input
                  type="checkbox"
                  checked={ids.includes(t.id)}
                  onChange={(e) =>
                    setIds(e.target.checked ? [...ids, t.id] : ids.filter((id) => id !== t.id))
                  }
                />
                <span>
                  {t.name}
                  <small>{fmt(t.price)}</small>
                </span>
              </label>
            ))}
          </div>
        ))}
      </div>
      <p>
        {g.players[g.turn].name} · Net value {delta > 0 ? '+' : ''}
        {fmt(delta)}
      </p>
      {g.players[to].bot && <p>Bots expect at least 10% above the value they give up.</p>}
      <button
        className="primary-btn wide-btn"
        disabled={!validOffer(g, offer)}
        onClick={() => send({ type: 'offer', offer })}
      >
        Send offer
      </button>
    </>
  )
}

const symbols = {
  dice: Dices,
  trade: Handshake,
  win: Trophy,
  out: Landmark,
  card: Tickets,
  start: Flag,
  buy: Building2,
  money: Coins,
  hold: Gavel,
}
export function History({ g }: { g: Game }) {
  return (
    <div className="history-list">
      {g.log.map(({ kind, who, message }, i) => {
        const Icon = symbols[kind]
        return (
          <div key={i}>
            <Icon />
            <span>
              {who >= 0 && <b>{g.players[who].name} </b>}
              {message}
            </span>
          </div>
        )
      })}
    </div>
  )
}
export function Guide({ g }: { g: Game }) {
  return (
    <>
      <h3>{modes[g.mode].name}</h3>
      <p>
        {modes[g.mode].goal}. The last player still solvent always wins. After {modes[g.mode].limit} rounds,
        highest net worth wins. Ties go to higher cash, then earlier seat.
      </p>
      <h3>Roll and buy</h3>
      <p>
        Move from Market Open along the bottom to the right. Passing it earns {fmt(modes[g.mode].reward)}{' '}
        credits. Doubles give another roll. Three in a row send you to Compliance Hold.
      </p>
      <p>
        Buy an available plot or start an auction. Even the player who declined can bid. Passing withdraws you
        from that auction.
      </p>
      <h3>Grow your net worth</h3>
      <p>
        Net worth adds cash, plot prices and total development costs. Mortgaged plots count at half price and
        earn no rent.
      </p>
      <p>
        Open Portfolio and select a property to build, sell or mortgage. Own a full group for double base
        rent. Build evenly and clear all group mortgages first. Negotiate with Trade before rolling or ending
        a turn.
      </p>
      <h3>Play locally</h3>
      <p>
        New game lets you add friends on the same device. Watch the active name when passing between players.
        The latest match saves in this browser. Opening a panel pauses bots.
      </p>
      <p>Vyapaar Empire is a free social game. No real money, stakes or prizes.</p>
    </>
  )
}
