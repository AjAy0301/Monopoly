# Vyapaar Empire

A free, local property-trading game on the 40-space Metro India board. Play against bots or share one device with up to three friends. No account or real money is involved.

## Run the game locally

### First-time setup

Install [Git](https://git-scm.com/downloads) and [Node.js 24 or newer](https://nodejs.org/en/download) with npm. This repository is private, so accept your GitHub invitation before cloning. If prompted, sign in with the account that received the invitation.

Open a terminal and run the following commands. If you already have the project, open a terminal in its folder and start at `npm ci`.

```sh
git clone https://github.com/AjAy0301/Monopoly.git
cd Monopoly
npm ci
npm run dev
```

Keep the terminal open and visit [http://127.0.0.1:3000](http://127.0.0.1:3000). If that port is busy, open the **Local** URL printed in the terminal. You should see the Metro India board and a **Roll dice** button. Press **Ctrl+C** in the terminal to stop the server.

### Next time

From the project folder, run `npm run dev` and reopen the local URL. If a teammate has updated `package-lock.json`, run `npm ci` first.

### Play offline

After installing dependencies, run `npm run offline`. Double-click `dist/Vyapaar Empire.html` to play without a server. The command generates this file locally, so run it again after updating the game.

Progress is saved in the browser. Use the same browser and address or file to resume. Starting a new game replaces the current save.

## How to play

Select **Roll dice** to start against three bots. Choose **New game** to change the mode, names or number of seats. Set extra seats to **Human** to take turns on one device. Separate devices run independent matches. Select the question mark in the top bar for the rules.

| Mode | Starting credits | How to win |
| --- | ---: | --- |
| Sprint | 1,50,000 | Highest net worth after 8 rounds |
| Quick Game | 2,00,000 | Reach 4,00,000 net worth or lead after 40 rounds |
| Classic | 1,50,000 | Remain solvent after all rivals go bankrupt or lead after 60 rounds |

All modes end early if only one player remains solvent. Choose **Portfolio** to manage your holdings. Select **All spaces** to browse ownership by group.

## Contributing

After [first-time setup](#first-time-setup), start each change on a new branch.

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


