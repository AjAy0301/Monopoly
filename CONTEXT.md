# Vyapaar Empire

A mobile-first social game for friends to acquire, develop and trade Indian business districts. Use original art and language, fictional credits only, no stakes, purchases of gameplay currency, prizes or cash-out. Minimize personal data. Review legal assumptions before release.

[Design brief](docs/brief.txt) is a text extraction of the supplied DOCX. Sections 6–8 define the first rules and map. Section 17 gives the roadmap.

## Current scope

The deterministic TypeScript engine runs without browser, networking or database dependencies. Metro India is the reference board. Use the 40 explicit Section 8 spaces and prices because the Section 7 price curve would put the last district at 41,000 instead of 40,000. Derive development costs from the first property in each group. Round money to integer credits using half-up rounding.

## Milestones

1. Finish rules, test invariants and run a complete two-bot match.
2. Persist authoritative state in Supabase with transactional action deduplication, access tests and deadline recovery.
3. Exercise rooms, reconnects and turns with four clients.
4. Build the mobile interface and measure accessibility and performance at 360 × 800.
5. Add maps, bots, teams and Quick Game. Simulate 10,000 matches per map before tuning.
6. Add Hindi, offline assets, moderation and social features. Verify the release checklist in Section 0.

## Local playable version

The local browser client was brought forward to make the game playable before multiplayer infrastructure. Next.js App Router and the standalone esbuild bundle render the same React components. The local match uses a seeded generator, a turn-based auction with no timers and browser storage under vyapaar.local.v1. This is a single-device game. There is no server validation or cross-device sync.

The default is one local player and three bots. New game supports two to four seats in any mix with at least one human. The first seat is human. Every match can end when one player remains solvent. Quick Game has a 4,00,000 target and a 40-round limit. Sprint adds an eight-round option. Classic has a 60-round limit because unconstrained bot simulations could continue for more than 5,000 actions. At the limit, rank by net worth, then cash, then seat order.

## Remaining work

The first milestone has playable coverage but has not passed the entire brief. Current trades cover cash and undeveloped, unmortgaged properties. No out-of-turn management, card trading, mortgage transfer fees or bankruptcy re-auctions yet. The current AI buys, bids, builds and responds to trades at a fixed valuation. Formal balance simulations, a full property-based suite, physical device testing, other maps, teams and online multiplayer remain open.

The standalone bundle uses esbuild so players can open one HTML file without a server. Outfit is packaged locally to avoid external font requests. [Artwork prompts](docs/art.md) record the origins of the two local illustrations.
