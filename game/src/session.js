// One duel from deal to result: the director that connects the rules to the screen. It takes the player's
// choices, asks the rules what happens, and plays each result as motion and sound before the next one.

import { CARDS, HOUSES, deckCardIds } from './cards.js';
import { cardBack, cardFace } from './card-view.js';
import { chooseRivalPlay } from './opponent.js';
import { LANES, cloneState, kinBonus, listPlays, newGame, passTurn, playCard, startTurn, strikeLane, targetsFor } from './rules.js';
import { makeRng } from './rng.js';
import { pause, startConfetti, startEmbers, wait } from './animations.js';
import { sfx } from './sound.js';
import { showResult } from './screens.js';

export function createSession({ view, fx, confettiCanvas, onRematch, onChangeDeck }) {
  let state = null;
  let playerDeck = null;
  let rivalDeck = null;
  let stopShower = null;
  let noise = Math.random;
  let epoch = 0;
  const ui = freshUi();

  function freshUi() {
    return { selectedUid: null, validTargets: [], hide: new Set(), canAct: false, playable: new Set(), nothingLeftToDo: false, focus: null, hideFoeBack: 0 };
  }

  const status = (text) => {
    const line = document.getElementById('status');
    if (line) line.textContent = text;
  };

  /** Redraw the table from the current state and the current selection. */
  function refresh() {
    if (!state) return;
    ui.playable = new Set();
    if (state.active === 0 && state.winner === null) {
      for (const play of listPlays(state, 0)) ui.playable.add(play.uid);
    }
    ui.nothingLeftToDo = ui.canAct && ui.playable.size === 0;
    view.render(state, ui);
  }

  // ---- starting a duel -------------------------------------------------------------------------

  async function start({ deck, rival, seed, first = null }) {
    epoch += 1;
    const mine = epoch;
    if (stopShower) stopShower();
    stopShower = null;
    Object.assign(ui, freshUi());
    playerDeck = deck;
    rivalDeck = rival;
    const gameSeed = seed ?? Math.floor(Math.random() * 2 ** 31);
    noise = makeRng(gameSeed ^ 0x51ed270b);
    const firstMover = first ?? (makeRng(gameSeed ^ 0x2545f491)() < 0.5 ? 0 : 1);
    ({ state } = newGame({ seed: gameSeed, deckIds: [deckCardIds(deck), deckCardIds(rival)], first: firstMover }));
    view.mountPanels(deck, rival);
    view.clearLog();
    view.log('The lanterns are lit. Draw your hand!', 'big');
    refresh();
    await dealOpeningHands(mine);
    if (mine !== epoch) return;
    await beginTurn(mine);
  }

  async function dealOpeningHands(mine) {
    const cards = state.players[0].hand.map((c) => c.uid);
    cards.forEach((uid) => ui.hide.add(uid));
    ui.hideFoeBack = state.players[1].hand.length;
    refresh();
    const deckRect = fx.rectOf(view.deckEl(0));
    for (const uid of cards) {
      if (mine !== epoch) return;
      const target = view.handEl(uid);
      if (!target) continue;
      const to = fx.rectOf(target);
      const node = cardFace(state.players[0].hand.find((c) => c.uid === uid).id);
      sfx.deal();
      const flight = fx.fly(node, { x: deckRect.x + 20, y: deckRect.y, w: 60, h: 84 }, { x: to.x, y: to.y, w: 142, h: 198 }, { ms: 420, lift: 70, spin: -12 });
      await pause(90);
      flight.then(() => {
        ui.hide.delete(uid);
        node.remove();
        refresh();
      });
    }
    await pause(520);
    ui.hideFoeBack = 0;
    refresh();
  }

  // ---- turns ----------------------------------------------------------------------------------

  async function beginTurn(mine) {
    if (mine !== epoch || state.winner !== null) return;
    const side = state.active;
    const events = startTurn(state);
    ui.canAct = false;
    clearSelection();
    for (const event of events) if (event.type === 'draw' && event.side === 0 && !event.burned) ui.hide.add(event.uid);
    refresh();
    sfx.turn();
    status(side === 0 ? 'Your turn.' : "The Rival's turn.");
    await fx.banner(side === 0 ? `YOUR TURN<small>Energy ${state.players[0].energy}</small>` : `RIVAL'S TURN<small>Watch the table</small>`, side === 0 ? '' : 'rival', 1000);
    if (mine !== epoch) return;
    await showEvents(events, mine);
    if (mine !== epoch) return;
    if (side === 0) {
      ui.canAct = true;
      refresh();
      view.setHint('Click a card, then a lane. Space ends your turn.');
    } else {
      await rivalTurn(mine);
    }
  }

  async function rivalTurn(mine) {
    for (let step = 0; step < 12; step++) {
      await pause(650);
      if (mine !== epoch) return;
      const play = chooseRivalPlay(state, 1, noise);
      if (!play) break;
      await performPlay(1, play.uid, play.target, mine);
      if (state.winner !== null) return finish(mine);
    }
    await pause(350);
    await finishTurn(1, mine);
  }

  async function finishTurn(side, mine) {
    ui.canAct = false;
    clearSelection();
    view.setHint('');
    refresh();
    await runCombat(side, mine);
    if (mine !== epoch) return;
    if (state.winner !== null) return finish(mine);
    passTurn(state);
    await pause(250);
    await beginTurn(mine);
  }

  async function runCombat(side, mine) {
    const dir = side === 0 ? -1 : 1;
    for (let lane = 0; lane < LANES; lane++) {
      if (mine !== epoch) return;
      const attacker = state.players[side].lanes[lane];
      if (!attacker) continue;
      const slot = view.slotEl(side, lane);
      const realCard = slot.querySelector('.card');
      const rect = fx.rectOf(slot);
      const snapshot = { ...attacker };
      const live = realCard ? Number(realCard.dataset.uid) : attacker.uid;
      const clone = cardFace(attacker.id, snapshot, { kin: kinBonus(state, side, lane) });
      if (realCard) realCard.style.visibility = 'hidden';
      const events = strikeLane(state, side, lane);
      ui.hide.add(live);
      const lungeRun = fx.lunge(clone, rect, dir * 118, {});
      const animation = await lungeRun;
      refresh();
      sfx.hit();
      if (events.some((e) => e.type === 'die' && e.side === side && e.lane === lane)) clone.remove();
      const effects = showEvents(events, mine, { combat: true });
      await Promise.all([animation.finished.catch(() => {}), effects]);
      clone.remove();
      ui.hide.delete(live);
      refresh();
      if (state.winner !== null) return;
      await pause(180);
    }
  }

  // ---- playing cards --------------------------------------------------------------------------

  /** Play a card for either side with its full animation. */
  async function performPlay(side, uid, target, mine) {
    const card = state.players[side].hand.find((c) => c.uid === uid);
    const def = CARDS[card.id];
    let from;
    if (side === 0) {
      const handNode = view.handEl(uid);
      from = handNode ? fx.rectOf(handNode) : { x: 600, y: 520, w: 142, h: 198 };
    } else {
      const backs = view.foeHandEl().querySelectorAll('.card');
      const back = backs[Math.floor(backs.length / 2)] || backs[0];
      const box = back ? fx.rectOf(back) : { x: 600, y: 0, w: 72, h: 100 };
      from = { x: box.x, y: Math.max(box.y, -20), w: box.w, h: box.h };
    }
    const events = playCard(state, side, uid, target);
    if (!events) return;
    const playEvent = events.find((e) => e.type === 'play');
    describePlay(side, def, playEvent);
    ui.canAct = false;
    for (const event of events) {
      if (event.type === 'draw' && event.side === 0 && !event.burned) ui.hide.add(event.uid);
    }
    if (def.kind === 'unit') ui.hide.add(uid);
    if (side === 1) ui.hideFoeBack = 0;
    refresh();
    if (side === 1) refreshFoeHandHidden();

    const stageTarget = def.kind === 'unit' ? fx.rectOf(view.slotEl(side, target.lane)) : { x: 569, y: 190, w: 142, h: 198 };
    const node = side === 0 ? cardFace(card.id) : cardBack();
    sfx.select();
    if (side === 0) await fx.fly(node, from, stageTarget, { ms: def.kind === 'unit' ? 480 : 520, lift: 60, spin: def.kind === 'unit' ? -6 : 0, scaleTo: def.kind === 'unit' ? 1 : 1.25 });
    else await fx.flyAndFlip(node, from, stageTarget, () => swapToFace(node, card.id), { ms: 700 });
    if (mine !== epoch) return;

    if (def.kind === 'unit') {
      ui.hide.delete(uid);
      refresh();
      node.remove();
      sfx.land();
      const center = fx.centerOf(stageTarget);
      const house = HOUSES[def.house];
      fx.ripple(center, house.light);
      fx.burst(center, house.color, 18, { radius: 90 });
      if (playEvent.bonus > 0) chainFlourish(center, playEvent.bonus, house);
      await pause(260);
    } else {
      sfx.spell();
      const house = HOUSES[def.house];
      fx.burst(fx.centerOf(stageTarget), house.light, 26, { radius: 130, ms: 900 });
      if (playEvent.bonus > 0) chainFlourish(fx.centerOf(stageTarget), playEvent.bonus, house);
      await pause(520);
      node.animate([{ opacity: 1, transform: 'scale(1.25)' }, { opacity: 0, transform: 'scale(1.7)' }], { duration: 300, fill: 'both' }).finished.then(() => node.remove(), () => node.remove());
    }
    await showEvents(events.filter((e) => e.type !== 'play'), mine);
    if (side === 0 && mine === epoch && state.winner === null) {
      ui.canAct = true;
      refresh();
    }
  }

  function swapToFace(node, id) {
    const face = cardFace(id);
    node.className = 'fx-card ' + face.className;
    node.innerHTML = face.innerHTML;
    node.setAttribute('data-id', id);
  }

  function refreshFoeHandHidden() {
    ui.hideFoeBack = 0;
  }

  function chainFlourish(point, level, house) {
    sfx.chain(level);
    fx.floatText({ x: point.x, y: point.y - 70 }, `${house.name} Chain +${level}!`, 'chain', { rise: 70, ms: 1300 });
  }

  function describePlay(side, def, playEvent) {
    const who = side === 0 ? 'You' : 'Rival';
    const kind = side === 0 ? 'you' : 'foe';
    const lane = def.kind === 'unit' ? ` in lane ${playEvent.lane + 1}` : '';
    const chain = playEvent.bonus > 0 ? ` (chain +${playEvent.bonus})` : '';
    view.log(`${who} ${def.kind === 'unit' ? 'summon' : 'cast'}${side === 0 ? '' : 's'} ${def.name}${lane}${chain}`, kind);
  }

  // ---- showing what happened ------------------------------------------------------------------

  function pointFor(side, lane) {
    if (lane === 'face') {
      const box = fx.rectOf(view.panelEl(side).querySelector('.life .heart'));
      return fx.centerOf(box);
    }
    return fx.centerOf(fx.rectOf(view.slotEl(side, lane)));
  }

  /** Play the visible part of each event in order: numbers, sparks, deaths and draws. */
  async function showEvents(events, mine, { combat = false } = {}) {
    for (const event of events) {
      if (mine !== epoch) return;
      switch (event.type) {
        case 'damage': {
          const point = pointFor(event.side, event.lane);
          fx.floatText(point, `-${event.amount}`, 'dmg', { rise: 64 });
          fx.burst(point, '#ff6b5e', 12, { radius: 70 });
          if (event.lane === 'face') {
            const panel = view.panelEl(event.side);
            panel.classList.remove('pulse-hit');
            void panel.offsetWidth;
            panel.classList.add('pulse-hit');
            fx.shakeStage();
            view.log(`${event.side === 0 ? 'You take' : 'Rival takes'} ${event.amount}`, event.side === 0 ? 'you' : 'foe');
          }
          if (!combat) sfx.hit();
          await pause(combat ? 120 : 260);
          break;
        }
        case 'heal':
          if (event.amount > 0) {
            fx.floatText(pointFor(event.side, event.lane), `+${event.amount}`, 'heal');
            sfx.heal();
            await pause(260);
          }
          break;
        case 'buff':
          fx.floatText(pointFor(event.side, event.lane), `${event.atk ? '+' + event.atk + '/' : '+0/'}+${event.hp}`, 'buff');
          fx.burst(pointFor(event.side, event.lane), '#ffe27a', 10, { radius: 60 });
          await pause(200);
          break;
        case 'debuff':
          if (event.atk > 0) {
            fx.floatText(pointFor(event.side, event.lane), `-${event.atk} ATK`, 'debuff');
            fx.burst(pointFor(event.side, event.lane), '#b98aff', 12, { radius: 60 });
            await pause(220);
          }
          break;
        case 'die': {
          const slot = view.slotEl(event.side, event.lane);
          const rect = fx.rectOf(slot);
          const ghost = cardFace(event.unit.id, { ...event.unit, hp: Math.max(0, event.unit.hp) }, { kin: 0 });
          sfx.die();
          fx.shakeStage();
          view.log(`${CARDS[event.unit.id].name} falls`, event.side === 0 ? 'you' : 'foe');
          await fx.dissolve(ghost, rect, HOUSES[CARDS[event.unit.id].house].color);
          break;
        }
        case 'draw':
          await showDraw(event, mine);
          break;
        default:
          break;
      }
    }
  }

  async function showDraw(event, mine) {
    if (event.side === 1) {
      sfx.draw();
      return;
    }
    if (event.burned) {
      fx.floatText(fx.centerOf(fx.rectOf(view.deckEl(0))), 'Hand full: burned', 'note');
      return;
    }
    const target = view.handEl(event.uid);
    if (!target) {
      ui.hide.delete(event.uid);
      return;
    }
    const to = fx.rectOf(target);
    const deckRect = fx.rectOf(view.deckEl(0));
    const node = cardFace(event.id);
    sfx.draw();
    await fx.fly(node, { x: deckRect.x + 20, y: deckRect.y, w: 60, h: 84 }, { x: to.x, y: to.y, w: 142, h: 198 }, { ms: 420, lift: 70, spin: -10 });
    if (mine !== epoch) return;
    ui.hide.delete(event.uid);
    node.remove();
    refresh();
  }

  // ---- the player's choices -------------------------------------------------------------------

  function clearSelection() {
    ui.selectedUid = null;
    ui.validTargets = [];
    ui.focus = null;
  }

  function selectCard(uid) {
    if (!ui.canAct || state.winner !== null) return;
    const card = state.players[0].hand.find((c) => c.uid === uid);
    if (!card) return;
    const def = CARDS[card.id];
    if (ui.selectedUid === uid) {
      if (targetsFor(state, 0, card).needs === 'none') return commitPlay(uid, null);
      clearSelection();
      view.setHint('');
      refresh();
      return;
    }
    const info = targetsFor(state, 0, card);
    if (!info.affordable || (info.needs !== 'none' && info.options.length === 0)) {
      sfx.nope();
      const me = state.players[0];
      view.setHint(me.energy < def.cost ? `${def.name} costs ${def.cost} energy; you have ${me.energy}.` : `${def.name} has no target right now.`);
      setTimeout(() => view.setHint(''), 1800);
      return;
    }
    sfx.select();
    ui.selectedUid = uid;
    ui.validTargets = info.options;
    ui.focus = info.options[0] || null;
    view.setHint(info.needs === 'lane' ? `Choose an empty lane for ${def.name}.` : info.needs === 'target' ? `Choose a target for ${def.name}.` : `Click ${def.name} again or press Enter to cast it.`);
    refresh();
  }

  function chooseTarget(target) {
    if (!ui.canAct || ui.selectedUid === null) return false;
    const ok = ui.validTargets.some((t) => t.side === target.side && (target.face ? !!t.face : !t.face && t.lane === target.lane));
    if (!ok) {
      sfx.nope();
      return false;
    }
    commitPlay(ui.selectedUid, target.face ? { side: target.side, face: true } : { side: target.side, lane: target.lane });
    return true;
  }

  function commitPlay(uid, target) {
    const mine = epoch;
    clearSelection();
    view.setHint('');
    ui.canAct = false;
    refresh();
    performPlay(0, uid, target, mine).then(() => {
      if (state.winner !== null && mine === epoch) finish(mine);
    });
  }

  /** Drop a dragged card: onto a lane or a target, or onto the table for a spell that needs none. */
  function dropCard(uid, target) {
    if (!ui.canAct) return;
    const card = state.players[0].hand.find((c) => c.uid === uid);
    if (!card) return;
    const info = targetsFor(state, 0, card);
    if (!info.affordable) {
      sfx.nope();
      return;
    }
    if (info.needs === 'none' && target === 'table') return commitPlay(uid, null);
    if (info.needs !== 'none' && target && target !== 'table') {
      ui.selectedUid = uid;
      ui.validTargets = info.options;
      if (!chooseTarget(target)) clearSelection();
    }
  }

  function cancel() {
    if (ui.selectedUid === null) return;
    clearSelection();
    view.setHint('');
    refresh();
  }

  /** Move keyboard focus among the valid targets: dir is -1 or 1. */
  function moveFocus(dir) {
    if (ui.validTargets.length === 0) return;
    const index = ui.validTargets.findIndex((t) => ui.focus && t.side === ui.focus.side && t.lane === ui.focus.lane && !!t.face === !!ui.focus.face);
    ui.focus = ui.validTargets[(index + dir + ui.validTargets.length) % ui.validTargets.length];
    sfx.select();
    refresh();
  }

  function confirmFocus() {
    if (ui.selectedUid === null) return false;
    const card = state.players[0].hand.find((c) => c.uid === ui.selectedUid);
    if (targetsFor(state, 0, card).needs === 'none') {
      commitPlay(ui.selectedUid, null);
      return true;
    }
    if (ui.focus) return chooseTarget(ui.focus);
    return false;
  }

  function handUidAt(index) {
    const card = state.players[0].hand[index];
    return card ? card.uid : null;
  }

  function endTurn() {
    if (!ui.canAct || state.active !== 0 || state.winner !== null) return;
    sfx.select();
    finishTurn(0, epoch);
  }

  // ---- the result -----------------------------------------------------------------------------

  async function finish(mine) {
    if (mine !== epoch) return;
    ui.canAct = false;
    clearSelection();
    refresh();
    view.setHint('');
    const won = state.winner === 0;
    await pause(900);
    if (mine !== epoch) return;
    fx.shakeStage();
    if (won) {
      sfx.win();
      stopShower = startConfetti(confettiCanvas);
    } else {
      sfx.lose();
      stopShower = startEmbers(confettiCanvas);
    }
    status(won ? 'Victory!' : 'Defeat.');
    showResult({
      won,
      stats: { turns: state.players[0].turns, life: state.players[0].life, rivalLife: state.players[1].life, deck: playerDeck.name },
      onRematch: () => rematch(),
      onChange: () => onChangeDeck(),
    });
  }

  function rematch() {
    onRematch(playerDeck);
  }

  /** Abandon the duel in progress: every pending animation step sees the new epoch and stops. */
  function stopAll() {
    epoch += 1;
    if (stopShower) stopShower();
    stopShower = null;
    Object.assign(ui, freshUi());
    state = null;
    document.getElementById('fx').innerHTML = '';
  }

  return {
    start,
    stopAll,
    rematch,
    selectCard,
    chooseTarget,
    dropCard,
    cancel,
    moveFocus,
    confirmFocus,
    endTurn,
    handUidAt,
    get state() {
      return state;
    },
    get ui() {
      return ui;
    },
    get busy() {
      return !ui.canAct;
    },
    refresh,
    cloneState: () => cloneState(state),
    wait,
  };
}
