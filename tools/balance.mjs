// Plays the rival against itself over every pair of preset decks and prints win rates and game lengths,
// so the numbers on the cards can be tuned. Run: node tools/balance.mjs [gamesPerPair]
import { DECKS, deckCardIds } from '../game/src/cards.js';
import { chooseRivalPlay } from '../game/src/opponent.js';
import { LANES, newGame, passTurn, playCard, startTurn, strikeLane } from '../game/src/rules.js';
import { makeRng } from '../game/src/rng.js';

const gamesPerPair = Number(process.argv[2] ?? 40);

function playOut(seed, deckA, deckB, first) {
  const { state } = newGame({ seed, deckIds: [deckCardIds(deckA), deckCardIds(deckB)], first });
  const noise = makeRng(seed ^ 0x9e3779b9);
  let guard = 0;
  while (state.winner === null && guard++ < 200) {
    startTurn(state);
    const side = state.active;
    for (let step = 0; step < 12; step++) {
      const play = chooseRivalPlay(state, side, noise);
      if (!play) break;
      if (!playCard(state, side, play.uid, play.target)) throw new Error('illegal play chosen');
    }
    for (let lane = 0; lane < LANES && state.winner === null; lane++) strikeLane(state, side, lane);
    if (state.winner === null) passTurn(state);
  }
  return { winner: state.winner, turns: state.turn };
}

const deckWins = Object.fromEntries(DECKS.map((d) => [d.id, { wins: 0, games: 0 }]));
let firstWins = 0;
let games = 0;
let turnsTotal = 0;
let stalls = 0;
for (let a = 0; a < DECKS.length; a++) {
  for (let b = 0; b < DECKS.length; b++) {
    if (a === b) continue;
    for (let g = 0; g < gamesPerPair; g++) {
      const first = g % 2;
      const result = playOut(1000 * a + 37 * b + g + 1, DECKS[a], DECKS[b], first);
      games++;
      turnsTotal += result.turns;
      if (result.winner === null) { stalls++; continue; }
      if (result.winner === first) firstWins++;
      const winnerDeck = result.winner === 0 ? DECKS[a] : DECKS[b];
      deckWins[winnerDeck.id].wins++;
      deckWins[DECKS[a].id].games++;
      deckWins[DECKS[b].id].games++;
    }
  }
}
console.log(`games ${games}, average length ${(turnsTotal / games).toFixed(1)} turns, stalled ${stalls}, mover-first win rate ${(100 * firstWins / games).toFixed(1)}%`);
for (const deck of DECKS) {
  const { wins, games: played } = deckWins[deck.id];
  console.log(`${deck.name.padEnd(14)} ${(100 * wins / played).toFixed(1)}% of ${played}`);
}
