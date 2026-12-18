# Vyapaar Empire

A free, local property-trading game on the 40-space Metro India board. Play against bots or share one device with up to three friends. No account or real money is involved.

## Play

Use Node.js 24 or newer. From this folder, run

```sh
npm ci
npm run dev
```

Open [the game](http://127.0.0.1:3000). Select **Roll dice** to start immediately against three bots. Choose **New game** to change the mode, names or number of seats. Set any extra seats to **Human** for pass-and-play. Get the rules from the question mark in the top bar.

For an offline copy, run `npm run offline` and open `dist/Vyapaar Empire.html` in a browser. The file includes the game, art and font. Each copy is a separate match. Progress is local to the browser and address, so keep using the same file or URL to resume. Starting a new game replaces the current save.

| Mode | Starting credits | How to win |
| --- | ---: | --- |
| Sprint | 1,50,000 | Highest net worth after 8 rounds |
| Quick Game | 2,00,000 | Reach 4,00,000 net worth or lead after 40 rounds |
| Classic | 1,50,000 | Remain solvent after all rivals go bankrupt or lead after 60 rounds |

All modes end early if only one player remains solvent. Choose **Portfolio** to manage your holdings. Select **All spaces** to browse ownership by group.

## Contributing

After accepting your GitHub invitation, clone this repository using the URL under **Code**. From the project folder, start each change on a new branch.

```sh
git switch main
git pull --ff-only
git switch -c feature/short-description
```

Replace `short-description` with a name for your change. Review your files with `git status`, stage the relevant files with `git add`, then commit and push.

```sh
git commit -m "Describe the change"
git push -u origin HEAD
```

Open a pull request into `main` and describe how you tested the change.

## Local development

- `npm test` checks the engine and seeded matches. Run `npm run simulate` for sample game results.
- `npm run check` checks TypeScript and `npm run build` exports the Next.js site to `out/`.
- `npm run offline` followed by `npm run browser` plays a Sprint in local Chrome with networking disabled. Pass a running web URL with `npm run browser -- http://127.0.0.1:3000` to test the web build.
- After changing `src/game/metro.ts` or the formulas, run `npm run generate` and commit the updated board.

Read [project context](CONTEXT.md), [knowledge graph](KNOWLEDGE_GRAPH.md) and [change history](CHANGELOG.md). Update the changelog with each change.
