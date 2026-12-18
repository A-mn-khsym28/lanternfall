// Builds the DOM for one card: a full face, a unit standing in a lane, or a card back.

import { CARDS, HOUSES, cardText } from './cards.js';
import { cardArtSvg, glyphSvg, heartSvg, swordSvg } from './card-art.js';

/** Make an element from an HTML string. */
export function el(html) {
  const holder = document.createElement('div');
  holder.innerHTML = html.trim();
  return holder.firstElementChild;
}

/**
 * A card face. `unit` (optional) is the live unit on the table, whose current attack and health are shown
 * in place of the printed ones, coloured when they differ.
 */
export function cardFace(id, unit = null, extra = {}) {
  const def = CARDS[id];
  const house = HOUSES[def.house];
  const isUnit = def.kind === 'unit';
  const atk = unit ? unit.atk + (extra.kin || 0) : def.atk;
  const hp = unit ? unit.hp : def.hp;
  const atkClass = unit ? (atk > def.atk ? 'up' : atk < def.atk ? 'down' : '') : '';
  const hpClass = unit ? (unit.hp < unit.maxHp ? 'hurt' : unit.maxHp > def.hp ? 'up' : '') : '';
  const stats = isUnit
    ? `<div class="stat atk ${atkClass}">${swordSvg}<b>${atk}</b></div><div class="stat hp ${hpClass}">${heartSvg}<b>${hp}</b></div>`
    : `<div class="spell-tag">SPELL</div>`;
  const kinPip = extra.kin ? `<div class="kin-pip" title="Kin bond">+${extra.kin}</div>` : '';
  const card = el(`
    <div class="card house-${house.id} kind-${def.kind}" data-id="${id}">
      <div class="card-cost">${glyphSvg(house.glyph)}<b>${def.cost}</b></div>
      <div class="card-name">${def.name}</div>
      <div class="card-art">${cardArtSvg(def)}</div>
      <div class="card-type">${glyphSvg(house.glyph, 'tiny')}<span>${house.name} ${isUnit ? 'Unit' : 'Spell'}</span></div>
      <div class="card-text">${cardText(def)}</div>
      ${stats}${kinPip}
    </div>`);
  return card;
}

/** The back of a card, used for the rival's hand and for cards in flight before they flip. */
export function cardBack() {
  return el(`<div class="card card-back"><div class="back-ring">${glyphSvg('flame')}${glyphSvg('drop')}${glyphSvg('leaf')}${glyphSvg('moon')}</div></div>`);
}
