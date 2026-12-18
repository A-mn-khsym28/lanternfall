// Mouse input for the table: clicking cards, lanes and targets, and dragging a card onto its target.
// Keyboard input lives in main.js, beside the screen it belongs to.

/** Attach mouse handlers to the table. `session` is the running duel; `stage` is the scaled stage element. */
export function attachMouse({ table, stage, session, view, fx }) {
  const targetOf = (element) => {
    const slot = element.closest && element.closest('.slot');
    if (slot) return { side: Number(slot.dataset.side), lane: Number(slot.dataset.lane) };
    const panel = element.closest && element.closest('.panel');
    if (panel) return { side: panel.classList.contains('foe') ? 1 : 0, face: true };
    return null;
  };

  table.addEventListener('click', (event) => {
    if (drag.justDropped) return;
    const card = event.target.closest('#hand .card');
    if (card) {
      session.selectCard(Number(card.dataset.uid));
      return;
    }
    const target = targetOf(event.target);
    if (target && session.ui.selectedUid !== null) session.chooseTarget(target);
  });

  view.endTurnButton.addEventListener('click', () => session.endTurn());

  // Dragging a card out of the hand: a ghost follows the pointer; dropping it plays it.
  const drag = { uid: null, ghost: null, startX: 0, startY: 0, active: false, justDropped: false, original: null };

  table.addEventListener('pointerdown', (event) => {
    const card = event.target.closest('#hand .card');
    if (!card || !session.ui.canAct || event.button !== 0) return;
    drag.uid = Number(card.dataset.uid);
    drag.original = card;
    drag.startX = event.clientX;
    drag.startY = event.clientY;
    drag.active = false;
  });

  window.addEventListener('pointermove', (event) => {
    if (drag.uid === null) return;
    if (!drag.active) {
      if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 10) return;
      drag.active = true;
      drag.ghost = drag.original.cloneNode(true);
      drag.ghost.classList.remove('selected');
      drag.ghost.classList.add('fx-card');
      drag.ghost.style.top = '0px';
      drag.ghost.style.left = '0px';
      drag.ghost.style.transition = 'none';
      drag.ghost.style.transform = '';
      fx.layer.appendChild(drag.ghost);
      drag.original.style.opacity = '0.25';
      session.selectCard(drag.uid);
    }
    const frame = stage.getBoundingClientRect();
    const scale = frame.width / 1280;
    const x = (event.clientX - frame.left) / scale - 71;
    const y = (event.clientY - frame.top) / scale - 99;
    drag.ghost.style.transform = `translate(${x}px, ${y}px) rotate(-3deg) scale(1.08)`;
    drag.ghost.style.pointerEvents = 'none';
  });

  window.addEventListener('pointerup', (event) => {
    if (drag.uid === null) return;
    const wasActive = drag.active;
    const uid = drag.uid;
    if (wasActive) {
      drag.ghost.style.display = 'none';
      const under = document.elementFromPoint(event.clientX, event.clientY);
      drag.ghost.remove();
      drag.original.style.opacity = '';
      const target = under ? targetOf(under) : null;
      const onTable = under && under.closest && under.closest('#table') && !under.closest('#hand .card');
      drag.justDropped = true;
      setTimeout(() => (drag.justDropped = false), 60);
      if (target) {
        session.dropCard(uid, target);
      } else if (onTable && event.clientY < stage.getBoundingClientRect().top + stage.getBoundingClientRect().height * 0.7) {
        session.dropCard(uid, 'table');
      }
      if (session.ui.selectedUid === uid && session.ui.canAct) session.cancel();
    }
    drag.uid = null;
    drag.ghost = null;
    drag.active = false;
  });
}
