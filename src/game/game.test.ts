import assert from 'node:assert/strict'
import test from 'node:test'
import { simulate } from '../../scripts/simulate.ts'
import { actor, charge, cost, modes, newGame, options, step, worth, type Game } from './game.ts'
import { decks } from './cards.ts'

const seats = [
  { name: 'Riya', bot: false },
  { name: 'Amit', bot: false },
]
const start = (seed = 1) => newGame(seats, 'quick', seed)
const roll = (g: Game) => step(g, { type: 'roll' })
const end = (g: Game) => step(g, { type: 'end' })
const pass = (g: Game) => step(g, { type: 'pass' })

test('A saved decision survives JSON round trips and a second roll is refused', () => {
  const g = start()
  const landing = roll(g)
  assert.equal(g.players[0].pos, 0)
  assert.equal(landing.players[0].pos, 5)
  assert.throws(() => roll(landing))
  const bought = step(landing, { type: 'buy' })
  assert.deepEqual(bought, step(JSON.parse(JSON.stringify(landing)), { type: 'buy' }))
  assert.equal(bought.players[0].cash, 190000)
  assert.equal(worth(bought, 0), 200000)
  assert.equal(bought.deeds[5].owner, 0)
  assert.equal(end(bought).turn, 1)
  assert.throws(() => step(bought, { type: 'buy' }))
})
test('Bids are reserved to eligible seats, within cash, and only the winner pays', () => {
  const auction = step(roll(start()), { type: 'decline' })
  assert.equal(actor(auction), 1)
  for (const amount of [-1, 499, 500.5, 200001, NaN])
    assert.throws(() => step(auction, { type: 'bid', amount }))
  assert.equal(pass(pass(auction)).deeds[5].owner, -1)
  const bid = step(auction, { type: 'bid', amount: 5000 })
  assert.equal(actor(bid), 0)
  assert.throws(() => step(bid, { type: 'bid', amount: 5001 }))
  const won = pass(step(bid, { type: 'bid', amount: 5500 }))
  assert.equal(won.deeds[5].owner, 0)
  assert.equal(won.players[0].cash, 194500)
  assert.equal(won.players[1].cash, 200000)
  assert.equal(won.phase, 'end')
})
test('Rent is transferred once. A payer must liquidate available assets before bankruptcy', () => {
  const g = start()
  g.players[0].cash = 100
  g.deeds[1].owner = 0
  g.deeds[5].owner = 1
  const debt = roll(g)
  assert.equal(debt.phase, 'debt')
  assert.throws(() => step(debt, { type: 'resign' }))
  const settled = step(debt, { type: 'manage', op: 'mortgage', id: 1 })
  assert.equal(settled.phase, 'end')
  assert.equal(settled.players[0].cash, 2100)
  assert.equal(settled.players[1].cash, 201000)
  assert.equal(charge(settled, 1, 10), 0)
  assert.equal(worth(settled, 0), 5100)
  assert.throws(() => step(settled, { type: 'manage', op: 'release', id: 1 }))
  g.deeds[1].pledged = true
  const final = step(roll(g), { type: 'resign' })
  assert.equal(final.winner, 1)
  assert.equal(final.deeds[1].owner, 1)
  assert.equal(final.players[1].cash, 200100)
  assert.equal(final.players[0].cash, 0)
})
test('Even building, sales and mortgage interactions', () => {
  const g = start()
  g.deeds[1].owner = 0
  assert.ok(!options(g, 1).includes('build'))
  g.deeds[3].owner = 0
  const built = step(g, { type: 'manage', op: 'build', id: 1 })
  assert.equal(g.players[0].cash - built.players[0].cash, cost(g, 1))
  assert.equal(worth(g, 0), worth(built, 0))
  assert.deepEqual(options(built, 1), ['sell'])
  assert.deepEqual(options(built, 3), ['build'])
  const sold = step(built, { type: 'manage', op: 'sell', id: 1 })
  const mortgaged = step(sold, { type: 'manage', op: 'mortgage', id: 3 })
  assert.equal(charge(mortgaged, 1, 7), 400)
  assert.equal(charge(mortgaged, 3, 7), 0)
  assert.deepEqual(options(mortgaged, 1), ['mortgage'])
  const released = step(mortgaged, { type: 'manage', op: 'release', id: 3 })
  assert.ok(options(released, 1).includes('build'))
})
test('Trade validates ownership, value and funds again at acceptance', () => {
  const g = start()
  g.deeds[1].owner = 0
  g.deeds[3].owner = 1
  const offer = { to: 1, pay: 500, ask: 0, give: [1], take: [3] }
  assert.throws(() => step(g, { type: 'offer', offer: { ...offer, give: [1, 1] } }))
  const sent = step(g, { type: 'offer', offer })
  assert.equal(actor(sent), 1)
  const accepted = step(sent, { type: 'accept' })
  assert.equal(accepted.players[0].cash, 199500)
  assert.equal(accepted.players[1].cash, 200500)
  assert.equal(accepted.deeds[1].owner, 1)
  assert.equal(accepted.deeds[3].owner, 0)
  assert.equal(accepted.phase, 'roll')
  assert.throws(() => step(accepted, { type: 'accept' }))
  sent.players[0].cash = 0
  assert.throws(() => step(sent, { type: 'accept' }))
  sent.players[0].cash = 10000
  sent.deeds[1].owner = 1
  assert.throws(() => step(sent, { type: 'accept' }))
  assert.equal(sent.players[1].cash, 200000)
})
test('Doubles grant a bonus, third doubles go to hold before crossing Market Open', () => {
  const g = start(0)
  const gst = roll(g)
  assert.equal(gst.phase, 'tax')
  assert.equal(end(step(gst, { type: 'tax', flat: true })).turn, 0)
  g.players[0].pos = 39
  g.doubles = 2
  const held = roll(g)
  assert.equal(held.players[0].cash, 200000)
  assert.equal(held.players[0].pos, 10)
  assert.equal(held.players[0].hold, 1)
  assert.equal(end(held).turn, 1)
})
test('Compliance Hold supports a pass, a fee, doubles and forced payment on third miss', () => {
  const g = start(1)
  Object.assign(g.players[0], { hold: 1, pos: 10, pass: true })
  const freed = step(g, { type: 'free' })
  assert.equal(freed.players[0].pass, false)
  assert.equal(freed.players[0].hold, 0)
  assert.equal(step(g, { type: 'payFee' }).players[0].cash, 195000)
  assert.equal(roll(g).players[0].hold, 2)
  g.seed = 0
  const doubles = roll(g)
  assert.equal(doubles.players[0].hold, 0)
  assert.equal(doubles.doubles, 0)
  g.seed = 1
  g.players[0].hold = 3
  const miss = roll(g)
  assert.equal(miss.players[0].cash, 195000)
  assert.equal(miss.players[0].pos, 15)
  assert.equal(miss.phase, 'buy')
})
test('Every card resolves and forced payments are recoverable', () => {
  for (const [deck, cards] of decks.entries())
    for (const [id, card] of cards.entries()) {
      const g = start()
      g.phase = 'card'
      g.card = { deck, id }
      g.players[0].pos = deck ? 7 : 2
      const resolved = step(g, { type: 'card' })
      assert.equal(resolved.card, null, card.text)
      assert.ok(['buy', 'end'].includes(resolved.phase), card.text)
    }
  const g = start(5)
  g.piles[1] = [0]
  g.players[0].cash = 0
  assert.equal(step(roll(g), { type: 'card' }).phase, 'debt')
})
test('Quick goal is checked on passing Market Open and finished games cannot be advanced', () => {
  const g = start()
  g.players[0].pos = 37
  g.players[0].cash = 370000
  const won = roll(g)
  assert.equal(won.winner, 0)
  assert.equal(won.players[0].cash, 400000)
  assert.throws(() => end(won))
})
test('All three modes finish for two to four bots across repeatable seeds', () => {
  for (const mode of ['sprint', 'classic', 'quick'] as const) {
    for (const n of [2, 3, 4]) {
      for (const seed of [1, 2, 3, 42, 120, 930]) {
        const g = simulate(seed, n, mode)
        assert.ok(g.round <= modes[mode].limit)
        assert.ok(!g.players[g.winner].out)
        assert.ok(
          g.deeds.every((d) => d.level >= 0 && d.level <= 4 && (d.owner < 0 || !g.players[d.owner].out)),
        )
      }
    }
  }
})
