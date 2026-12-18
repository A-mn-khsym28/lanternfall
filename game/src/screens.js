// The screens that sit over the table: title, deck choice, how to play, and the victory or defeat screen.

import { DECKS, HOUSES, HOUSE_IDS } from './cards.js';
import { cardFace, el } from './card-view.js';
import { glyphSvg } from './card-art.js';

const screenRoot = () => document.getElementById('screen');

export function clearScreen() {
  screenRoot().innerHTML = '';
}

function mount(node) {
  const root = screenRoot();
  root.innerHTML = '';
  root.appendChild(node);
  return node;
}

function medal(houseId) {
  const house = HOUSES[houseId];
  return `<div class="house-medal house-${house.id}" title="${house.name}: ${house.motto}">${glyphSvg(house.glyph)}</div>`;
}

/** The title screen: the logo, the four house medals and a fan of real cards. */
export function showTitle({ onPlay, onHelp }) {
  const node = mount(el(`
    <div class="screen title">
      <div class="title-card">
        <div class="eyebrow">A duel of four houses</div>
        <h1 class="logo">LANTERNFALL</h1>
        <div class="tagline">When the last lantern falls, only one house keeps the light.</div>
        <div class="houses-row">${HOUSE_IDS.map(medal).join('')}</div>
        <div class="menu"><button class="btn" data-play>Begin the Duel</button><button class="btn quiet" data-help>How to Play</button></div>
        <div class="keyhint">ENTER to play · H for the rules · M to mute</div>
      </div>
      <div class="fan"></div>
    </div>`));
  const fan = node.querySelector('.fan');
  const showcase = ['briarwolf', 'cinderbolt', 'abyssal-leviathan', 'pyre-drake', 'veilstalker', 'wild-bloom', 'elder-stag'];
  showcase.forEach((id, i) => {
    const card = cardFace(id);
    const angle = (i - 3) * 11;
    card.style.transform = `rotate(${angle}deg) translateY(${Math.abs(i - 3) * 4}px)`;
    card.style.zIndex = String(i);
    fan.appendChild(card);
  });
  node.querySelector('[data-play]').addEventListener('click', onPlay);
  node.querySelector('[data-help]').addEventListener('click', onHelp);
  return node;
}

/** Choose one of the four preset decks. Number keys 1 to 4 also choose. */
export function showDeckChoice({ onPick, onBack }) {
  const node = mount(el(`
    <div class="screen choose">
      <div class="eyebrow">Choose your deck</div>
      <h1 class="logo" style="font-size:64px">Pick Two Houses</h1>
      <div class="deck-grid">
        ${DECKS.map((deck, i) => `
          <button class="deck-pick" data-deck="${deck.id}">
            <div class="pair">${deck.houses.map(medal).join('')}</div>
            <h3>${deck.name}</h3>
            <div class="names">${deck.houses.map((h) => HOUSES[h].name).join(' + ')}</div>
            <p>${deck.blurb}</p>
            <span class="key">${i + 1}</span>
          </button>`).join('')}
      </div>
      <div class="menu"><button class="btn quiet" data-back>Back</button></div>
    </div>`));
  node.querySelectorAll('[data-deck]').forEach((button) => button.addEventListener('click', () => onPick(DECKS.find((d) => d.id === button.dataset.deck))));
  node.querySelector('[data-back]').addEventListener('click', onBack);
  return node;
}

/** The rules on one page. */
export function showHelp({ onClose }) {
  const house = (id, text) => `<div class="house-line">${glyphSvg(HOUSES[id].glyph)}<span><b style="color:${HOUSES[id].light}">${HOUSES[id].name}</b> ${text}</span></div>`;
  const node = mount(el(`
    <div class="screen">
      <div class="help">
        <h2>HOW TO PLAY</h2>
        <div class="cols">
          <div>
            <h4>The goal</h4>
            <p>Take the Rival from 25 life to 0 before they do the same to you.</p>
            <h4>Your turn</h4>
            <p>Energy refills (one more each turn) and you draw a card. Play units into empty lanes and cast spells. Then press <b>End Turn</b>: your units strike the lane across from them, left to right. A unit with no enemy across hits the Rival's life. Two units across each other trade blows.</p>
            <h4>Chain</h4>
            <p>Play two cards of the <b>same house</b> in a row and the second gets <b>+1</b>; a third in a row gets <b>+2</b>. Units gain attack, spells gain power. Order your plays.</p>
            <h4>Kin bond</h4>
            <p>A unit gets <b>+1 attack</b> for each neighbouring lane that holds a unit of its own house.</p>
          </div>
          <div>
            <h4>The four houses</h4>
            ${house('cinder', 'Scorch: burns the Rival the moment it lands.')}
            ${house('brine', 'Tidecall: draws cards when it lands.')}
            ${house('bramble', 'Thorns: wounds every unit that strikes it.')}
            ${house('umbra', 'Hex: the unit across loses attack for good.')}
            <h4>Reading the table</h4>
            <p>The chips between the lanes forecast the strikes. <span style="color:#5cc8ff">▲ blue</span> is what your unit will do, <span style="color:#ff9c8f">▼ red</span> is what the Rival's unit will do on their turn. The Rival never sees your hand: only the table you both see.</p>
            <h4>Controls</h4>
            <p>Click a card, then a lane or a target, or drag it there. <b>1–7</b> pick a hand card, <b>←→</b> move between targets, <b>Enter</b> confirms, <b>Esc</b> cancels, <b>Space</b> ends the turn, <b>M</b> mutes.</p>
          </div>
        </div>
        <button class="btn close" data-close>Got it</button>
      </div>
    </div>`));
  node.querySelector('[data-close]').addEventListener('click', onClose);
  return node;
}

/** The victory or defeat screen with the duel's tally. */
export function showResult({ won, stats, onRematch, onChange }) {
  const node = mount(el(`
    <div class="screen result ${won ? 'win' : 'lose'}">
      <div class="eyebrow">${won ? 'The Rival yields' : 'Your lantern goes dark'}</div>
      <h1>${won ? 'VICTORY' : 'DEFEAT'}</h1>
      <div class="sub">${won ? 'The light is yours to keep.' : 'The Rival keeps the light. This time.'}</div>
      <div class="tally">
        <div><b>${stats.turns}</b>Turns</div>
        <div><b>${Math.max(0, stats.life)}</b>Your life</div>
        <div><b>${Math.max(0, stats.rivalLife)}</b>Rival life</div>
        <div><b>${stats.deck}</b>Your deck</div>
      </div>
      <div class="menu"><button class="btn" data-again>Rematch</button><button class="btn quiet" data-change>Change Deck</button></div>
      <div class="keyhint">R for a rematch · D to change deck</div>
    </div>`));
  node.querySelector('[data-again]').addEventListener('click', onRematch);
  node.querySelector('[data-change]').addEventListener('click', onChange);
  return node;
}
