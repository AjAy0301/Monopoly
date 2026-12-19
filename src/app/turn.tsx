import {
  Dices,
  ArrowRight,
  Gavel,
  Trophy,
  Building2,
  Tickets,
  CircleDollarSign,
  Handshake,
} from 'lucide-react'
import {
  actor,
  fmt,
  liquidations,
  minimum,
  modes,
  tiles,
  worth,
  type Action,
  type Game,
} from '../game/game.ts'
import { decks } from '../game/cards.ts'
import { Avatar, Dice } from './board'
import type { ReactNode } from 'react'

export type Panel = 'new' | 'help' | 'log' | 'trade' | 'list' | { portfolio: number } | { tile: number }
export type Controls = { g: Game; send: (a: Action) => void; open: (m: Panel) => void }

function Decision({
  label,
  title,
  note,
  children,
}: {
  label: string
  title: string
  note?: string
  children: ReactNode
}) {
  return (
    <div className="stage-content">
      <span className="stage-eyebrow">{label}</span>
      <h2>{title}</h2>
      {note && <p>{note}</p>}
      <div className="action-grid">{children}</div>
    </div>
  )
}

export function OfferSummary({ g }: { g: Game }) {
  const o = g.offer!
  const items = (ids: number[], cash: number) =>
    [...ids.map((i) => tiles[i].name), ...(cash ? [fmt(cash) + ' credits'] : [])].join(', ') || 'Nothing'
  return (
    <div className="terms-panel">
      <p>
        <b>{g.players[g.turn].name} gives</b> {items(o.give, o.pay)}
      </p>
      <p>
        <b>{g.players[o.to].name} gives</b> {items(o.take, o.ask)}
      </p>
    </div>
  )
}

export function Turn({ g, send, open }: Controls) {
  const seat = actor(g),
    p = g.players[seat],
    active = g.players[g.turn],
    tile = tiles[active.pos]
  const sum = g.dice[0] + g.dice[1]
  const title = p.name === 'You' ? 'Your turn' : p.name + '’s turn'
  const label =
    'Round ' + String(g.round).padStart(2, '0') + ' / ' + String(modes[g.mode].limit).padStart(2, '0')
  if (g.phase === 'won')
    return (
      <div className="stage-content win-screen">
        <Trophy size={48} className="win-icon" />
        <h2>{g.players[g.winner].name === 'You' ? 'You win!' : g.players[g.winner].name + ' wins!'}</h2>
        <p>
          {fmt(worth(g, g.winner))} net worth · Round {g.round}
        </p>
        <div className="results-panel">
          {g.players
            .map((q, i) => ({ name: q.name, total: worth(g, i), out: q.out }))
            .sort((a, b) => b.total - a.total)
            .map((q) => (
              <div key={q.name}>
                <span>{q.name}</span>
                <b>{q.out ? 'Bankrupt' : fmt(q.total)}</b>
              </div>
            ))}
        </div>
        <button className="primary-btn" onClick={() => open('new')}>
          Play again
        </button>
      </div>
    )
  if (p.bot)
    return (
      <div className="stage-ready bot-stage">
        <span className="stage-eyebrow">{label}</span>
        <h1>{title}</h1>
        {g.phase === 'roll' ? <Avatar seat={seat} /> : <Dice g={g} />}
        <div className="status-pill">
          {g.phase === 'auction'
            ? 'Considering a bid'
            : g.phase === 'trade'
              ? 'Reviewing the offer'
              : g.phase === 'roll'
                ? 'Rolling dice'
                : tile.name}
          <i />
        </div>
      </div>
    )
  switch (g.phase) {
    case 'roll':
      if (p.hold)
        return (
          <Decision
            label={title + ' · Attempt ' + p.hold + '/3'}
            title="Compliance Hold"
            note={
              'Roll doubles to leave. ' +
              (p.hold === 3 ? 'Another miss costs 5,000, then you move.' : 'Or pay 5,000 before rolling.')
            }
          >
            <button className="primary-btn" onClick={() => send({ type: 'roll' })}>
              <Dices />
              Try doubles
            </button>
            {p.pass ? (
              <button className="secondary-btn" onClick={() => send({ type: 'free' })}>
                Use pass
              </button>
            ) : (
              <button className="secondary-btn" disabled={p.cash < 5000} onClick={() => send({ type: 'payFee' })}>
                Pay 5,000
              </button>
            )}
          </Decision>
        )
      return (
        <div className="stage-ready">
          <span className="stage-eyebrow">{label}</span>
          <h1>{title}</h1>
          <Dice g={g} />
          <button className="primary-btn roll-btn" onClick={() => send({ type: 'roll' })}>
            <Dices />
            {g.doubles ? 'Roll again' : 'Roll dice'}
          </button>
        </div>
      )
    case 'buy': {
      const base = tile.rents?.[0] ?? (tile.type === 'Utility' ? sum * 400 : 1000)
      return (
        <Decision
          label={p.name + ' · Rolled ' + sum}
          title={tile.name}
          note={
            (tile.type === 'Property' ? tile.group.slice(2) : tile.type) +
            ' · ' +
            (tile.type === 'Utility' ? 'Rent 400 × roll' : 'Base rent ' + fmt(base))
          }
        >
          <button className="primary-btn" disabled={p.cash < g.price} onClick={() => send({ type: 'buy' })}>
            <Building2 />
            Buy {fmt(g.price)}
          </button>
          <button className="secondary-btn" onClick={() => send({ type: 'decline' })}>
            <Gavel />
            Auction
          </button>
          <button className="tertiary-btn" onClick={() => open({ tile: tile.id })}>
            View details
          </button>
        </Decision>
      )
    }
    case 'auction': {
      const a = g.auction!,
        min = minimum(g)
      return (
        <Decision
          label={'Auction · ' + p.name + ' to bid'}
          title={tile.name}
          note={
            (a.leader < 0 ? 'No bids yet' : g.players[a.leader].name + ' leads at ' + fmt(a.bid)) +
            ' · Cash ' +
            fmt(p.cash)
          }
        >
          <button className="primary-btn" disabled={min > p.cash} onClick={() => send({ type: 'bid', amount: min })}>
            Bid {fmt(min)}
          </button>
          <button className="secondary-btn" disabled={min + 2000 > p.cash} onClick={() => send({ type: 'bid', amount: min + 2000 })}>
            Bid {fmt(min + 2000)}
          </button>
          <button className="tertiary-btn" onClick={() => send({ type: 'pass' })}>Pass</button>
        </Decision>
      )
    }
    case 'tax':
      return (
        <Decision
          label={p.name + ' · Rolled ' + sum}
          title="GST assessment"
          note="Choose a flat payment or 10% of net worth."
        >
          <button className="primary-btn" onClick={() => send({ type: 'tax', flat: false })}>
            10% · {fmt(Math.round(worth(g, seat) / 10))}
          </button>
          <button className="secondary-btn" onClick={() => send({ type: 'tax', flat: true })}>Flat 20,000</button>
        </Decision>
      )
    case 'debt': {
      const debt = g.payments[0],
        choices = liquidations(g)
      return (
        <Decision
          label={p.name + ' · Cash ' + fmt(p.cash)}
          title={fmt(debt.sum) + ' due for ' + debt.reason}
          note={
            choices.length
              ? 'Sell development or mortgage an asset to raise ' + fmt(debt.sum - p.cash) + '.'
              : 'No more assets can be liquidated. Your remaining holdings go to the creditor.'
          }
        >
          {choices.length ? (
            <button className="primary-btn" onClick={() => open({ portfolio: seat })}>
              Raise cash
            </button>
          ) : (
            <button className="primary-btn" onClick={() => send({ type: 'resign' })}>
              Declare bankruptcy
            </button>
          )}
        </Decision>
      )
    }
    case 'card': {
      const { deck, id } = g.card!
      return (
        <Decision
          label={p.name + ' · Rolled ' + sum}
          title={deck ? 'Market Move' : 'Boardroom'}
          note={decks[deck][id].text}
        >
          <button className="primary-btn" onClick={() => send({ type: 'card' })}>
            <Tickets />
            Resolve card
          </button>
        </Decision>
      )
    }
    case 'trade':
      return (
        <Decision label={'Offer from ' + active.name} title={p.name + ', trade?'}>
          <OfferSummary g={g} />
          <button className="primary-btn" onClick={() => send({ type: 'accept' })}>
            <Handshake />
            Accept
          </button>
          <button className="secondary-btn" onClick={() => send({ type: 'reject' })}>Decline</button>
        </Decision>
      )
    case 'end': {
      const d = g.deeds[tile.id]
      const info = g.log[0]
      const result =
        info.kind === 'dice'
          ? d.owner === seat
            ? 'You own this space.'
            : d.pledged
              ? 'Mortgaged. No rent due.'
              : tile.id === 10
                ? 'Just visiting.'
                : 'No payment due.'
          : (info.who !== -1 ? g.players[info.who].name + ' ' : '') + info.message
      return (
        <Decision
          label={p.name + ' · Rolled ' + sum + (g.doubles ? ' · Doubles' : '')}
          title={tile.name}
          note={result}
        >
          <button className="primary-btn" onClick={() => send({ type: 'end' })}>
            {g.doubles ? 'Continue' : 'End turn'}
            <ArrowRight />
          </button>
          {d.owner === seat && tile.build && (
            <button className="tertiary-btn" onClick={() => open({ tile: tile.id })}>
              <CircleDollarSign />
              Manage
            </button>
          )}
        </Decision>
      )
    }
  }
}
