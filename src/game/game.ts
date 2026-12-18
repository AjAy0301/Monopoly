import { board } from './board.ts'
import { move, rent } from './rules.ts'
import { decks } from './cards.ts'

export const tiles = board.spaces
export const fmt = (amount: number) => amount.toLocaleString('en-IN')
export const levels = ['Empty Plot', 'Local Branch', 'Regional Office', 'Corporate HQ', 'Global Headquarters']
export const modes = {
  quick: {
    name: 'Quick Game',
    limit: 40,
    start: 200000,
    reward: 30000,
    build: 0.75,
    goal: 'First to 4,00,000 net worth',
  },
  sprint: {
    name: 'Sprint',
    limit: 8,
    start: board.startCash,
    reward: board.passReward,
    build: 1,
    goal: 'Highest net worth after 8 rounds',
  },
  classic: {
    name: 'Classic',
    limit: 60,
    start: board.startCash,
    reward: board.passReward,
    build: 1,
    goal: 'Last solvent player',
  },
}
export type Mode = keyof typeof modes
export type Seat = { name: string; bot: boolean }
type Player = Seat & {
  cash: number
  pos: number
  hold: number
  pass: boolean
  out: boolean
  slowUntil: number
}
type Deed = { owner: number; level: number; pledged: boolean }
type Auction = { leader: number; bid: number; bidder: number; passed: number[] }
export type Offer = { to: number; give: number[]; take: number[]; pay: number; ask: number }
type Payment = { from: number; to: number; sum: number; reason: string }
type Kind = 'start' | 'dice' | 'buy' | 'money' | 'card' | 'out' | 'win' | 'trade' | 'hold'
export type Game = {
  players: Player[]
  deeds: Deed[]
  mode: Mode
  round: number
  turn: number
  phase: 'roll' | 'buy' | 'tax' | 'card' | 'auction' | 'trade' | 'debt' | 'end' | 'won'
  dice: [number, number]
  doubles: number
  rolls: number
  price: number
  seed: number
  piles: number[][]
  card: { deck: number; id: number } | null
  auction: Auction | null
  offer: Offer | null
  payments: Payment[]
  afterFee: boolean
  resume?: 'end' | 'roll'
  winner: number
  log: { who: number; kind: Kind; message: string }[]
}
export type Management = 'build' | 'sell' | 'mortgage' | 'release'
export type Action =
  | {
      type:
        | 'roll'
        | 'free'
        | 'payFee'
        | 'end'
        | 'buy'
        | 'decline'
        | 'card'
        | 'pass'
        | 'resign'
        | 'accept'
        | 'reject'
    }
  | { type: 'tax'; flat: boolean }
  | { type: 'bid'; amount: number }
  | { type: 'offer'; offer: Offer }
  | { type: 'manage'; op: Management; id: number }

export function newGame(seats: Seat[], mode: Mode, seed: number): Game {
  if (seats.length < 2 || seats.length > 4 || seats.some((p) => !p.name.trim()))
    throw Error('Choose 2–4 players')
  return {
    players: seats.map((p) => ({
      ...p,
      cash: modes[mode].start,
      pos: 0,
      hold: 0,
      pass: false,
      out: false,
      slowUntil: 0,
    })),
    deeds: tiles.map(() => ({ owner: -1, level: 0, pledged: false })),
    mode,
    round: 1,
    turn: 0,
    phase: 'roll',
    dice: [5, 3],
    doubles: 0,
    rolls: 0,
    price: 0,
    seed: seed >>> 0,
    piles: [[], []],
    card: null,
    auction: null,
    offer: null,
    payments: [],
    afterFee: false,
    winner: -1,
    log: [
      {
        who: -1,
        kind: 'start',
        message: 'Metro India opened. Each player received ' + fmt(modes[mode].start) + ' credits.',
      },
    ],
  }
}
export const owned = (g: Game, seat: number) => tiles.filter((t) => g.deeds[t.id].owner === seat)
const group = (id: number) => tiles.filter((t) => t.group === tiles[id].group)
export const cost = (g: Game, id: number) => Math.round((tiles[id].build ?? 0) * modes[g.mode].build)
export function worth(g: Game, seat: number) {
  return owned(g, seat).reduce((sum, t) => {
    const d = g.deeds[t.id]
    return sum + (d.pledged ? t.mortgage! : t.price) + cost(g, t.id) * d.level
  }, g.players[seat].cash)
}
export function charge(g: Game, id: number, roll: number) {
  const { owner, level, pledged } = g.deeds[id]
  if (owner < 0) return 0
  const due = rent(
    board,
    id,
    owned(g, owner).map((t) => t.id),
    roll,
    level,
    pledged,
  )
  return tiles[id].group.startsWith('5 ') && g.players[owner].slowUntil > g.round ? due / 2 : due
}
export function actor(g: Game) {
  return g.auction?.bidder ?? g.offer?.to ?? g.payments[0]?.from ?? g.turn
}
const living = (g: Game) => g.players.map((_, i) => i).filter((i) => !g.players[i].out)
function log(g: Game, kind: Kind, message: string, who = g.turn) {
  g.log.unshift({ kind, message, who })
  g.log.length = Math.min(g.log.length, 80)
}
function win(g: Game, seat: number) {
  g.phase = 'won'
  g.winner = seat
  g.offer = g.auction = null
  g.card = null
  log(g, 'win', 'won with ' + fmt(worth(g, seat)) + ' net worth.', seat)
}
function advance(g: Game) {
  const next = living(g).find((i) => i > g.turn)
  if (next === undefined) {
    if (g.round >= modes[g.mode].limit) {
      const ranked = living(g).sort(
        (a, b) => worth(g, b) - worth(g, a) || g.players[b].cash - g.players[a].cash,
      )
      return win(g, ranked[0])
    }
    g.round++
  }
  g.turn = next ?? living(g)[0]
  g.phase = 'roll'
  g.doubles = 0
}

// Use the saved seed for local play so restoring or replaying a turn cannot reroll it.
function random(g: Game, count: number) {
  g.seed = (Math.imul(1664525, g.seed) + 1013904223) >>> 0
  return Math.floor((g.seed / 4294967296) * count)
}
function draw(g: Game, deck: number) {
  const pile = g.piles[deck]
  if (!pile.length) {
    decks[deck].forEach((c, i) => {
      if (c.kind !== 'pass' || !g.players.some((p) => p.pass)) pile.push(i)
    })
  }
  const [id] = pile.splice(random(g, pile.length), 1)
  g.card = { deck, id }
  g.phase = 'card'
  log(g, 'card', decks[deck][id].text)
}
function owe(g: Game, sum: number, reason: string, to = -1, from = g.turn) {
  if (sum > 0) g.payments.push({ sum, to, from, reason })
}
function credit(g: Game, amount: number, reason: string) {
  g.players[g.turn].cash += amount
  log(g, 'money', 'collected ' + fmt(amount) + ' for ' + reason + '.')
}
function hold(g: Game) {
  const p = g.players[g.turn]
  p.pos = 10
  p.hold = 1
  g.doubles = 0
  log(g, 'hold', 'entered Compliance Hold.')
}
function land(g: Game) {
  const p = g.players[g.turn],
    tile = tiles[p.pos],
    d = g.deeds[p.pos]
  g.phase = 'end'
  if (tile.price) {
    if (d.owner === -1) {
      g.price = tile.price
      g.phase = 'buy'
    } else if (d.owner !== g.turn) {
      owe(g, charge(g, p.pos, g.dice[0] + g.dice[1]), 'rent', d.owner)
    }
  } else if (tile.type.startsWith('Card:')) draw(g, tile.type === 'Card: Opportunity' ? 0 : 1)
  else if (tile.type === 'Go to jail') hold(g)
  else if (tile.type === 'Tax') {
    if (p.pos === 4) g.phase = 'tax'
    else owe(g, 10000, 'surcharge')
  }
}
function travel(g: Game, destination: number) {
  const p = g.players[g.turn]
  if (destination < p.pos) credit(g, modes[g.mode].reward, 'Market Open')
  p.pos = destination
  land(g)
}
function moveDice(g: Game) {
  const p = g.players[g.turn]
  const result = move(board, p.pos, g.dice, g.doubles)
  if (result.held) return hold(g)
  g.doubles = result.doubles
  travel(g, result.position)
}
function roll(g: Game) {
  const p = g.players[g.turn]
  g.dice = [random(g, 6) + 1, random(g, 6) + 1]
  g.rolls++
  g.phase = 'end'
  const sum = g.dice[0] + g.dice[1]
  log(g, 'dice', 'rolled ' + sum + ' (' + g.dice.join(' + ') + ').')
  if (p.hold) {
    if (g.dice[0] === g.dice[1]) {
      p.hold = 0
      moveDice(g)
      g.doubles = 0
    } else if (p.hold === 3) {
      p.hold = 0
      owe(g, 5000, 'mandatory release')
      g.afterFee = true
    } else {
      p.hold++
      log(g, 'hold', 'remains in Compliance Hold.')
    }
  } else moveDice(g)
}
function resolveCard(g: Game) {
  const { deck, id } = g.card!
  const card = decks[deck][id],
    p = g.players[g.turn],
    assets = owned(g, g.turn)
  g.card = null
  g.phase = 'end'
  let value = 0
  switch (card.kind) {
    case 'money':
      value = card.value
      break
    case 'pass':
      p.pass = true
      break
    case 'hold':
      hold(g)
      break
    case 'tech':
      p.slowUntil = g.round + 2
      break
    case 'growth':
      value = Math.min(50000, Math.round(worth(g, g.turn) / 10))
      break
    case 'utility':
      value = card.value * assets.filter((t) => t.type === 'Utility').length
      break
    case 'mortgages':
      value = card.value * assets.filter((t) => g.deeds[t.id].pledged).length
      break
    case 'branches':
      value = 5000 * assets.filter((t) => g.deeds[t.id].level === 1).length
      break
    case 'maintenance':
      for (const t of assets) {
        const level = g.deeds[t.id].level
        if (level) value -= level >= 3 ? 10000 : 4000
      }
      break
    case 'each':
      for (const i of living(g))
        if (i !== g.turn) {
          if (card.value > 0) owe(g, card.value, 'audit', g.turn, i)
          else owe(g, -card.value, 'lost client', i)
        }
      break
    case 'travel':
      travel(g, card.value)
      break
    case 'deal': {
      const plot = [...tiles.slice(p.pos + 1), ...tiles.slice(0, p.pos)].find(
        (t) => t.type === 'Property' && g.deeds[t.id].owner < 0,
      )
      if (plot) {
        travel(g, plot.id)
        g.price = Math.round(plot.price * 0.9)
      } else log(g, 'card', 'found no available plots.')
      break
    }
  }
  if (value > 0) credit(g, value, 'the event')
  else if (value < 0) owe(g, -value, 'the event')
}

export function options(g: Game, id: number): Management[] {
  const d = g.deeds[id],
    seat = actor(g)
  if (!['roll', 'end', 'buy', 'debt'].includes(g.phase) || !d || d.owner !== seat) return []
  const cash = g.players[seat].cash
  if (d.pledged) return g.phase !== 'debt' && cash >= tiles[id].release! ? ['release'] : []
  const set = group(id).map((t) => g.deeds[t.id])
  const max = Math.max(...set.map((s) => s.level))
  const ops: Management[] = []
  if (max === 0) ops.push('mortgage')
  if (max > 0 && d.level === max) ops.push('sell')
  if (
    g.phase !== 'debt' &&
    tiles[id].build &&
    cash >= cost(g, id) &&
    d.level < 4 &&
    set.every((s) => s.owner === seat && !s.pledged && s.level >= d.level)
  )
    ops.push('build')
  return ops
}
export function proceeds(g: Game, id: number, op: Management) {
  return {
    mortgage: tiles[id].mortgage!,
    release: -tiles[id].release!,
    build: -cost(g, id),
    sell: Math.floor(cost(g, id) / 2),
  }[op]
}
function manage(g: Game, id: number, op: Management) {
  if (!options(g, id).includes(op)) throw Error('Unavailable property action')
  const d = g.deeds[id],
    delta = proceeds(g, id, op)
  g.players[d.owner].cash += delta
  if (op === 'build') d.level++
  if (op === 'sell') d.level--
  d.pledged = op === 'mortgage'
  const verb = {
    build: 'developed',
    sell: 'reduced development at',
    mortgage: 'mortgaged',
    release: 'cleared the mortgage on',
  }[op]
  log(g, 'money', verb + ' ' + tiles[id].name + ' (' + (delta > 0 ? '+' : '') + fmt(delta) + ').', d.owner)
}
export const liquidations = (g: Game) => owned(g, actor(g)).filter((t) => options(g, t.id).length > 0)
function bankrupt(g: Game) {
  if (liquidations(g).length) throw Error('Raise cash first')
  const { from, to } = g.payments[0],
    p = g.players[from]
  if (to >= 0) {
    g.players[to].cash += p.cash
    if (p.pass) g.players[to].pass = true
  }
  for (const asset of owned(g, from)) {
    const d = g.deeds[asset.id]
    d.owner = to
    if (to < 0) d.pledged = false
  }
  p.pass = false
  p.cash = 0
  p.out = true
  g.payments = g.payments.filter((s) => s.from !== from && s.to !== from)
  if (from === g.turn) g.afterFee = false
  log(g, 'out', 'went bankrupt.', from)
}

// Obligations are settled in order. A solvent player can never be eliminated by a payment.
function settle(g: Game) {
  while (g.payments.length) {
    const { from, to, sum, reason } = g.payments[0]
    if (g.players[from].cash < sum) {
      g.phase = 'debt'
      return
    }
    g.players[from].cash -= sum
    if (to >= 0) g.players[to].cash += sum
    log(
      g,
      'money',
      'paid ' + fmt(sum) + (to < 0 ? '' : ' to ' + g.players[to].name) + ' for ' + reason + '.',
      from,
    )
    g.payments.shift()
  }
  if (g.phase === 'debt') g.phase = 'end'
  if (g.afterFee) {
    g.afterFee = false
    moveDice(g)
    return settle(g)
  }
  const active = living(g)
  if (active.length === 1) return win(g, active[0])
  if (g.mode === 'quick' && !['debt', 'auction', 'trade'].includes(g.phase)) {
    const leader = active.find((i) => worth(g, i) >= 2 * modes.quick.start)
    if (leader !== undefined) return win(g, leader)
  }
  if (g.players[g.turn].out) advance(g)
}

function purchase(g: Game, buyer: number, price: number) {
  const id = g.players[g.turn].pos
  if (g.deeds[id].owner !== -1 || price > g.players[buyer].cash || !tiles[id].price)
    throw Error('Cannot purchase')
  g.players[buyer].cash -= price
  g.deeds[id].owner = buyer
  log(g, 'buy', 'bought ' + tiles[id].name + ' for ' + fmt(price) + '.', buyer)
  g.phase = 'end'
}
export const minimum = (g: Game) => (g.auction?.bid ?? 0) + 500
function auction(g: Game, amount?: number) {
  const a = g.auction!,
    i = a.bidder
  if (amount !== undefined) {
    if (!Number.isInteger(amount) || amount < minimum(g) || amount > g.players[i].cash)
      throw Error('Invalid bid')
    a.leader = i
    a.bid = amount
    log(g, 'buy', 'bid ' + fmt(amount) + '.', i)
  } else a.passed.push(i)
  const eligible = living(g).filter((n) => n !== a.leader && !a.passed.includes(n))
  if (eligible.length) {
    a.bidder = eligible.find((n) => n > i) ?? eligible[0]
    return
  }
  if (a.leader >= 0) purchase(g, a.leader, a.bid)
  else {
    log(g, 'buy', 'Auction closed without a bid.', -1)
    g.phase = 'end'
  }
  g.auction = null
}
export function tradable(g: Game, seat: number) {
  return owned(g, seat).filter(
    (t) => !g.deeds[t.id].pledged && group(t.id).every((s) => !g.deeds[s.id].level),
  )
}
export function validOffer(g: Game, o: Offer) {
  const side = (seat: number, ids: number[], amount: number) =>
    Number.isInteger(amount) &&
    amount >= 0 &&
    amount <= g.players[seat].cash &&
    new Set(ids).size === ids.length &&
    ids.every((id) => tradable(g, seat).some((t) => t.id === id))
  return (
    g.turn !== o.to &&
    living(g).includes(o.to) &&
    o.give.length + o.take.length > 0 &&
    side(g.turn, o.give, o.pay) &&
    side(o.to, o.take, o.ask)
  )
}
export function offerValue(ids: number[], cash: number) {
  return ids.reduce((sum, id) => sum + tiles[id].price, cash)
}
function trade(g: Game) {
  const o = g.offer!
  if (!validOffer(g, o)) throw Error('Offer no longer available')
  g.players[g.turn].cash += o.ask - o.pay
  g.players[o.to].cash += o.pay - o.ask
  for (const id of o.give) g.deeds[id].owner = o.to
  for (const id of o.take) g.deeds[id].owner = g.turn
  log(g, 'trade', 'completed a trade with ' + g.players[o.to].name + '.')
}
const allowed: Record<Game['phase'], Action['type'][]> = {
  roll: ['roll', 'payFee', 'free', 'manage', 'offer'],
  buy: ['buy', 'decline', 'manage'],
  auction: ['bid', 'pass'],
  card: ['card'],
  tax: ['tax'],
  debt: ['manage', 'resign'],
  end: ['end', 'manage', 'offer'],
  trade: ['accept', 'reject'],
  won: [],
}
export function step(state: Game, action: Action): Game {
  if (!allowed[state.phase].includes(action.type)) throw Error('Invalid action for this phase')
  const g = structuredClone(state),
    p = g.players[g.turn]
  switch (action.type) {
    case 'roll':
      roll(g)
      break
    case 'free':
    case 'payFee':
      if (!p.hold || (action.type === 'free' ? !p.pass : p.cash < 5000)) throw Error('Cannot leave hold')
      if (action.type === 'free') p.pass = false
      else p.cash -= 5000
      p.hold = 0
      log(g, 'hold', 'left Compliance Hold ' + (action.type === 'free' ? 'with a pass.' : 'for 5,000.'))
      break
    case 'buy':
      purchase(g, g.turn, g.price)
      break
    case 'decline':
      g.phase = 'auction'
      g.auction = {
        bid: 0,
        leader: -1,
        passed: [],
        bidder: living(g).find((i) => i > g.turn) ?? living(g)[0],
      }
      log(g, 'buy', 'sent ' + tiles[p.pos].name + ' to auction.')
      break
    case 'bid':
      auction(g, action.amount)
      break
    case 'pass':
      auction(g)
      break
    case 'manage':
      manage(g, action.id, action.op)
      break
    case 'tax':
      owe(g, action.flat ? 20000 : Math.round(worth(g, g.turn) * 0.1), 'GST assessment')
      g.phase = 'end'
      break
    case 'card':
      resolveCard(g)
      break
    case 'resign':
      bankrupt(g)
      break
    case 'offer':
      if (!validOffer(g, action.offer)) throw Error('Invalid trade')
      g.resume = state.phase === 'end' ? 'end' : 'roll'
      g.offer = structuredClone(action.offer)
      g.phase = 'trade'
      break
    case 'accept':
    case 'reject':
      if (action.type === 'accept') trade(g)
      else log(g, 'trade', 'declined the offer.', g.offer!.to)
      g.phase = g.resume!
      delete g.resume
      g.offer = null
      break
    case 'end':
      if (g.doubles) g.phase = 'roll'
      else advance(g)
      break
  }
  if (g.phase !== 'won') settle(g)
  return g
}

export function bot(g: Game): Action {
  const seat = actor(g),
    p = g.players[seat]
  switch (g.phase) {
    case 'roll':
      return { type: p.hold && p.pass ? 'free' : p.hold && p.cash >= 30000 ? 'payFee' : 'roll' }
    case 'buy':
      return { type: p.cash >= g.price + 10000 ? 'buy' : 'decline' }
    case 'card':
      return { type: 'card' }
    case 'tax':
      return { type: 'tax', flat: worth(g, seat) >= 200000 }
    case 'auction': {
      const value = tiles[g.players[g.turn].pos].price
      const cap = Math.min(value * 0.9, p.cash - 5000)
      if (cap < minimum(g)) return { type: 'pass' }
      return { type: 'bid', amount: Math.min(cap, Math.max(minimum(g) + 2000, Math.floor(value * 0.65))) }
    }
    case 'debt': {
      const tile = liquidations(g)[0]
      if (!tile) return { type: 'resign' }
      return { type: 'manage', id: tile.id, op: options(g, tile.id)[0] }
    }
    case 'trade': {
      const o = g.offer!
      return { type: offerValue(o.give, o.pay) >= offerValue(o.take, o.ask) * 1.1 ? 'accept' : 'reject' }
    }
    case 'end':
      for (const t of owned(g, seat)) {
        const op = g.deeds[t.id].pledged ? 'release' : 'build'
        if (options(g, t.id).includes(op) && p.cash + proceeds(g, t.id, op) >= 35000)
          return { type: 'manage', op, id: t.id }
      }
      return { type: 'end' }
    case 'won':
      throw Error('Game over')
  }
}
