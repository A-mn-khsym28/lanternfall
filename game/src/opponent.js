// The Rival: the opponent's mind. It looks one play ahead on a copy of the table, rates how each play leaves
// the board after both sides strike, and takes the best. It never sees your hand, only the table you can see,
// so everything it does can be read from the board and countered.

import { CARDS } from './cards.js';
import { LANES, cloneState, listPlays, other, playCard, strikeLane } from './rules.js';

/** How much a unit on the table is worth: attack and health, with a premium for keywords and full health. */
export function unitWorth(unit) {
  const def = CARDS[unit.id];
  const keyword = def.keyword ? 0.8 : 0;
  return unit.atk * 1.25 + unit.hp * 0.85 + keyword;
}

/** Strike every lane of one side on a copy, so the rival can judge where the table is heading. */
function simulateStrikes(state, side) {
  for (let lane = 0; lane < LANES; lane++) strikeLane(state, side, lane);
}

/** Score the table from one side's point of view, after that side's strikes and then the answer. */
export function rateTable(state, side) {
  const future = cloneState(state);
  simulateStrikes(future, side);
  if (future.winner === side) return 1000;
  simulateStrikes(future, other(side));
  if (future.winner === other(side)) return -1000;
  const mine = future.players[side];
  const theirs = future.players[other(side)];
  let score = (mine.life - theirs.life) * 1.5;
  for (const unit of mine.lanes) if (unit) score += unitWorth(unit);
  for (const unit of theirs.lanes) if (unit) score -= unitWorth(unit);
  score += (state.players[side].hand.length - state.players[other(side)].hand.length) * 0.35;
  return score;
}

/**
 * Choose the next play for `side`, or null to stop and end the turn. `noise` is a number in [0, 1) used to
 * break near-ties, so the rival is not the same every game.
 */
export function chooseRivalPlay(state, side, noise = () => Math.random()) {
  const plays = listPlays(state, side);
  if (plays.length === 0) return null;
  const before = rateTable(state, side);
  let best = null;
  let bestGain = -Infinity;
  for (const play of plays) {
    const trial = cloneState(state);
    playCard(trial, side, play.uid, play.target);
    const card = CARDS[state.players[side].hand.find((c) => c.uid === play.uid).id];
    const chainHint = trial.players[side].chain.count >= 2 ? 0.6 : 0;
    // Spending energy has value of its own: it is gone next turn.
    const gain = rateTable(trial, side) - before + card.cost * 0.5 + chainHint + noise() * 0.6;
    if (gain > bestGain) {
      bestGain = gain;
      best = play;
    }
  }
  return bestGain > 0.4 ? best : null;
}
