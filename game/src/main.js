// Lanternfall's entry point: scales the stage, wires the screens together and listens to the keyboard.
// Flow: title, deck choice, duel, result, then a rematch or back to deck choice.

import { DECKS } from './cards.js';
import { attachMouse } from './input.js';
import { createFx } from './animations.js';
import { createSession } from './session.js';
import { clearScreen, showDeckChoice, showHelp, showTitle } from './screens.js';
import { isMuted, sfx, toggleMute, unlockAudio } from './sound.js';
import { createTableView } from './table-view.js';
import { pickOne } from './rng.js';
import { runShowcase } from './showcase.js';

const stage = document.getElementById('stage');
const table = document.getElementById('table');
const confettiCanvas = document.getElementById('confetti');
const params = new URLSearchParams(location.search);

/** Scale the 1280 by 720 stage to the biggest size that fits the window. */
function fitStage() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
}
window.addEventListener('resize', fitStage);
fitStage();

const view = createTableView(table);
const fx = createFx(stage, document.getElementById('fx'));

let mode = 'title';
let helpReturn = 'title';

function openTitle() {
  mode = 'title';
  session.stopAll();
  showTitle({ onPlay: openDeckChoice, onHelp: () => openHelp('title') });
  view.mountPanels(DECKS[0], DECKS[1]);
}

function openDeckChoice() {
  mode = 'choose';
  showDeckChoice({ onPick: beginDuel, onBack: openTitle });
}

function openHelp(returnTo) {
  helpReturn = returnTo;
  mode = 'help';
  showHelp({ onClose: closeHelp });
}

function closeHelp() {
  if (helpReturn === 'title') return openTitle();
  mode = 'game';
  clearScreen();
}

function beginDuel(deck, seed = null) {
  const rivals = DECKS.filter((d) => d.id !== deck.id);
  const rival = pickOne(Math.random, rivals);
  mode = 'game';
  clearScreen();
  return session.start({ deck, rival, seed });
}

const session = createSession({
  view,
  fx,
  confettiCanvas,
  onRematch: (deck) => {
    mode = 'game';
    clearScreen();
    return beginDuel(deck);
  },
  onChangeDeck: () => {
    session.stopAll();
    openDeckChoice();
  },
});

attachMouse({ table, stage, session, view, fx });

view.helpButton.addEventListener('click', () => {
  unlockAudio();
  if (mode === 'game') openHelp('game');
});
view.muteButton.addEventListener('click', () => {
  unlockAudio();
  toggleMute();
  view.muteButton.textContent = isMuted() ? 'Sound off (M)' : 'Sound (M)';
});

window.addEventListener('pointerdown', unlockAudio);

window.addEventListener('keydown', (event) => {
  unlockAudio();
  const key = event.key;
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (key === 'm' || key === 'M') {
    toggleMute();
    view.muteButton.textContent = isMuted() ? 'Sound off (M)' : 'Sound (M)';
    return;
  }
  if (mode === 'title') {
    if (key === 'Enter' || key === ' ') openDeckChoice();
    else if (key === 'h' || key === 'H') openHelp('title');
    return;
  }
  if (mode === 'help') {
    if (key === 'Escape' || key === 'Enter' || key === 'h' || key === 'H') closeHelp();
    return;
  }
  if (mode === 'choose') {
    const index = Number(key) - 1;
    if (index >= 0 && index < DECKS.length) beginDuel(DECKS[index]);
    else if (key === 'Escape') openTitle();
    return;
  }
  if (session.state && session.state.winner !== null) {
    if (key === 'r' || key === 'R') session.rematch();
    else if (key === 'd' || key === 'D') {
      session.stopAll();
      openDeckChoice();
    }
    return;
  }
  if (key === 'h' || key === 'H') return openHelp('game');
  if (key === 'Escape') return session.cancel();
  if (key >= '1' && key <= '7') {
    const uid = session.handUidAt(Number(key) - 1);
    if (uid !== null) session.selectCard(uid);
    return;
  }
  if (key === 'ArrowLeft') return session.moveFocus(-1);
  if (key === 'ArrowRight') return session.moveFocus(1);
  const lane = { q: 0, w: 1, e: 2 }[key.toLowerCase()];
  if (lane !== undefined && session.ui.selectedUid !== null) {
    session.chooseTarget({ side: 0, lane });
    return;
  }
  if (key === 'Enter') {
    event.preventDefault();
    if (!session.confirmFocus()) session.endTurn();
    return;
  }
  if (key === ' ') {
    event.preventDefault();
    session.endTurn();
  }
});

const shot = params.get('shot');
if (shot) {
  window.lanternfall = { session, view };
  runShowcase(shot, {
    session,
    params,
    showTitle: () => {
      showTitle({ onPlay: openDeckChoice, onHelp: () => openHelp('title') });
    },
    startGame: ({ deck, rival, seed, first }) => {
      mode = 'game';
      clearScreen();
      return session.start({ deck, rival, seed, first });
    },
  }).catch((error) => console.error('showcase failed', error));
} else {
  openTitle();
}
void sfx;
