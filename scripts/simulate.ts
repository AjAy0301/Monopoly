import { actor, bot, newGame, step, worth, type Mode } from '../src/game/game.ts'

export function simulate(seed: number, count: number, mode: Mode) {
  const seats = Array.from({ length: count }, (_, i) => ({ name: 'Bot ' + (i + 1), bot: true }))
  let game = newGame(seats, mode, seed)
  let steps = 0
  while (game.phase !== 'won' && ++steps < 5000) {
    if (game.players[actor(game)].out) throw Error('Bankrupt player in rotation')
    game = step(game, bot(game))
    if (game.players.some((p) => !Number.isSafeInteger(p.cash) || p.cash < 0)) throw Error('Invalid cash')
  }
  if (game.phase !== 'won') throw Error('Match failed to finish, seed ' + seed)
  return game
}
if (import.meta.main) {
  for (const mode of ['sprint', 'quick', 'classic'] as const) {
    for (const seats of [2, 3, 4]) {
      const g = simulate(42, seats, mode)
      console.log(
        mode,
        seats,
        'players,',
        g.round,
        'rounds,',
        g.rolls,
        'rolls, winner',
        g.players[g.winner].name,
        worth(g, g.winner),
      )
    }
  }
}
