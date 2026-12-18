// Card illustrations drawn as inline SVG: house glyphs, creatures built from a few parameters, and spell icons.
// Colours come from CSS variables set by the card's house, so one drawing serves every house.

const GLYPH_PATHS = {
  flame: 'M12 1.5c.9 4.2 6.2 6.1 6.2 12.2a6.2 6.2 0 0 1-12.4 0c0-3 1.7-4.6 3-6.3.6 1.9 1.6 2.7 2.4 2.6.3-3.1-.4-5.7.8-8.5z',
  drop: 'M12 1.8C9.2 6.8 5 10.6 5 15.1a7 7 0 0 0 14 0c0-4.5-4.2-8.3-7-13.3z',
  leaf: 'M3 21C3 10.5 9.5 3.6 21 3c0 11.5-6.2 18.5-16 18l-2 0zM5.5 18.5 15 9',
  moon: 'M20.4 14.6A8.6 8.6 0 1 1 9.4 3.4a6.9 6.9 0 0 0 11 11.2z',
};

/** A house glyph as a small inline SVG: flame, drop, leaf or moon. */
export function glyphSvg(name, className = '') {
  const extra = name === 'leaf' ? '<path class="vein" d="M5.5 18.5 15 9" fill="none"/>' : '';
  return `<svg class="glyph ${className}" viewBox="0 0 24 24" aria-hidden="true"><path d="${GLYPH_PATHS[name]}"/>${extra}</svg>`;
}

export const swordSvg = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 3H21v6.5L10.2 20.3l-2.1-.4-.6-2.2zM5 17l2.2 2.2-2.9 2.9-2.2-2.2z"/></svg>';
export const heartSvg = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.5C5 16 2.5 12.6 2.5 8.7a5.2 5.2 0 0 1 9.5-2.9 5.2 5.2 0 0 1 9.5 2.9c0 3.900-2.500 7.300-9.500 12.800z"/></svg>';
export const boltSvg = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 1.5 4.5 13.500h6l-1.500 9 10.500-13.500h-6.500z"/></svg>';

/** The creature or spell picture for a card definition, a 100 by 80 drawing. */
export function cardArtSvg(def) {
  const body = def.kind === 'unit' ? creature(def.art) : spellIcon(def.art.icon);
  const glyphBack = `<g class="art-glyph" transform="translate(50 40) scale(3.1) translate(-12 -12)"><path d="${GLYPH_PATHS[glyphName(def.house)]}"/></g>`;
  const sparks = [[14, 14], [86, 20], [78, 66], [20, 62]].map(([x, y], i) => `<circle class="spark" cx="${x}" cy="${y}" r="${1.2 + (i % 2)}"/>`).join('');
  return `<svg class="art" viewBox="0 0 100 80" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${glyphBack}${sparks}${body}</svg>`;
}

function glyphName(house) {
  return { cinder: 'flame', brine: 'drop', bramble: 'leaf', umbra: 'moon' }[house];
}

function creature(art) {
  const s = art.size;
  const cx = 50;
  const cy = 46;
  const parts = [];
  parts.push('<ellipse class="shadow" cx="50" cy="72" rx="26" ry="4.500"/>');
  if (art.wings) {
    parts.push('<path class="wing" d="M30 44C14 34 8 44 6 54c10-4 16-2 24 2z"/>');
    parts.push('<path class="wing" d="M70 44c16-10 22 0 24 10-10-4-16-2-24 2z"/>');
  }
  if (art.horns) {
    parts.push('<path class="horn" d="M36 28 30 12l14 10z"/>');
    parts.push('<path class="horn" d="M64 28 70 12 56 22z"/>');
  }
  parts.push(bodyShape(art.body));
  parts.push('<ellipse class="belly" cx="50" cy="56" rx="12" ry="9"/>');
  parts.push(eyes(art.eyes));
  parts.push('<path class="mouth" d="M43 59q7 5 14 0" fill="none"/>');
  return `<g transform="translate(${cx} ${cy}) scale(${s}) translate(-${cx} -${cy})">${parts.join('')}</g>`;
}

function bodyShape(kind) {
  switch (kind) {
    case 'wide':
      return '<ellipse class="body" cx="50" cy="48" rx="33" ry="23"/>';
    case 'tall':
      return '<rect class="body" x="33" y="14" width="34" height="56" rx="17"/>';
    case 'spiky': {
      const points = [];
      for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * Math.PI * 2 - Math.PI / 2;
        const radius = i % 2 === 0 ? 31 : 20;
        points.push(`${(50 + Math.cos(angle) * radius).toFixed(1)},${(46 + Math.sin(angle) * radius).toFixed(1)}`);
      }
      return `<polygon class="body" points="${points.join(' ')}"/>`;
    }
    default:
      return '<circle class="body" cx="50" cy="48" r="25"/>';
  }
}

function eyes(count) {
  const eye = (x, y, r) => `<circle class="eye" cx="${x}" cy="${y}" r="${r}"/><circle class="pupil" cx="${x + 0.8}" cy="${y + 0.6}" r="${r * 0.48}"/>`;
  if (count === 1) return eye(50, 44, 8);
  if (count === 3) return eye(41, 46, 5) + eye(59, 46, 5) + eye(50, 33, 4.500);
  return eye(41, 44, 5.500) + eye(59, 44, 5.500);
}

function spellIcon(icon) {
  const light = 'class="spell-fill"';
  const stroke = 'class="spell-stroke" fill="none"';
  switch (icon) {
    case 'bolt':
      return `<polygon ${light} points="56,6 28,46 47,46 38,76 74,30 54,30"/>`;
    case 'rain':
      return [24, 50, 76].map((x, i) => `<path ${light} transform="translate(${x - 11} ${10 + (i % 2) * 14}) scale(1.8)" d="${GLYPH_PATHS.flame}"/>`).join('');
    case 'wave':
      return `<path ${stroke} d="M8 34q10-18 21 0t21 0 21 0 21 0"/><path ${stroke} d="M8 54q10-18 21 0t21 0 21 0 21 0"/>`;
    case 'swirl':
      return `<path ${stroke} d="M50 40a5 5 0 1 1 5 5a12 12 0 1 1-12-12a20 20 0 1 1 22 28"/>`;
    case 'sprout':
      return `<path ${stroke} d="M50 74V38"/><path ${light} d="M50 44C50 26 36 18 20 20c0 16 12 26 30 24z"/><path ${light} d="M50 36c0-16 12-24 30-22 0 16-12 24-30 22z"/>`;
    case 'flower':
      return [0, 72, 144, 216, 288].map((a) => `<circle ${light} cx="${50 + Math.cos((a * Math.PI) / 180) * 17}" cy="${40 + Math.sin((a * Math.PI) / 180) * 17}" r="11"/>`).join('') + '<circle class="spell-core" cx="50" cy="40" r="8"/>';
    case 'skull':
      return `<path ${light} d="M24 38a26 24 0 0 1 52 0c0 8-4 12-8 15v9H32v-9c-4-3-8-7-8-15z"/><circle class="spell-core" cx="40" cy="40" r="6.500"/><circle class="spell-core" cx="60" cy="40" r="6.500"/><path class="spell-core" d="M50 47l-4 8h8z"/>`;
    case 'eclipse':
      return `<circle ${light} cx="50" cy="40" r="28"/><circle class="spell-core" cx="59" cy="36" r="25"/>`;
    default:
      return `<circle ${light} cx="50" cy="40" r="24"/>`;
  }
}
