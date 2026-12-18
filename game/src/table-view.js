// The table on screen: lanes, panels, hands, the lane forecast chips and the game log.
// `render(state, ui)` makes the page match a game state; it never changes the state itself.

import { CARDS, DECKS, HOUSES } from './cards.js';
import { cardBack, cardFace, el } from './card-view.js';
import { glyphSvg, heartSvg } from './card-art.js';
import { HAND_MAX, LANES, START_LIFE, forecastLane, kinBonus } from './rules.js';

export const LANE_LEFT = (lane) => 569 + (lane - 1) * 176;
const HAND_CENTER = 640;
const HAND_SPAN = 740;

function panelHtml(side, name, deckName, houses) {
  const glyphs = houses.map((house) => glyphSvg(HOUSES[house].glyph)).join('');
  return `
    <aside class="panel ${side}" data-side="${side}">
      <div class="who">
        <div class="avatar">${glyphs}</div>
        <div><h3>${name}</h3><small>${deckName}</small></div>
      </div>
      <div class="life"><div class="heart">${heartSvg}<b data-life>25</b></div><div class="bar"><i data-bar></i></div></div>
      <div class="energy" data-energy></div>
      <div class="counts"><span>Deck <b data-deck>0</b></span><span>Hand <b data-hand>0</b></span><span>Spent <b data-spent>0</b></span></div>
    </aside>`;
}

/** Build the static table and return the controller used by the game session. */
export function createTableView(root) {
  root.innerHTML = `
    <div class="backdrop"></div>
    <div class="lantern" style="left:330px"></div><div class="lantern" style="left:904px"></div>
    <div id="foe-hand"></div>
    <div class="hint" id="hint"></div>
    <div id="hand"></div>
    <div id="side-panels"></div>`;
  const side = root.querySelector('#side-panels');
  const slots = [[], []];
  const clashes = [];
  for (let lane = 0; lane < LANES; lane++) {
    const laneEl = el(`<div class="lane" style="left:${LANE_LEFT(lane)}px"><div class="slot foe" data-side="1" data-lane="${lane}"><span class="lane-mark">${lane + 1}</span></div><div class="slot you" data-side="0" data-lane="${lane}"><span class="lane-mark">${lane + 1}</span></div></div>`);
    root.insertBefore(laneEl, root.querySelector('#foe-hand'));
    slots[1][lane] = laneEl.querySelector('.slot.foe');
    slots[0][lane] = laneEl.querySelector('.slot.you');
    const clash = el(`<div class="clash" style="left:${LANE_LEFT(lane)}px"><span class="chip theirs"></span><span class="chip mine"></span></div>`);
    root.insertBefore(clash, root.querySelector('#foe-hand'));
    clashes[lane] = clash;
  }
  side.innerHTML = `
    <div class="side">
      <div class="turnbox"><div class="turn-no" data-turn-no>Turn 1</div><div class="turn-who" data-turn-who>Your turn</div></div>
      <div class="chainbox" data-chain><span>Chain</span><span class="pips"><i></i><i></i></span></div>
      <div class="log" data-log></div>
    </div>
    <button class="endturn" data-endturn>End Turn<small>SPACE</small></button>
    <div class="tools"><button data-help>How to play (H)</button><button data-mute>Sound (M)</button></div>`;

  const panels = [null, null];
  const handLayer = root.querySelector('#hand');
  const foeHandLayer = root.querySelector('#foe-hand');
  const hint = root.querySelector('#hint');
  const handCards = new Map();
  const foeBacks = [];

  function mountPanels(playerDeck, rivalDeck) {
    root.querySelectorAll('.panel').forEach((panel) => panel.remove());
    root.appendChild(el(panelHtml('foe', 'The Rival', rivalDeck.name, rivalDeck.houses)));
    root.appendChild(el(panelHtml('you', 'You', playerDeck.name, playerDeck.houses)));
    panels[1] = root.querySelector('.panel.foe');
    panels[0] = root.querySelector('.panel.you');
  }

  function renderPanel(state, who, ui) {
    const player = state.players[who];
    const panel = panels[who];
    panel.querySelector('[data-life]').textContent = String(Math.max(0, player.life));
    panel.querySelector('[data-bar]').style.width = Math.max(0, (player.life / START_LIFE) * 100) + '%';
    panel.querySelector('[data-deck]').textContent = String(player.deck.length);
    panel.querySelector('[data-hand]').textContent = String(player.hand.length);
    panel.querySelector('[data-spent]').textContent = String(player.discard.length);
    const energy = panel.querySelector('[data-energy]');
    let gems = '<span class="label">Energy</span>';
    for (let i = 0; i < Math.max(player.maxEnergy, 3); i++) gems += `<span class="gem ${i < player.energy ? '' : 'empty'}"></span>`;
    gems += `<b style="margin-left:4px;font-size:14px">${player.energy}/${player.maxEnergy}</b>`;
    energy.innerHTML = gems;
    panel.classList.toggle('active', state.active === who && state.winner === null);
    panel.classList.toggle('valid', ui.validTargets.some((t) => t.face && t.side === who));
  }

  function slotLabel(sideIndex, lane) {
    return slots[sideIndex][lane];
  }

  function renderLanes(state, ui) {
    for (let who = 0; who < 2; who++) {
      for (let lane = 0; lane < LANES; lane++) {
        const slot = slots[who][lane];
        const unit = state.players[who].lanes[lane];
        const existing = slot.querySelector('.card');
        if (existing) existing.remove();
        if (unit) {
          const card = cardFace(unit.id, unit, { kin: kinBonus(state, who, lane) });
          card.dataset.uid = String(unit.uid);
          if (ui.hide.has(unit.uid)) card.style.visibility = 'hidden';
          slot.appendChild(card);
        }
        const valid = ui.validTargets.some((t) => !t.face && t.side === who && t.lane === lane);
        slot.classList.toggle('valid', valid);
        slot.classList.toggle('focus', !!ui.focus && !ui.focus.face && ui.focus.side === who && ui.focus.lane === lane);
      }
    }
    for (let lane = 0; lane < LANES; lane++) {
      const mine = forecastLane(state, 0, lane);
      const theirs = forecastLane(state, 1, lane);
      const line = (forecast, arrow) => (forecast ? `${arrow} ${chipText(forecast)}` : '');
      const mineChip = clashes[lane].querySelector('.mine');
      const theirChip = clashes[lane].querySelector('.theirs');
      mineChip.textContent = line(mine, '▲');
      theirChip.textContent = line(theirs, '▼');
      mineChip.className = 'chip mine ' + (mine ? mine.kind : '');
      theirChip.className = 'chip theirs ' + (theirs && theirs.kind === 'face' ? 'face' : '');
    }
  }

  function chipText(forecast) {
    switch (forecast.kind) {
      case 'face':
        return `${forecast.power} to face`;
      case 'kills':
        return `${forecast.power} kills it`;
      case 'trade':
        return 'trades';
      case 'dies':
        return 'falls';
      default:
        return `${forecast.power} bruises`;
    }
  }

  function renderHand(state, ui) {
    const me = state.players[0];
    const n = me.hand.length;
    const spacing = n > 1 ? Math.min(124, (HAND_SPAN - 142) / (n - 1)) : 0;
    const live = new Set(me.hand.map((c) => c.uid));
    for (const [uid, node] of handCards) {
      if (!live.has(uid)) {
        node.remove();
        handCards.delete(uid);
      }
    }
    me.hand.forEach((card, i) => {
      let node = handCards.get(card.uid);
      if (!node) {
        node = cardFace(card.id);
        node.dataset.uid = String(card.uid);
        handLayer.appendChild(node);
        handCards.set(card.uid, node);
      }
      const offset = i - (n - 1) / 2;
      node.style.left = HAND_CENTER - 71 + offset * spacing + 'px';
      node.style.zIndex = String(10 + i);
      node.style.transform = `translateY(${Math.abs(offset) ** 2 * 2.2}px) rotate(${offset * 2.4}deg)`;
      const def = CARDS[card.id];
      const affordable = state.active === 0 && state.winner === null && me.energy >= def.cost;
      node.classList.toggle('unaffordable', me.energy < def.cost && state.active === 0);
      node.classList.toggle('playable', affordable && ui.canAct && ui.playable.has(card.uid));
      node.classList.toggle('selected', ui.selectedUid === card.uid);
      node.style.visibility = ui.hide.has(card.uid) ? 'hidden' : 'visible';
    });
    handLayer.classList.toggle('locked', !ui.canAct);
  }

  function renderFoeHand(state, ui) {
    const n = state.players[1].hand.length;
    while (foeBacks.length < n) {
      const back = cardBack();
      foeHandLayer.appendChild(back);
      foeBacks.push(back);
    }
    while (foeBacks.length > n) foeBacks.pop().remove();
    foeBacks.forEach((back, i) => {
      const offset = i - (n - 1) / 2;
      back.style.left = 640 - 36 + offset * 52 + 'px';
      back.style.transform = `rotate(${offset * -3}deg) translateY(${Math.abs(offset) ** 2 * 2}px)`;
    });
    if (ui.hideFoeBack) foeBacks.slice(foeBacks.length - ui.hideFoeBack).forEach((back) => (back.style.visibility = 'hidden'));
    else foeBacks.forEach((back) => (back.style.visibility = 'visible'));
  }

  function renderSide(state, ui) {
    root.querySelector('[data-turn-no]').textContent = `Turn ${Math.max(1, state.turn)}`;
    const who = root.querySelector('[data-turn-who]');
    const box = root.querySelector('.turnbox');
    const mine = state.active === 0;
    who.textContent = state.winner !== null ? 'Duel over' : mine ? 'Your turn' : "Rival's turn";
    box.classList.toggle('rival', !mine);
    const chainBox = root.querySelector('[data-chain]');
    const chain = state.players[state.active].chain;
    const house = chain.house ? HOUSES[chain.house] : null;
    chainBox.innerHTML = house
      ? `${glyphSvg(house.glyph)}<span>${house.name} chain</span><span class="pips"><i class="${chain.count >= 1 ? 'on' : ''}"></i><i class="${chain.count >= 2 ? 'on' : ''}"></i></span>`
      : '<span>No chain yet</span><span class="pips"><i></i><i></i></span>';
    if (house) chainBox.style.setProperty('--light', house.light);
    const end = root.querySelector('[data-endturn]');
    end.disabled = !ui.canAct;
    end.classList.toggle('nudge', ui.canAct && ui.nothingLeftToDo);
  }

  function render(state, ui) {
    renderPanel(state, 0, ui);
    renderPanel(state, 1, ui);
    renderLanes(state, ui);
    renderHand(state, ui);
    renderFoeHand(state, ui);
    renderSide(state, ui);
  }

  function log(text, kind = '') {
    const box = root.querySelector('[data-log]');
    const line = document.createElement('div');
    line.textContent = text;
    if (kind) line.className = kind;
    box.appendChild(line);
    while (box.children.length > 9) box.firstChild.remove();
  }

  function clearLog() {
    root.querySelector('[data-log]').innerHTML = '';
  }

  function setHint(text) {
    hint.textContent = text || '';
    hint.classList.toggle('on', !!text);
  }

  return {
    root,
    mountPanels,
    render,
    log,
    clearLog,
    setHint,
    slotEl: slotLabel,
    panelEl: (who) => panels[who],
    handEl: (uid) => handCards.get(uid),
    foeHandEl: () => foeHandLayer,
    deckEl: (who) => panels[who].querySelector('.counts'),
    endTurnButton: root.querySelector('[data-endturn]'),
    helpButton: root.querySelector('[data-help]'),
    muteButton: root.querySelector('[data-mute]'),
    handLayer,
    deckNames: DECKS,
    HAND_MAX,
  };
}
