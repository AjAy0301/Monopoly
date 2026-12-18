type Space = {
  name: string
  type: 'Property' | 'Utility' | 'Transport' | 'Start' | 'Tax' | 'Free space'
    | 'Jail / Just visiting' | 'Go to jail' | 'Card: Market Shock' | 'Card: Opportunity'
  group: string
  price: number
}
type Config = {
  spaces: readonly Space[]
  startCash: number
  passReward: number
  yieldBps: number
  stepBps: number
}
const round = (value: number, unit: number) => Math.round(value / unit) * unit

type Tile = Space & {id: number, mortgage?: number, release?: number, build?: number, resale?: number, rents?: number[]}
export function generate(config: Config) {
  const spaces: Tile[] = config.spaces.map((space, id) => {
    const {price, group, type} = space
    const common = {...space, id}
    if (!price) return common
    const asset = {...common, mortgage: price / 2, release: Math.round(price * 55 / 100)}
    if (type !== 'Property') return asset
    const tier = parseInt(group, 10)
    if (!(tier >= 1 && tier <= 8)) throw Error('Invalid group')
    const first = config.spaces.find(s => s.group === group)!
    const build = round(first.price * 0.55, 500)
    const base = round(price * (config.yieldBps + (tier - 1) * config.stepBps) / 10000, 50)
    return {...asset, build, resale: build / 2,
      rents: [base, base * 5, base * 15, round(base * 40, 100), round(base * 50, 100)]}
  })
  return {startCash: config.startCash, passReward: config.passReward, spaces}
}

export type Board = ReturnType<typeof generate>
