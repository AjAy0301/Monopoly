# Vyapaar Empire

A mobile-first social game for friends to acquire, develop and trade Indian business districts. Use original art and language, fictional credits only, no stakes, purchases of gameplay currency, prizes or cash-out. Minimize personal data. Review legal assumptions before release.

[Design brief](docs/brief.txt) is a text extraction of the supplied DOCX. Sections 6–8 define the first rules and map. Section 17 gives the roadmap.

## Current scope

Start with a deterministic TypeScript engine without browser, networking or database dependencies. Metro India is the reference board. Use the 40 explicit Section 8 spaces and prices because the Section 7 price curve would put the last district at 41,000 instead of 40,000. Derive development costs from the first property in each group. Round money to integer credits using half-up rounding.

## Milestones

1. Finish rules, test invariants and run a complete two-bot match.
2. Persist authoritative state in Supabase with transactional action deduplication, access tests and deadline recovery.
3. Exercise rooms, reconnects and turns with four clients.
4. Build the mobile interface and measure accessibility and performance at 360 × 800.
5. Add maps, bots, teams and Quick Game. Simulate 10,000 matches per map before tuning.
6. Add Hindi, offline assets, moderation and social features. Verify the release checklist in Section 0.

The first milestone is in progress. No hosted service or playable client exists yet.
