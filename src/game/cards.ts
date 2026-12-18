type Effect =
  | { kind: 'money' | 'each' | 'travel' | 'utility' | 'mortgages'; value: number }
  | { kind: 'tech' | 'hold' | 'pass' | 'growth' | 'maintenance' | 'branches' | 'deal' }

export type Card = { text: string } & Effect
export const decks: Card[][] = [
  [
    { text: 'Government tender cleared at last. Collect 25,000.', kind: 'money', value: 25000 },
    { text: 'Warehouse reclassified. Collect 15,000.', kind: 'money', value: 15000 },
    { text: 'Festive sales beat forecasts. Collect 40,000.', kind: 'money', value: 40000 },
    { text: 'Input costs fell. Collect 5,000 per Local Branch.', kind: 'branches' },
    { text: 'A rival’s lease lapsed. Get a 10% discount on the next available plot.', kind: 'deal' },
    { text: 'Export incentive credited. Collect 12,000.', kind: 'money', value: 12000 },
    { text: 'Clean audit. Keep this pass to leave Compliance Hold for free.', kind: 'pass' },
    { text: 'Your auditor spotted an error. Each rival pays you 3,000.', kind: 'each', value: 3000 },
    { text: 'The rains came on time. Advance to Market Open.', kind: 'travel', value: 0 },
    { text: 'Land revaluation. Collect 10% of net worth, up to 50,000.', kind: 'growth' },
    { text: 'Your chai kiosk is now a franchise. Collect 10,000.', kind: 'money', value: 10000 },
    { text: 'The new flyover opens. Advance to Jaipur.', kind: 'travel', value: 6 },
    { text: 'Your office terrace hosts a wedding. Collect 9,000.', kind: 'money', value: 9000 },
    { text: 'A film crew rents your lobby. Collect 18,000.', kind: 'money', value: 18000 },
    { text: 'Your solar panels turn a profit. Collect 6,000 per utility.', kind: 'utility', value: 6000 },
    { text: 'The housing society finally returns your deposit. Collect 8,000.', kind: 'money', value: 8000 },
  ],
  [
    { text: 'Demand slowed across the sector. Pay 20,000.', kind: 'money', value: -20000 },
    { text: 'Regulatory penalty. Pay 15,000.', kind: 'money', value: -15000 },
    { text: 'Equipment failure at your main site. Pay 25,000.', kind: 'money', value: -25000 },
    { text: 'Annual upkeep. Pay 4,000 per branch or office and 10,000 per HQ.', kind: 'maintenance' },
    { text: 'Your books are under review. Report to Compliance Hold.', kind: 'hold' },
    { text: 'Rates jumped. Pay 2,000 per mortgage.', kind: 'mortgages', value: -2000 },
    { text: 'A client switched vendors. Pay each rival 2,500.', kind: 'each', value: -2500 },
    { text: 'Supply delays halve your Tech Corridors rent for two rounds.', kind: 'tech' },
    { text: 'Lease review. Advance to Bandra Kurla Complex.', kind: 'travel', value: 39 },
    { text: 'Power tariff hike. Pay 8,000 per utility.', kind: 'utility', value: -8000 },
    { text: 'Monsoon flooding in the basement. Pay 16,000.', kind: 'money', value: -16000 },
    { text: 'A shipment is stuck at port. Pay 9,000.', kind: 'money', value: -9000 },
    { text: 'Lift repairs are overdue. Pay 12,000.', kind: 'money', value: -12000 },
    { text: 'Rush-hour detour. Advance to the metro station.', kind: 'travel', value: 15 },
    { text: 'A cracked billboard needs replacing. Pay 7,000.', kind: 'money', value: -7000 },
    { text: 'Your IT park needs a backup generator. Pay 18,000.', kind: 'money', value: -18000 },
  ],
]
