# Vyapaar Empire knowledge graph

Solid edges show current dependencies. Dashed edges show planned online integration.

```mermaid
graph LR
  Brief[Brief section 8] --> Config[Metro India config]
  Brief7[Brief section 7] --> Economy[Economy formulas]
  Config --> Generator[Map generator]
  Economy --> Generator
  Generator --> Board[Typed board]
  Board --> Rules[Movement and rent]
  Rules --> Turn[Local turn reducer]
  Board --> Turn
  Cards[Boardroom and Market Move] --> Turn
  Turn --> Holdings[Ownership, development and mortgages]
  Turn --> Deals[Auctions and trades]
  Turn --> Cash[Payments, liquidation and bankruptcy]
  Holdings --> Worth[Net worth and victory]
  Cash --> Worth
  Bots[Bot policy] --> Turn
  Tests[Engine tests and simulations] --> Bots
  Tests --> Turn
  UI[React board and panels] --> Turn
  Turn --> UI
  UI --> Save[Browser storage]
  Save --> UI
  UI --> Next[Next.js web build]
  UI --> File[Standalone HTML]
  Browser[Chrome match test] --> File
  Browser --> Next
  UI -.-> Actions[Server validated actions]
  Actions -.-> DB[Supabase transaction and event log]
  DB -.-> UI
```
