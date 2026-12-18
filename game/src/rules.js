// The rules of Lanternfall as plain functions over a plain state object: no DOM, no timers.
// The browser, the opponent and the balance script all call these same functions.
//
// A game: two players (0 = you, 1 = the rival), 20 life each, three lanes each. On your turn you refill
// energy, draw a card, play units into empty lanes and cast spells, then your units strike the lane
// across from them. Playing a card of the same house as your previous play this turn builds a Chain
// (+1, then +2) that strengthens it, and units of one house standing side by side bond for +1 attack each.

import { CARDS } from './cards.js';
import { makeRng } from './rng.js';

export const LANES = 3;
export const START_LIFE = 25;
export const START_HAND = 4;
export const HAND_MAX = 7;
export const MAX_ENERGY = 8;
export const CHAIN_CAP = 2;

/** One random float in [0, 1) drawn from the state's own seed, so cloned states replay identically. */
function random(state) {
  const rng = makeRng(state.rngState);
  const value = rng();
  state.rngState = rng.state();
  return value;
}

function shuffleInPlace(state, items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random(state) * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
}

function newPlayer(name, deckIds, state) {
  const deck = deckIds.map((id) => ({ uid: state.nextUid++, id }));
  shuffleInPlace(state, deck);
  return {
    name,
    life: START_LIFE,
    energy: 0,
    maxEnergy: 0,
    turns: 0,
    deck,
    hand: [],
    discard: [],
    lanes: Array(LANES).fill(null),
    chain: { house: null, count: 0 },
  };
}

/** Start a game: the shuffled decks are dealt a hand each. The player who moves first is `first`. */
export function newGame({ seed, deckIds, names = ['You', 'The Rival'], first = 0 }) {
  const state = { rngState: seed >>> 0, nextUid: 1, turn: 0, active: first, first, winner: null, players: [], flags: {} };
  state.players = [newPlayer(names[0], deckIds[0], state), newPlayer(names[1], deckIds[1], state)];
  const events = [];
  for (let side = 0; side < 2; side++) {
    for (let i = 0; i < START_HAND + (side === first ? 0 : 1); i++) drawCard(state, side, events);
  }
  return { state, events };
}

export const other = (side) => 1 - side;
export const cardOf = (instance) => CARDS[instance.id];

/** Draw one card; a full hand burns the card, an empty deck reshuffles the discard pile. */
export function drawCard(state, side, events) {
  const player = state.players[side];
  if (player.deck.length === 0) {
    player.deck = player.discard.splice(0);
    shuffleInPlace(state, player.deck);
  }
  const card = player.deck.shift();
  if (!card) return null;
  if (player.hand.length >= HAND_MAX) {
    player.discard.push(card);
    events.push({ type: 'draw', side, uid: card.uid, id: card.id, burned: true });
    return null;
  }
  player.hand.push(card);
  events.push({ type: 'draw', side, uid: card.uid, id: card.id, burned: false });
  return card;
}

/** Begin the active player's turn: energy refills one higher, the chain resets, one card is drawn. */
export function startTurn(state) {
  const events = [];
  const side = state.active;
  const player = state.players[side];
  state.turn += 1;
  player.turns += 1;
  // The player who moves second starts with one more energy to even the first-move edge.
  const lanternBonus = side !== state.first && player.turns <= 2 ? 1 : 0;
  player.maxEnergy = Math.min(MAX_ENERGY, player.turns + 2 + lanternBonus);
  player.energy = player.maxEnergy;
  player.chain = { house: null, count: 0 };
  drawCard(state, side, events);
  events.push({ type: 'turn', side, turn: state.turn, energy: player.energy });
  return events;
}

/** Hand the turn to the other player. */
export function passTurn(state) {
  state.active = other(state.active);
}

// ---- reading the board -----------------------------------------------------------------------

/** Attack of the unit in a lane including its kin bonus: +1 for each neighbouring unit of the same house. */
export function effectiveAttack(state, side, lane) {
  const unit = state.players[side].lanes[lane];
  if (!unit) return 0;
  return Math.max(0, unit.atk + kinBonus(state, side, lane));
}

export function kinBonus(state, side, lane) {
  const lanes = state.players[side].lanes;
  const unit = lanes[lane];
  if (!unit) return 0;
  let bonus = 0;
  for (const next of [lane - 1, lane + 1]) {
    const neighbour = lanes[next];
    if (neighbour && CARDS[neighbour.id].house === CARDS[unit.id].house) bonus += 1;
  }
  return bonus;
}

export function thornsOf(unit) {
  const keyword = CARDS[unit.id].keyword;
  return keyword && keyword.type === 'thorns' ? keyword.n : 0;
}

/** The chain bonus the next card of `house` would receive from the player's plays this turn. */
export function chainBonusFor(state, side, house) {
  const chain = state.players[side].chain;
  return chain.house === house ? Math.min(chain.count, CHAIN_CAP) : 0;
}

/** What the unit in (side, lane) will do when it strikes: used for the lane forecast chips. */
export function forecastLane(state, side, lane) {
  const attacker = state.players[side].lanes[lane];
  if (!attacker) return null;
  const defender = state.players[other(side)].lanes[lane];
  const power = effectiveAttack(state, side, lane);
  if (!defender) return { kind: 'face', power };
  const counter = effectiveAttack(state, other(side), lane) + thornsOf(defender);
  const kills = power >= defender.hp;
  const dies = counter >= attacker.hp;
  if (kills && dies) return { kind: 'trade', power, counter };
  if (kills) return { kind: 'kills', power, counter };
  if (dies) return { kind: 'dies', power, counter };
  return { kind: 'clash', power, counter };
}

// ---- playing cards ---------------------------------------------------------------------------

/** Every legal target for a hand card: lanes for units, units or faces for spells, or none. */
export function targetsFor(state, side, card) {
  const me = state.players[side];
  const foe = state.players[other(side)];
  const def = CARDS[card.id];
  if (me.energy < def.cost) return { needs: 'none', options: [], affordable: false };
  if (def.kind === 'unit') {
    const lanes = [];
    for (let lane = 0; lane < LANES; lane++) if (!me.lanes[lane]) lanes.push({ side, lane });
    return { needs: 'lane', options: lanes, affordable: true };
  }
  const units = (owner) => state.players[owner].lanes.map((u, lane) => (u ? { side: owner, lane } : null)).filter(Boolean);
  const bonus = chainBonusFor(state, side, def.house);
  switch (def.target) {
    case 'enemy-any':
      return { needs: 'target', options: [...units(other(side)), { side: other(side), face: true }], affordable: true };
    case 'enemy-unit': {
      const options = units(other(side)).filter((t) => def.effect !== 'wither' || effectiveAttack(state, t.side, t.lane) <= def.power + bonus);
      return { needs: 'target', options, affordable: options.length > 0 };
    }
    case 'ally-unit': {
      const options = units(side);
      return { needs: 'target', options, affordable: options.length > 0 };
    }
    case 'ally-any':
      return { needs: 'target', options: [...units(side), { side, face: true }], affordable: true };
    default:
      return { needs: 'none', options: [], affordable: true, foeUnits: foe.lanes.some(Boolean) };
  }
}

export function canPlay(state, side, card) {
  if (state.winner !== null || state.active !== side) return false;
  const info = targetsFor(state, side, card);
  if (!info.affordable) return false;
  return info.needs === 'none' || info.options.length > 0;
}

function sameTarget(a, b) {
  return !!a && !!b && a.side === b.side && (a.face ? !!b.face : a.lane === b.lane && !b.face);
}

/** Play a hand card (by uid) with an optional target; returns the events it caused, or null if illegal. */
export function playCard(state, side, uid, target) {
  const me = state.players[side];
  const index = me.hand.findIndex((c) => c.uid === uid);
  if (index < 0 || state.winner !== null || state.active !== side) return null;
  const card = me.hand[index];
  const def = CARDS[card.id];
  const info = targetsFor(state, side, card);
  if (!info.affordable) return null;
  if (info.needs !== 'none' && !info.options.some((option) => sameTarget(option, target))) return null;

  const events = [];
  const bonus = chainBonusFor(state, side, def.house);
  me.energy -= def.cost;
  me.hand.splice(index, 1);
  me.chain = me.chain.house === def.house ? { house: def.house, count: me.chain.count + 1 } : { house: def.house, count: 1 };

  if (def.kind === 'unit') {
    const unit = { uid: card.uid, id: card.id, atk: def.atk + bonus, hp: def.hp, maxHp: def.hp, owner: side };
    me.lanes[target.lane] = unit;
    events.push({ type: 'play', side, uid, id: card.id, lane: target.lane, bonus, kind: 'unit' });
    runKeyword(state, side, target.lane, events);
  } else {
    events.push({ type: 'play', side, uid, id: card.id, lane: null, bonus, kind: 'spell', target });
    castSpell(state, side, def, bonus, target, events);
    me.discard.push(card);
  }
  checkWinner(state, events);
  return events;
}

function runKeyword(state, side, lane, events) {
  const unit = state.players[side].lanes[lane];
  const keyword = CARDS[unit.id].keyword;
  if (!keyword) return;
  const foeSide = other(side);
  if (keyword.type === 'scorch') damageFace(state, foeSide, keyword.n, events);
  if (keyword.type === 'tidecall') for (let i = 0; i < keyword.n; i++) drawCard(state, side, events);
  if (keyword.type === 'hex') {
    const victim = state.players[foeSide].lanes[lane];
    if (victim) {
      const lost = Math.min(victim.atk, keyword.n);
      victim.atk -= lost;
      events.push({ type: 'debuff', side: foeSide, lane, atk: lost });
    }
  }
}

function castSpell(state, side, def, bonus, target, events) {
  const foeSide = other(side);
  const power = def.power + bonus;
  switch (def.effect) {
    case 'bolt':
      if (target.face) damageFace(state, target.side, power, events);
      else damageUnit(state, target.side, target.lane, power, events);
      break;
    case 'storm':
      for (let lane = 0; lane < LANES; lane++) if (state.players[foeSide].lanes[lane]) damageUnit(state, foeSide, lane, power, events);
      break;
    case 'draw':
      for (let i = 0; i < power; i++) drawCard(state, side, events);
      break;
    case 'heal':
      healTarget(state, target, power, events);
      drawCard(state, side, events);
      break;
    case 'grow': {
      const unit = state.players[target.side].lanes[target.lane];
      unit.atk += def.power + bonus;
      unit.hp += def.power + 1 + bonus;
      unit.maxHp += def.power + 1 + bonus;
      events.push({ type: 'buff', side: target.side, lane: target.lane, atk: def.power + bonus, hp: def.power + 1 + bonus });
      break;
    }
    case 'bloom':
      for (let lane = 0; lane < LANES; lane++) {
        const unit = state.players[side].lanes[lane];
        if (!unit) continue;
        unit.hp += power;
        unit.maxHp += power;
        events.push({ type: 'buff', side, lane, atk: 0, hp: power });
      }
      drawCard(state, side, events);
      break;
    case 'wither':
      killUnit(state, target.side, target.lane, events);
      break;
    case 'eclipse':
      for (let lane = 0; lane < LANES; lane++) {
        const unit = state.players[foeSide].lanes[lane];
        if (!unit) continue;
        const lost = Math.min(unit.atk, power);
        unit.atk -= lost;
        events.push({ type: 'debuff', side: foeSide, lane, atk: lost });
      }
      break;
    default:
      throw new Error('unknown spell effect ' + def.effect);
  }
}

function healTarget(state, target, amount, events) {
  if (target.face) {
    const player = state.players[target.side];
    const healed = Math.min(amount, START_LIFE - player.life);
    player.life += healed;
    events.push({ type: 'heal', side: target.side, lane: 'face', amount: healed });
  } else {
    const unit = state.players[target.side].lanes[target.lane];
    const healed = Math.min(amount, unit.maxHp - unit.hp);
    unit.hp += healed;
    events.push({ type: 'heal', side: target.side, lane: target.lane, amount: healed });
  }
}

// ---- damage ----------------------------------------------------------------------------------

export function damageFace(state, side, amount, events) {
  if (amount <= 0) return;
  state.players[side].life -= amount;
  events.push({ type: 'damage', side, lane: 'face', amount });
  checkWinner(state, events);
}

export function damageUnit(state, side, lane, amount, events) {
  const unit = state.players[side].lanes[lane];
  if (!unit || amount <= 0) return;
  unit.hp -= amount;
  events.push({ type: 'damage', side, lane, amount });
  if (unit.hp <= 0) killUnit(state, side, lane, events);
}

export function killUnit(state, side, lane, events) {
  const player = state.players[side];
  const unit = player.lanes[lane];
  if (!unit) return;
  player.lanes[lane] = null;
  player.discard.push({ uid: unit.uid, id: unit.id });
  events.push({ type: 'die', side, lane, unit: { ...unit } });
}

function checkWinner(state, events) {
  if (state.winner !== null) return;
  for (let side = 0; side < 2; side++) {
    if (state.players[side].life <= 0) {
      state.winner = other(side);
      events.push({ type: 'over', winner: state.winner });
      return;
    }
  }
}

// ---- combat ----------------------------------------------------------------------------------

/**
 * The unit in (side, lane) strikes. Across from an enemy unit both hit each other at once (the defender's
 * Thorns add to the wound the striker takes); across from an empty lane the strike lands on the enemy's life.
 */
export function strikeLane(state, side, lane) {
  const events = [];
  const attacker = state.players[side].lanes[lane];
  if (!attacker || state.winner !== null) return events;
  const foeSide = other(side);
  const defender = state.players[foeSide].lanes[lane];
  const power = effectiveAttack(state, side, lane);
  if (!defender) {
    events.push({ type: 'strike', side, lane, face: true, power });
    damageFace(state, foeSide, power, events);
    return events;
  }
  const counter = effectiveAttack(state, foeSide, lane);
  const thorns = thornsOf(defender);
  events.push({ type: 'strike', side, lane, face: false, power });
  damageUnit(state, foeSide, lane, power, events);
  damageUnit(state, side, lane, counter + thorns, events);
  return events;
}

// ---- helpers for the opponent and the balance script --------------------------------------------

/** Every legal (card, target) play for a side right now. */
export function listPlays(state, side) {
  const plays = [];
  for (const card of state.players[side].hand) {
    if (!canPlay(state, side, card)) continue;
    const info = targetsFor(state, side, card);
    if (info.needs === 'none') plays.push({ uid: card.uid, target: null });
    else for (const target of info.options) plays.push({ uid: card.uid, target });
  }
  return plays;
}

export function cloneState(state) {
  return structuredClone(state);
}
