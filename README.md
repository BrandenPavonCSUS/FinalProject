# FinalProject

Multiplayer Blackjack website for Team Stack, Crackle, Pop! (CSC 131).

## Run it

You need [Node.js](https://nodejs.org) 18 or newer. No packages need installing.

| Command | What it does |
| --- | --- |
| `npm start` | Starts the website at http://localhost:8080 (Ctrl+C to stop) |
| `npm test` | Runs every automated test in `test/` |
| `npm run example` | Plays one sample round in the terminal |

Open the site with `npm start` rather than double-clicking `ui/index.html`: the table imports
the game classes from `src/`, and browsers block those imports for pages opened as files.

To view the table as a player who is not the host, add `?as=jay` to the address:
http://localhost:8080/ui/?as=jay

## Code layout

| Folder | Contents |
| --- | --- |
| `src/cards` | `Card`, `Deck` (52 cards, shuffle, draw) and `Hand` (ace rule, bust, blackjack) |
| `src/players` | `Player`: a seated person with a `Hand` and a chip `Wallet` |
| `src/game` | `BlackjackGame` (seats, host, dealing) and `GameState` |
| `src/dealer` | `Dealer` and the dealer's hit rules |
| `src/money` | `Cashier`, `Wallet` and the bet classes |
| `src/winning` | `Referee`, which decides each hand's result |
| `ui` | The web pages: title screen, rules book and game table |
| `test` | Automated tests (`node --test`) |

## Features

- **SCRUM-6 See a Dealt Hand:** the host clicks Deal; every seated player gets two face-up
  cards, the dealer gets one face-up and one face-down card, and every total is shown except the
  dealer's while a card is hidden. Empty seats get no cards and only the host can deal.
  Card art comes from `ui/assets/cards.png` (13 ranks x 4 suits, plus card backs in row 5).
