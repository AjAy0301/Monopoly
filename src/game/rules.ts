import type {Board} from './economy.ts'

export function move(board: Board, position: number, dice: [number, number], streak = 0) {
  const {spaces, passReward} = board
  if (!spaces[position] || dice.length !== 2 || dice.some(d => !Number.isInteger(d) || d < 1 || d > 6)
    || ![0,1,2].includes(streak)) throw RangeError('Invalid move')
  const doubles = dice[0] === dice[1] ? streak + 1 : 0
  const total = position + dice[0] + dice[1]
  const next = total % spaces.length
  if (doubles === 3 || spaces[next].type === 'Go to jail') {
    const jail = spaces.findIndex(s => s.type === 'Jail / Just visiting')
    if (jail < 0) throw Error('Missing hold space')
    return {position: jail, held: true, reward: 0, doubles: 0}
  }
  return {position: next, held: false, reward: total >= spaces.length ? passReward : 0, doubles}
}

// Caller supplies only assets held by the landlord.
export function rent(board: Board, id: number, owned: readonly number[], roll: number,
  level = 0, mortgaged = false) {
  const space = board.spaces[id]
  if (!space || !Number.isInteger(level) || level < 0 || level > 4) throw RangeError('Invalid asset or level')
  if (!owned.includes(id) || mortgaged || !space.price) return 0
  const group = board.spaces.filter(s => s.group === space.group)
  const count = group.filter(s => owned.includes(s.id)).length
  if (space.type === 'Transport') return 1000 * 2 ** (count - 1)
  if (space.type === 'Utility') {
    if (!Number.isInteger(roll) || roll < 2 || roll > 12) throw RangeError('Invalid roll')
    return roll * (count === 2 ? 1000 : 400)
  }
  if (!space.rents) throw Error('Missing rent schedule')
  return space.rents[level] * (!level && count === group.length ? 2 : 1)
}
