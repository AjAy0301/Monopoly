import {
  ArrowRight,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  Coffee,
  FileSearch,
  Gavel,
  Landmark,
  Plane,
  ReceiptText,
  Router,
  Ship,
  TrainFront,
  Truck,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { actor, charge, fmt, levels, tiles, type Game } from '../game/game.ts'
import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'

export const colors = ['#2bd5bc', '#ba8aff', '#ff776e', '#ffca49']
const shades = ['', '#42ceb7', '#ffab52', '#b28cfc', '#51bcf7', '#f485ac', '#5fdc83', '#fe785e', '#e6be56']
const special: Partial<Record<number, [LucideIcon, string, string]>> = {
  0: [ArrowRight, 'Market Open', '#35e2b6'],
  2: [BriefcaseBusiness, 'Boardroom', '#ffc957'],
  4: [ReceiptText, 'GST', '#ff8c84'],
  5: [Plane, 'Air Cargo', '#98d3ff'],
  7: [ChartNoAxesCombined, 'Market Move', '#c8a1ff'],
  10: [Gavel, 'Hold', '#ff9773'],
  12: [Zap, 'Power Grid', '#ffe083'],
  15: [TrainFront, 'Metro Rail', '#98d3ff'],
  20: [Coffee, 'Festive Break', '#5fe4ce'],
  25: [Truck, 'Highway', '#98d3ff'],
  28: [Router, 'Fibre Net', '#ffe083'],
  30: [FileSearch, 'Audit Notice', '#ff897e'],
  35: [Ship, 'Port', '#98d3ff'],
  38: [Landmark, 'Surcharge', '#ff8c84'],
}
special[17] = special[33] = special[2]
special[22] = special[36] = special[7]
const labels: Record<number, string> = {
  18: 'Vizag',
  32: 'Worli',
  34: 'Nariman Pt.',
  37: 'New Delhi',
  39: 'BKC',
}
export const tint = (id: number) => special[id]?.[2] ?? shades[Number(tiles[id].group[0])]
export const tokenStyle = (seat: number) => ({ '--player': colors[seat], '--player-color': colors[seat] } as CSSProperties)

export function Avatar({ seat }: { seat: number }) {
  const initials = ['Y', 'A', 'M', 'K']
  return (
    <div
      className="player-avatar"
      style={{
        borderColor: colors[seat],
        background: `linear-gradient(135deg, ${colors[seat]}44, ${colors[seat]}22)`,
      }}
    >
      {initials[seat]}
    </div>
  )
}

export function Coin() {
  return <i className="coin" aria-hidden="true" />
}

export function Dice({ g }: { g: Game }) {
  const pips = [[], [5], [1, 9], [1, 5, 9], [1, 3, 7, 9], [1, 3, 5, 7, 9], [1, 3, 4, 6, 7, 9]]
  return (
    <div className="dice-container" key={g.rolls} role="img" aria-label={g.rolls ? 'Rolled ' + g.dice.join(' and ') : 'Two dice'}>
      {g.dice.map((n, i) => (
        <div className={'die' + (g.rolls ? ' rolling' : '')} key={i}>
          {pips[n].map((k) => (
            <span key={k} className="die-pip" style={{ gridArea: Math.ceil(k / 3) + ' / ' + (((k - 1) % 3) + 1) }} />
          ))}
        </div>
      ))}
    </div>
  )
}

export function Board({ g, inspect, children, fast }: { g: Game; inspect: (id: number) => void; children: ReactNode; fast: boolean }) {
  const boardRef = useRef<HTMLElement>(null)
  const previous = useRef(g)
  useLayoutEffect(() => {
    const from = previous.current
    previous.current = g
    const start = from.players[g.turn]?.pos
    const current = g.players[g.turn]
    if (
      !boardRef.current ||
      fast ||
      from.turn !== g.turn ||
      start === current.pos ||
      !g.rolls ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return
    const token = boardRef.current.querySelector<HTMLElement>('[data-token="' + g.turn + '"]')
    if (!token) return
    const cells = boardRef.current.querySelectorAll<HTMLElement>('.tile')
    const target = cells[current.pos].getBoundingClientRect()
    const distance = (current.pos - start + tiles.length) % tiles.length
    const steps = current.hold || distance > 12 ? 1 : distance
    const frames = Array.from({ length: steps }, (_, i) => {
      const box = cells[(start + i) % tiles.length].getBoundingClientRect()
      const x = box.left - target.left + (box.width - target.width) / 2
      const y = box.top - target.top + (box.height - target.height) / 2
      return { transform: 'translate(' + x + 'px,' + y + 'px) scale(1.3)' }
    })
    frames.push({ transform: 'translate(0px,0px) scale(1)' })
    const animation = token.animate(frames, {
      duration: Math.min(620, 200 + steps * 46),
      easing: 'ease-in-out',
    })
    return () => animation.cancel()
  }, [g, fast])

  return (
    <div className="board-wrap">
      <section ref={boardRef} className="board" aria-label="Metro India board">
        {tiles.map(({ id, name, price, group }) => {
          const [row, column] =
            id < 10 ? [11, 1 + id] : id < 20 ? [21 - id, 11] : id < 30 ? [1, 31 - id] : [id - 29, 1]
          const [Icon, title] = special[id] ?? []
          const { owner, level, pledged } = g.deeds[id]
          const label = title ?? labels[id] ?? name.split(' — ')[0]
          const position = g.players.flatMap((p, i) => (p.pos === id && !p.out ? [i] : []))
          const edge = id < 10 ? 'bottom' : id < 20 ? 'right' : id < 30 ? 'top' : 'left'
          const isCorner = id % 10 === 0
          const isHere = position.includes(actor(g))
          const shortName = label.length > 10 ? label.slice(0, 9) + '…' : label

          return (
            <button
              key={id}
              type="button"
              aria-label={name + ' ' + (owner >= 0 ? (pledged ? 'mortgaged' : levels[level] + ', rent ' + fmt(charge(g, id, g.dice[0] + g.dice[1]))) : price ? 'Available for ' + fmt(price) : '')}
              title={name + ' ' + (owner >= 0 ? g.players[owner].name + (pledged ? ' mortgaged' : ' L' + level) : price ? fmt(price) : '')}
              onClick={() => inspect(id)}
              style={
                {
                  gridRow: row,
                  gridColumn: column,
                  '--tint': tint(id),
                  '--owner': colors[owner],
                } as CSSProperties
              }
              className={[
                'tile',
                edge,
                Icon ? 'special' : 'plot',
                isCorner ? 'corner' : '',
                position.length ? 'occupied' : '',
                owner >= 0 ? 'claimed' : '',
                isHere ? 'here' : '',
              ].join(' ')}
            >
              {Icon ? <Icon className="tile-icon" /> : <span className="band" />}
              <strong>{shortName}</strong>
              {!Icon && (
                <small>
                  {owner === -1 && price > 0 ? (
                    <>
                      <span className="price-tag">{fmt(price)}</span>
                    </>
                  ) : owner >= 0 ? (
                    <span className="owner-badge">{g.players[owner].name[0]}</span>
                  ) : null}
                </small>
              )}
              <span className="mini">
                <span className="mini-label">
                  {shortName}
                  {!Icon && price > 0 && <em>{price >= 1000 ? (price / 1000) + 'k' : price}</em>}
                </span>
              </span>
              {!!position.length && (
                <div className="tokens-row">
                  {position.map((i) => (
                    <div key={i} data-token={i} className="token" style={{ '--player-color': colors[i] } as CSSProperties} title={g.players[i].name}>
                      {g.players[i].name[0]}
                    </div>
                  ))}
                </div>
              )}
            </button>
          )
        })}
        <div className="stage">{children}</div>
      </section>
    </div>
  )
}
