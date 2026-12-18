// Motion for the table: cards flying and flipping, strikes, floating numbers, sparks, banners, and the
// confetti and ember showers of the end screens. Everything draws on the #fx layer above the table, in stage
// pixels (the stage is 1280 by 720 before it is scaled to the window).

export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** The animation speed multiplier: 1 normally, small when screenshots are scripted. */
let speed = 1;
export function setSpeed(multiplier) {
  speed = multiplier;
}
export const duration = (ms) => Math.max(1, ms * speed);
export const pause = (ms) => wait(duration(ms));

export function createFx(stage, layer) {
  /** A rectangle in stage pixels for any element on the stage. */
  function rectOf(element) {
    const box = element.getBoundingClientRect();
    const frame = stage.getBoundingClientRect();
    const scale = frame.width / 1280;
    return { x: (box.left - frame.left) / scale, y: (box.top - frame.top) / scale, w: box.width / scale, h: box.height / scale };
  }

  const centerOf = (rect) => ({ x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 });

  /** Put a node in the fx layer at a stage position; returns the node. */
  function place(node, x, y, width, height) {
    node.classList.add('fx-card');
    node.style.left = x + 'px';
    node.style.top = y + 'px';
    if (width) node.style.width = width + 'px';
    if (height) node.style.height = height + 'px';
    layer.appendChild(node);
    return node;
  }

  /** Fly a node from one rectangle to another, landing with a small bounce. Resolves when it has landed. */
  async function fly(node, from, to, { ms = 520, lift = 40, spin = 0, scaleTo = 1 } = {}) {
    place(node, to.x, to.y, to.w, to.h);
    const dx = from.x + from.w / 2 - (to.x + to.w / 2);
    const dy = from.y + from.h / 2 - (to.y + to.h / 2);
    const s = from.w / to.w;
    const animation = node.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(${s}) rotate(${spin}deg)`, offset: 0 },
        { transform: `translate(${dx * 0.35}px, ${dy * 0.35 - lift}px) scale(${(s + 1) / 2 + 0.1}) rotate(${spin * 0.3}deg)`, offset: 0.55 },
        { transform: `translate(0px, 0px) scale(${scaleTo * 1.08}) rotate(0deg)`, offset: 0.85 },
        { transform: `translate(0px, 0px) scale(${scaleTo}) rotate(0deg)`, offset: 1 },
      ],
      { duration: duration(ms), easing: 'cubic-bezier(0.3, 0.7, 0.3, 1)', fill: 'both' },
    );
    await animation.finished.catch(() => {});
  }

  /** Fly a card back across the table, flipping it to its face halfway. `swap` is called at the flip. */
  async function flyAndFlip(node, from, to, swap, { ms = 640 } = {}) {
    place(node, to.x, to.y, to.w, to.h);
    const dx = from.x + from.w / 2 - (to.x + to.w / 2);
    const dy = from.y + from.h / 2 - (to.y + to.h / 2);
    const s = from.w / to.w;
    const animation = node.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(${s}) scaleX(${s})`, offset: 0 },
        { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 30}px) scale(${(s + 1) / 2}) scaleX(0.02)`, offset: 0.5 },
        { transform: 'translate(0px, 0px) scale(1.08) scaleX(1)', offset: 0.85 },
        { transform: 'translate(0px, 0px) scale(1) scaleX(1)', offset: 1 },
      ],
      { duration: duration(ms), easing: 'ease-in-out', fill: 'both' },
    );
    setTimeout(swap, duration(ms) * 0.5);
    await animation.finished.catch(() => {});
  }

  /** A card strikes toward its target and snaps back. Resolves at the moment of impact. */
  async function lunge(node, fromRect, dy, { ms = 300 } = {}) {
    place(node, fromRect.x, fromRect.y, fromRect.w, fromRect.h);
    const animation = node.animate(
      [
        { transform: 'translate(0, 0) scale(1)', offset: 0 },
        { transform: `translate(0, ${-dy * 0.12}px) scale(1.05)`, offset: 0.25 },
        { transform: `translate(0, ${dy}px) scale(1.14)`, offset: 0.55 },
        { transform: 'translate(0, 0) scale(1)', offset: 1 },
      ],
      { duration: duration(ms * 1.6), easing: 'ease-in-out', fill: 'both' },
    );
    await wait(duration(ms * 1.6) * 0.55);
    return animation;
  }

  function floatText(point, text, kind = 'dmg', { rise = 56, ms = 1000, delay = 0 } = {}) {
    const node = document.createElement('div');
    node.className = `float ${kind}`;
    node.textContent = text;
    node.style.left = point.x + 'px';
    node.style.top = point.y + 'px';
    layer.appendChild(node);
    const animation = node.animate(
      [
        { transform: 'translate(-50%, -50%) scale(0.4)', opacity: 0, offset: 0 },
        { transform: 'translate(-50%, -64%) scale(1.35)', opacity: 1, offset: 0.2 },
        { transform: `translate(-50%, calc(-50% - ${rise}px)) scale(1)`, opacity: 1, offset: 0.7 },
        { transform: `translate(-50%, calc(-50% - ${rise + 18}px)) scale(1)`, opacity: 0, offset: 1 },
      ],
      { duration: duration(ms), delay: duration(delay), easing: 'ease-out', fill: 'both' },
    );
    animation.finished.then(() => node.remove(), () => node.remove());
  }

  /** A small burst of coloured sparks, for landings, hits and deaths. */
  function burst(point, color = '#ffd36b', count = 14, { radius = 80, ms = 700 } = {}) {
    for (let i = 0; i < count; i++) {
      const dot = document.createElement('div');
      dot.className = 'spark-dot';
      dot.style.left = point.x - 4 + 'px';
      dot.style.top = point.y - 4 + 'px';
      dot.style.background = color;
      dot.style.boxShadow = `0 0 10px ${color}`;
      layer.appendChild(dot);
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const distance = radius * (0.5 + Math.random() * 0.6);
      const animation = dot.animate(
        [
          { transform: 'translate(0, 0) scale(1)', opacity: 1 },
          { transform: `translate(${Math.cos(angle) * distance}px, ${Math.sin(angle) * distance + 16}px) scale(0.2)`, opacity: 0 },
        ],
        { duration: duration(ms * (0.7 + Math.random() * 0.5)), easing: 'cubic-bezier(0.1, 0.8, 0.3, 1)', fill: 'both' },
      );
      animation.finished.then(() => dot.remove(), () => dot.remove());
    }
  }

  /** A ring that expands from a point: the card "snapping" into its lane. */
  function ripple(point, color = '#ffd36b') {
    const ring = document.createElement('div');
    ring.className = 'spark-dot';
    ring.style.cssText = `left:${point.x - 20}px;top:${point.y - 20}px;width:40px;height:40px;background:transparent;border:4px solid ${color};box-shadow:0 0 20px ${color};`;
    layer.appendChild(ring);
    const animation = ring.animate(
      [
        { transform: 'scale(0.4)', opacity: 0.95 },
        { transform: 'scale(4.2)', opacity: 0 },
      ],
      { duration: duration(560), easing: 'ease-out', fill: 'both' },
    );
    animation.finished.then(() => ring.remove(), () => ring.remove());
  }

  function shakeStage() {
    stage.classList.remove('shake');
    void stage.offsetWidth;
    stage.classList.add('shake');
    setTimeout(() => stage.classList.remove('shake'), 420);
  }

  /** A dying unit dissolves where it stood. */
  async function dissolve(node, rect, color) {
    place(node, rect.x, rect.y, rect.w, rect.h);
    burst(centerOf(rect), color, 22, { radius: 110, ms: 900 });
    const animation = node.animate(
      [
        { transform: 'scale(1) rotate(0deg)', opacity: 1, filter: 'brightness(1)' },
        { transform: 'scale(1.08) rotate(2deg)', opacity: 1, filter: 'brightness(2.4)', offset: 0.25 },
        { transform: 'scale(0.7) rotate(-6deg) translateY(30px)', opacity: 0, filter: 'brightness(3) blur(3px)' },
      ],
      { duration: duration(620), easing: 'ease-in', fill: 'both' },
    );
    await animation.finished.catch(() => {});
    node.remove();
  }

  /** A wide banner that sweeps across the middle of the table. */
  async function banner(html, kind = '', ms = 1100) {
    const node = document.createElement('div');
    node.className = `banner ${kind}`;
    node.innerHTML = html;
    layer.appendChild(node);
    const animation = node.animate(
      [
        { transform: 'translateX(-100%)', opacity: 0, offset: 0 },
        { transform: 'translateX(0)', opacity: 1, offset: 0.2 },
        { transform: 'translateX(0)', opacity: 1, offset: 0.8 },
        { transform: 'translateX(100%)', opacity: 0, offset: 1 },
      ],
      { duration: duration(ms), easing: 'ease-in-out', fill: 'both' },
    );
    await animation.finished.catch(() => {});
    node.remove();
  }

  return { rectOf, centerOf, place, fly, flyAndFlip, lunge, floatText, burst, ripple, shakeStage, dissolve, banner, layer };
}

// ---- end-of-game showers ---------------------------------------------------------------------

/** Confetti for a win: gold, blue and green ribbons tumbling down. Returns a function that stops it. */
export function startConfetti(canvas) {
  const colors = ['#ffd75e', '#ff7b54', '#5cc8ff', '#7fe08a', '#d9a8ff', '#fff3c4'];
  return shower(canvas, 160, (width) => ({
    x: Math.random() * width,
    y: -20 - Math.random() * 400,
    vx: (Math.random() - 0.5) * 2.2,
    vy: 2 + Math.random() * 3.5,
    size: 6 + Math.random() * 9,
    spin: Math.random() * Math.PI,
    spinSpeed: (Math.random() - 0.5) * 0.3,
    color: colors[Math.floor(Math.random() * colors.length)],
    shape: 'ribbon',
  }));
}

/** Embers and ash for a loss: slow dull sparks drifting upward. */
export function startEmbers(canvas) {
  const colors = ['#ff7a3d', '#c8442a', '#6b2a22', '#ffb26b'];
  return shower(canvas, 110, (width, height) => ({
    x: Math.random() * width,
    y: height + Math.random() * 300,
    vx: (Math.random() - 0.5) * 0.8,
    vy: -(0.8 + Math.random() * 1.8),
    size: 2 + Math.random() * 4,
    spin: 0,
    spinSpeed: 0,
    color: colors[Math.floor(Math.random() * colors.length)],
    shape: 'dot',
  }));
}

function shower(canvas, count, make) {
  const context = canvas.getContext('2d');
  const { width, height } = canvas;
  const bits = Array.from({ length: count }, () => make(width, height));
  let running = true;
  const frame = () => {
    if (!running) return;
    context.clearRect(0, 0, width, height);
    for (const bit of bits) {
      bit.x += bit.vx + Math.sin(bit.y / 40) * 0.5;
      bit.y += bit.vy;
      bit.spin += bit.spinSpeed;
      if (bit.vy > 0 && bit.y > height + 20) Object.assign(bit, make(width, height), { y: -20 });
      if (bit.vy < 0 && bit.y < -20) Object.assign(bit, make(width, height), { y: height + 20 });
      context.save();
      context.translate(bit.x, bit.y);
      context.rotate(bit.spin);
      context.fillStyle = bit.color;
      context.globalAlpha = bit.shape === 'dot' ? 0.75 : 0.95;
      if (bit.shape === 'ribbon') context.fillRect(-bit.size / 2, -bit.size / 4, bit.size, bit.size / 2);
      else {
        context.shadowColor = bit.color;
        context.shadowBlur = 10;
        context.beginPath();
        context.arc(0, 0, bit.size, 0, Math.PI * 2);
        context.fill();
      }
      context.restore();
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return () => {
    running = false;
    context.clearRect(0, 0, width, height);
  };
}
