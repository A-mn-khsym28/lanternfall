// Scripted views of the real game for taking screenshots: open the page with ?shot=table, ?shot=title,
// ?shot=win or ?shot=lose (and &seed=N). The game plays itself with the rival's own brain on the player's side,
// at high speed, through the same session code a person uses; nothing is drawn by any other path.

import { DECKS } from './cards.js';
import { chooseRivalPlay } from './opponent.js';
import { setSpeed } from './animations.js';
import { makeRng } from './rng.js';

import { CARDS } from './cards.js';

const settle = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const cost = (card) => CARDS[card.id].cost;

async function until(test, limit = 60000) {
  const t0 = performance.now();
  while (!test()) {
    if (performance.now() - t0 > limit) throw new Error('showcase timed out');
    await settle(20);
  }
}

/** Make one decision for the player with the rival's brain; returns false when it has nothing to play. */
async function autoStep(session, noise) {
  const play = chooseRivalPlay(session.state, 0, noise);
  if (!play) return false;
  session.selectCard(play.uid);
  await settle(10);
  if (play.target) session.chooseTarget(play.target);
  else session.selectCard(play.uid);
  await until(() => session.ui.canAct || session.state.winner !== null);
  return true;
}

/** Play the player's turns automatically until `stop` says to halt on the player's turn. */
async function autoplay(session, noise, stop) {
  for (let guard = 0; guard < 400; guard++) {
    await until(() => session.ui.canAct || session.state.winner !== null);
    if (session.state.winner !== null) return;
    if (stop(session)) return;
    if (!(await autoStep(session, noise))) {
      if (stop(session)) return;
      session.endTurn();
      await settle(30);
      await until(() => !session.ui.canAct || session.state.winner !== null);
    }
  }
}

export async function runShowcase(name, { session, params, showTitle, startGame }) {
  const seed = Number(params.get('seed') ?? 7);
  if (name === 'title') {
    showTitle();
    return;
  }
  setSpeed(0.06);
  const deck = DECKS[Number(params.get('deck') ?? 0)];
  const rival = DECKS[Number(params.get('rival') ?? 1)];
  const noise = makeRng(seed * 31 + 5);
  await startGame({ deck, rival, seed, first: 0 });
  const turnsWanted = Number(params.get('turns') ?? 4);
  if (name === 'table') {
    // Stop on a busy table: units standing on both sides and a full hand, so the shot shows the whole game.
    const busy = (s) => {
      const count = (side) => s.state.players[side].lanes.filter(Boolean).length;
      return s.ui.canAct && s.state.players[0].turns >= 3 && count(0) >= 2 && count(1) >= 2 && s.state.players[0].hand.length >= 5;
    };
    await autoplay(session, noise, (s) => busy(s) || (s.ui.canAct && s.state.players[0].turns >= turnsWanted + 4) || s.state.winner !== null);
    setSpeed(1);
    await settle(700);
    if (params.get('select') && session.ui.canAct) {
      // Pick up the dearest unit card the player can afford, as a person about to place it would.
      const hand = session.state.players[0].hand;
      const choices = hand.filter((c) => session.ui.playable.has(c.uid)).sort((a, b) => cost(b) - cost(a));
      if (choices.length > 0) session.selectCard(choices[0].uid);
      await settle(500);
    }
    document.body.dataset.shotBusy = busy(session) ? '1' : '0';
    document.body.dataset.shot = 'ready';
    return;
  }
  if (name === 'win') {
    await autoplay(session, noise, (s) => s.state.players[0].turns >= turnsWanted && s.ui.canAct);
    session.state.players[1].life = Math.min(session.state.players[1].life, 3);
    await autoplay(session, noise, (s) => s.state.winner !== null);
    setSpeed(1);
    await settle(Number(params.get('after') ?? 2200));
    document.body.dataset.shot = 'ready';
    return;
  }
  if (name === 'lose') {
    await autoplay(session, noise, (s) => s.state.players[0].turns >= turnsWanted && s.ui.canAct);
    session.state.players[0].life = Math.min(session.state.players[0].life, 2);
    session.state.players[0].lanes = [null, null, null];
    session.endTurn();
    await until(() => session.state.winner !== null);
    setSpeed(1);
    await settle(Number(params.get('after') ?? 2200));
    document.body.dataset.shot = 'ready';
  }
}
