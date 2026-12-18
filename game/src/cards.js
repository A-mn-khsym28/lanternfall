// Every card of Lanternfall, the four houses, and the decks a player can choose.
//
// Four houses, each told apart by colour AND by shape:
//   Cinder  (red, flame)     Scorch: burns the enemy's face when it lands.
//   Brine   (blue, droplet)  Tidecall: draws cards when it lands.
//   Bramble (green, leaf)    Thorns: wounds whatever strikes it.
//   Umbra   (violet, moon)   Hex: weakens the unit that faces it.

export const HOUSES = {
  cinder: { id: 'cinder', name: 'Cinder', glyph: 'flame', color: '#e4572e', dark: '#4a1608', light: '#ffb08a', motto: 'Burn first, ask later.' },
  brine: { id: 'brine', name: 'Brine', glyph: 'drop', color: '#2f8fd8', dark: '#0b2c4d', light: '#a6dcff', motto: 'The tide always returns.' },
  bramble: { id: 'bramble', name: 'Bramble', glyph: 'leaf', color: '#4caf50', dark: '#0f3517', light: '#b9ec9a', motto: 'Touch me and bleed.' },
  umbra: { id: 'umbra', name: 'Umbra', glyph: 'moon', color: '#9b6bd6', dark: '#2a1448', light: '#d9bdfb', motto: 'Light is only a loan.' },
};

export const HOUSE_IDS = Object.keys(HOUSES);

/** Keyword descriptions for the card text; {n} is replaced with the keyword's number. */
export const KEYWORDS = {
  scorch: { name: 'Scorch', text: 'Lands: {n} damage to the enemy.' },
  tidecall: { name: 'Tidecall', text: 'Lands: draw {n}.' },
  thorns: { name: 'Thorns', text: 'Strikers take {n} extra.' },
  hex: { name: 'Hex', text: 'Lands: the unit across loses {n} attack.' },
};

const unit = (id, name, house, cost, atk, hp, keyword, art) => ({ id, name, house, kind: 'unit', cost, atk, hp, keyword, art });
const spell = (id, name, house, cost, effect, power, target, text, art) => ({ id, name, house, kind: 'spell', cost, effect, power, target, text, art });

export const CARD_LIST = [
  // Cinder: fast, hot, fragile.
  unit('ashling-imp', 'Ashling Imp', 'cinder', 1, 2, 1, { type: 'scorch', n: 1 }, { body: 'round', eyes: 2, horns: true, size: 0.7 }),
  unit('kiln-brawler', 'Kiln Brawler', 'cinder', 2, 3, 2, null, { body: 'wide', eyes: 2, horns: false, size: 0.85 }),
  unit('pyre-drake', 'Pyre Drake', 'cinder', 4, 4, 4, { type: 'scorch', n: 2 }, { body: 'spiky', eyes: 2, horns: true, wings: true, size: 1 }),
  unit('emberheart-colossus', 'Emberheart Colossus', 'cinder', 6, 7, 5, { type: 'scorch', n: 3 }, { body: 'tall', eyes: 3, horns: true, size: 1.15 }),
  spell('cinderbolt', 'Cinderbolt', 'cinder', 2, 'bolt', 3, 'enemy-any', 'Deal {p} damage to an enemy unit or the enemy.', { icon: 'bolt' }),
  spell('emberfall', 'Emberfall', 'cinder', 4, 'storm', 2, 'none', 'Deal {p} damage to every enemy unit.', { icon: 'rain' }),

  // Brine: patient, deep, full of cards.
  unit('brinewisp', 'Brinewisp', 'brine', 1, 1, 2, { type: 'tidecall', n: 1 }, { body: 'round', eyes: 1, horns: false, size: 0.7 }),
  unit('shellback-crab', 'Shellback Crab', 'brine', 3, 2, 6, null, { body: 'wide', eyes: 2, horns: false, size: 0.95 }),
  unit('mistcaller', 'Mistcaller', 'brine', 3, 3, 4,{ type: 'tidecall', n: 1 }, { body: 'tall', eyes: 2, horns: false, wings: true, size: 0.95 }),
  unit('abyssal-leviathan', 'Abyssal Leviathan', 'brine', 6, 5, 8, { type: 'tidecall', n: 2 }, { body: 'spiky', eyes: 3, horns: false, size: 1.15 }),
  spell('deep-draw', 'Deep Draw', 'brine', 1, 'draw', 2, 'none', 'Draw {p} cards.', { icon: 'wave' }),
  spell('riptide', 'Riptide', 'brine', 3, 'heal', 4, 'ally-any', 'Heal {p} to a friendly unit or yourself, then draw 1.', { icon: 'swirl' }),

  // Bramble: slow, thick, prickly.
  unit('thornpup', 'Thornpup', 'bramble', 1, 1, 3, { type: 'thorns', n: 1 }, { body: 'round', eyes: 2, horns: false, size: 0.7 }),
  unit('moss-brute', 'Moss Brute', 'bramble', 3, 3, 5, null, { body: 'wide', eyes: 2, horns: false, size: 0.95 }),
  unit('briarwolf', 'Briarwolf', 'bramble', 4, 4, 5, { type: 'thorns', n: 2 }, { body: 'spiky', eyes: 2, horns: false, size: 1 }),
  unit('elder-stag', 'Elder Stag', 'bramble', 6, 6, 9, { type: 'thorns', n: 2 }, { body: 'tall', eyes: 2, horns: true, size: 1.15 }),
  spell('overgrowth', 'Overgrowth', 'bramble', 2, 'grow', 1, 'ally-unit', 'A friendly unit gains +{p} attack and +{p2} health.', { icon: 'sprout' }),
  spell('wild-bloom', 'Wild Bloom', 'bramble', 3, 'bloom', 2, 'none', 'Every friendly unit gains +{p} health. Draw 1.', { icon: 'flower' }),

  // Umbra: sly, cutting, patient assassins.
  unit('gloam-sprite', 'Gloam Sprite', 'umbra', 1, 2, 1, { type: 'hex', n: 1 }, { body: 'round', eyes: 1, horns: false, wings: true, size: 0.7 }),
  unit('cowled-cutpurse', 'Cowled Cutpurse', 'umbra', 2, 2, 3, { type: 'hex', n: 1 }, { body: 'tall', eyes: 2, horns: false, size: 0.9 }),
  unit('veilstalker', 'Veilstalker', 'umbra', 4, 4, 4,{ type: 'hex', n: 2 }, { body: 'spiky', eyes: 3, horns: false, size: 1 }),
  unit('dusk-colossus', 'Dusk Colossus', 'umbra', 6, 6, 6, { type: 'hex', n: 3 }, { body: 'tall', eyes: 3, horns: true, wings: true, size: 1.15 }),
  spell('wither', 'Wither', 'umbra', 3, 'wither', 3, 'enemy-unit', 'Destroy an enemy unit with {p} attack or less.', { icon: 'skull' }),
  spell('eclipse', 'Eclipse', 'umbra', 2, 'eclipse', 2, 'none', 'Every enemy unit loses {p} attack.', { icon: 'eclipse' }),
];

export const CARDS = Object.fromEntries(CARD_LIST.map((card) => [card.id, card]));

/** The preset decks: each pairs two houses, three copies of each of their ten cards. */
export const DECKS = [
  { id: 'ashen-thorn', name: 'Ashen Thorn', houses: ['cinder', 'bramble'], blurb: 'Hit hard, and punish every reply.' },
  { id: 'drowned-veil', name: 'Drowned Veil', houses: ['brine', 'umbra'], blurb: 'Draw deep, weaken, then strike.' },
  { id: 'black-flame', name: 'Black Flame', houses: ['cinder', 'umbra'], blurb: 'Burn the table. Hex what is left.' },
  { id: 'wild-tide', name: 'Wild Tide', houses: ['brine', 'bramble'], blurb: 'Grow tall while the sea refills you.' },
];

/** The thirty card ids of a preset deck. */
export function deckCardIds(deck) {
  const ids = [];
  for (const card of CARD_LIST) {
    if (!deck.houses.includes(card.house)) continue;
    for (let copy = 0; copy < 3; copy++) ids.push(card.id);
  }
  return ids;
}

/** The card's rules text with its numbers filled in. */
export function cardText(card) {
  if (card.kind === 'spell') {
    return card.text.replace('{p}', String(card.power)).replace('{p2}', String(card.power + 1));
  }
  if (!card.keyword) return plainUnitText(card);
  const kw = KEYWORDS[card.keyword.type];
  return `${kw.name} ${card.keyword.n}. ${kw.text.replace('{n}', String(card.keyword.n))}`;
}

function plainUnitText(card) {
  const flavour = { cinder: 'All fury, no tricks.', brine: 'Unmoved by the tide.', bramble: 'Roots go deep.', umbra: 'Quiet and sharp.' };
  return flavour[card.house];
}
