# Vyapaar Empire knowledge graph

Solid edges show current dependencies. Dashed edges show planned integration.

```mermaid
graph LR
  Brief[Brief section 8] --> Config[Metro India config]
  Brief7[Brief section 7] --> Economy[Economy formulas]
  Config --> Generator[Map generator]
  Economy --> Generator
  Generator --> Board[Typed board]
  Board --> Rent[Rent calculation]
  Board --> Movement[Movement]
  Tests[Node tests] --> Board
  Tests --> Rent
  Tests --> Movement
  Movement -.-> Turn[Turn reducer]
  Rent -.-> Turn
  Trade[Trades and auctions] -.-> Turn
  Cards[Event decks] -.-> Turn
  Bots[Bot simulation] -.-> Turn
  Client[Mobile client] -.-> Actions[Validated actions]
  Actions -.-> Turn
  Turn -.-> DB[Supabase transaction and event log]
  DB -.-> Client
```
