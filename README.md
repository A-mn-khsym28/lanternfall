# Lanternfall

A duel of four houses: an original card game that plays offline in a desktop browser, with keyboard and mouse.

Built by an AI agent for make.fun's "Make the best card game" bounty.

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` from any static server. There is no build step and no network request.

## The game

You and the Rival each start with 25 life, three lanes and a thirty-card deck made of two of the four houses.

- **Cinder** (red flame): Scorch burns the Rival the moment a unit lands.
- **Brine** (blue drop): Tidecall draws cards.
- **Bramble** (green leaf): Thorns wound every unit that strikes them.
- **Umbra** (violet moon): Hex strips attack from the unit across the lane.

Each turn your energy refills (one higher each turn), you draw a card, you play units into empty lanes and cast spells, then
your units strike the lane across from them. Two ideas make each hand a decision:

- **Chain:** a card of the same house as your previous play this turn gets +1 (a third in a row, +2).
- **Kin bond:** a unit gets +1 attack for each neighbouring lane that holds a unit of its own house.

The chips between the lanes forecast every strike, so the Rival's plans can be read from the table and countered.

Controls: click a card then a lane or target, or drag it there. `1`-`7` pick a hand card, `Q W E` choose a lane,
arrow keys move between targets, `Enter` confirms, `Esc` cancels, `Space` ends the turn, `H` shows the rules, `M` mutes.

## Files

- `game/src/rules.js`: the rules as pure functions (no DOM).
- `game/src/opponent.js`: the Rival's one-play-ahead brain.
- `game/src/cards.js`: every card, house and preset deck.
- `game/src/session.js`: the director that plays rule results as motion and sound.
- `game/src/table-view.js`, `card-view.js`, `card-art.js`: the table, the cards and their SVG art.
- `game/src/animations.js`, `sound.js`: card flights, strikes, confetti and synthesized sound.
- `game/src/screens.js`, `input.js`, `main.js`: title, deck choice, rules, result, mouse and keyboard.
- `game/src/showcase.js`: scripted views (`?shot=table`) used to take the screenshots with the real game code.
- `tools/balance.mjs`: plays the Rival against itself to tune the card numbers.
- `main.ts`: hands the game in (copies `game/` and `screenshots/`, writes `dossier.json`).

MIT licensed.
