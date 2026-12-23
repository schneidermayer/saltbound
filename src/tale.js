// Coordinates use metres east and south of Oberer Stadtplatz.
export const places = {
  hall: ['Hall in Tirol', 0, 0],
  church: ['St. Nikolaus', -20, -2],
  mint: ['Burg Hasegg', -23.5, 265],
  shrine: ['The salt shrine', -705, 40],
  roof: ['Golden Roof', -1450, 9],
  bridge: ['Inn bridge', -1570, 0],
  pit: ['The eighth furnace', -1000, -140],
  roost: ['The red aerie', -660, -192],
  bank: ['Mariahilf', -1615, 0],
}
export const point = ([name, x, z]) => ({ name, x, z })
export const at = (id) => point(places[id])
export const chapters = [
  ['The eighth bell', 'Speak to Veit at home.', 'mentor'],
  ['The hollow coin', 'Cast Revelio by St. Nikolaus.', 'church'],
  ['The price of salt', 'Defeat the mint guards with Veit. Read the die at Burg Hasegg.', 'mint'],
  ['Breath of the mountain', 'Burn three seals at the salt shrine with dragon fire.', 'shrine'],
  ['A will in two hands', 'Land at the shrine and open the testament.', 'shrine'],
  ['The horse in the river', 'Defeat the impostors and salvage the wax seal on the Inn bridge.', 'bridge'],
  ['Under a thousand suns', 'Cast Revelio at the Golden Roof.', 'roof'],
  ['A borrowed tongue', 'Ask Veit whose voice he borrowed.', 'mentor'],
  ['The last assayer', 'Break Ruprecht’s armour, expose his throat with Revelio and bite his neck.', 'pit'],
  ['What the living owe', 'Return home. Decide who inherits the salt with Veit.', 'mentor'],
  ['After the thaw', 'Explore the valley, finish your errands and tame the red dragon.', 'hall'],
]
export const tale = {
  0: [
    [
      'Mara',
      'Seven bells for the seven men buried in the mine. I heard an eighth, Veit. It spoke with my mother’s voice.',
    ],
    [
      'Veit',
      'Then Ruprecht has spent his first coin. Here. It came in the wages of a widow. Hold it against your teeth.',
    ],
    ['Mara', 'It’s humming. That’s the song she used to count the salt carts.'],
    [
      'Veit',
      'Your mother left the mountain to the families who work it. At dawn the mint master read a second will. She named him sole heir. She had been dead six days.',
    ],
    [
      'Veit',
      'Take the coin to St. Nikolaus. Cast Revelio where the bell throws its shadow. I’ll walk with you. If we part, call me through the salt in your ring.',
    ],
  ],
  1: [
    ['Mara', 'There are two faces on the silver. One is my mother’s. The other is mine.'],
    [
      'Veit',
      'Ruprecht gilds lead with a breath stolen from the dead. See that tiny tooth mark? You used to test every blank before it left Hasegg.',
    ],
    ['Mara', 'I certified these. Every one. I want to see the die.'],
    [
      'Veit',
      'Call Silex. He still knows your whistle. Fly south over the roofs to the mint. I’ll meet you in the yard.',
    ],
  ],
  2: [
    [
      'Mara',
      'A little hollow under the die. And a child’s tooth. I remember losing this. Mother bought it from me for a plum.',
    ],
    [
      'Veit',
      'She set it in the die to mark the silver as yours. Nothing struck here can stand against your bite. Even the collar Ruprecht wears.',
    ],
    ['Mara', 'Someone scratched a map into the iron. Three locks west of town.'],
    ['Veit', 'That’s where we hid the real will. Salt locks melt in dragon fire. Fly low and give Silex the word.'],
  ],
  4: [
    ['Mara', '“A share to every hand that lowers a lamp.” Her writing. But someone cut out the seal.'],
    [
      'Veit',
      'A courier took it to Innsbruck. He never crossed the bridge. They found his grey mare on the bank, still saddled.',
    ],
    ['Mara', 'You said “we” at Hasegg. How did you know where the will was hidden?'],
    ['Veit', 'I was her witness. Bring the seal under the Golden Roof. There you can see exactly what I witnessed.'],
  ],
  5: [
    ['Mara', 'A lump of wax inside a lead horseshoe. There’s a second impression underneath, a little sprig of rue.'],
    ['Veit', 'My seal. I taught your mother to spell her name with that sprig.'],
    ['Mara', 'Then let’s see what you wrote with it. East of here, under the copper tiles.'],
  ],
  6: [
    [
      'The seal',
      'In the gold a bedroom appears. Ruprecht turns a screw. A silver collar tightens. A man in a dying woman’s shawl begins to dictate.',
    ],
    ['Mara', 'That cough between the words. I have heard it every winter since I was a child.'],
    ['Veit', 'Ask me, Mara. I owe you the answer in my own voice.'],
  ],
  7: [
    [
      'Veit',
      'I played your mother. The court clerk listened from behind the curtain. Ruprecht promised to open the flooded gallery if I gave him the mountain.',
    ],
    ['Mara', 'And the seven men?'],
    [
      'Veit',
      'He sent seven coins to their wives. I could have told you. Instead I followed you, hoping to be useful enough to be forgiven.',
    ],
    ['Mara', 'In that old book of yours, the man who forges a will bites the alchemist. Were you going to do it?'],
    [
      'Veit',
      'My teeth would break. Yours made the mark. When he falls, use Revelio. Find the seam in the silver at his neck. Bite through it. The voices will leave him, and his life with them.',
    ],
  ],
  8: [
    [
      'Ruprecht',
      'Look at the valley, little assayer. Every loaf of bread bought with our silver. How many widows will thank you when their money turns to lead?',
    ],
    ['Mara', 'I kept the ledgers. I know exactly what we owe them.'],
    ['Ruprecht', 'You still count in coins. I count in winters. Let’s see who can afford another.'],
  ],
  9: [
    [
      'The furnace',
      'The silver splits between your teeth. The mint master falls, suddenly an old man. Eight voices climb out of his throat like swifts out of a chimney.',
    ],
    ['Mara', 'The eighth doesn’t make a sound. She takes my hand, traces a sprig of rue on my palm and lets go.'],
    ['Veit', 'The mountain is yours to settle. I’ll wait where the kitchen window catches the first light.'],
  ],
  common: [
    [
      'Mara',
      'We’ll cut the deed into seven shares and a common eighth. The eighth will pay for timber and pumps before anyone takes a profit.',
    ],
    ['Veit', 'And what shall I write beside my own name?'],
    ['Mara', 'What you did. Then the names of the men you tried to save. Leave the book open.'],
    [
      'One winter later',
      'On the first day of thaw a girl brings a cart of salt to the kitchen door. It bears eight stamps. She asks to be paid in plums.',
    ],
  ],
  river: [
    [
      'Mara',
      'No one inherits a mountain. Break the die. Give the stored silver to the families and let the river take the galleries.',
    ],
    ['Veit', 'The town will need another trade.'],
    [
      'Mara',
      'We have two cities, a river and a dragon who can carry a bridge beam. We’ll start there. You can tell the court the rest.',
    ],
    [
      'One winter later',
      'At the new ferry, seven lanterns swing above the water. A child points to their reflections. “Eight,” she insists. For once I let the count stand.',
    ],
  ],
}
export const kit = {
  sword: ['Assayer’s sword', 'weapon', '20 damage · swift cuts', 20, 0.45, 3.8],
  axe: ['Hasegg cleaver', 'weapon', '42 damage · heavy arc', 42, 0.78, 3.6],
  spear: ['River lance', 'weapon', '31 damage · long reach', 31, 0.55, 6.1],
  armor: ['Mint brigandine', 'body', '25% less damage taken'],
  cloak: ['Cloak of the Inn', 'back', 'Double focus recovery'],
  helm: ['Wyvern circlet', 'head', '35 extra vitality'],
  charm: ['Widow’s star', 'neck', '40% stronger spells'],
}
export const veitKit = {
  staff: ['Ruewood staff', 'weapon', '22 bolt · swift resonance', 22, 0.38, 42],
  crystalStaff: ['Innsbruck crystal staff', 'weapon', '32 bolt · amplified runes', 32, 0.34, 46],
  scepter: ['Saltspire scepter', 'weapon', '38 bolt · wide lance wave', 38, 0.36, 48],
  mantle: ['Seer’s mantle', 'back', 'Double focus recovery & +15% ward'],
  signet: ['Cantor’s signet', 'head', '35 extra vitality for Veit'],
  brooch: ['Bell-metal brooch', 'neck', '40% stronger Seer arts & heals'],
}
export const ranks = [
  'Apprentice Assayer',
  'Silver Assayer',
  'Salt Seer',
  'Keeper of the Bell',
  'Master of the Valley',
  'Eighth Bell Sovereign',
]
export const guidePages = [
  {
    id: 'hearth',
    title: 'The Salt Assayer’s Hearth',
    x: -2.0,
    z: -4.2,
    home: true,
    lore: 'Above the lime-washed mantle hangs the dragon banner of Hall. Every honest assay begins by this fire, where silver is weighed against mountain salt.',
  },
  {
    id: 'nikolaus',
    title: 'The Seven Bells of St. Nikolaus',
    x: -20,
    z: -2,
    lore: 'Seven bronze bells hang in Hall’s parish belfry—rung once at twilight for the seven miners lost when the lower salt gallery flooded.',
  },
  {
    id: 'fountain',
    title: 'Oberer Stadtplatz Fountain',
    x: 4,
    z: -4,
    lore: 'Merchants from Brixen to Innsbruck watered their pack horses here before crossing the Inn. Its stone basin still echoes with market whispers.',
  },
  {
    id: 'hasegg',
    title: 'The Mint Tower of Burg Hasegg',
    x: -23.5,
    z: 265,
    lore: 'Here the first silver talers of Tyrol were struck. An assayer’s tooth mark on a blank was a bond of honour stronger than any wax seal.',
  },
  {
    id: 'shrine',
    title: 'The Alpine Salt Shrine',
    x: -705,
    z: 40,
    lore: 'Carved from Nordkette limestone where brine springs once broke the meadow. Salt locks sealed here yield only to dragon flame.',
  },
  {
    id: 'bridge',
    title: 'The Old Inn Bridge',
    x: -1570,
    z: 0,
    lore: 'A timber span linking Mariahilf to Innsbruck’s walled gate. Seven copper lanterns floated beneath these piers never sink in the thaw.',
  },
  {
    id: 'goldenroof',
    title: 'The Golden Roof of Innsbruck',
    x: -1450,
    z: 9,
    lore: 'Over two thousand fire-gilded copper shingles catch the last alpine light. Under Revelio, gold remembers every vow spoken in its shadow.',
  },
]
export const skyRings = [
  [-60, 45, 56],
  [-30, 185, 46],
  [-320, 35, 38],
  [-580, 48, 36],
  [-860, 28, 40],
  [-1180, 12, 42],
  [-1490, -10, 44],
  [-740, -145, 52],
]
export const braziers = [
  { id: 'hall', name: 'Hall Market Brazier', x: 11, z: -2 },
  { id: 'road', name: 'Salt Road Brazier', x: -565, z: 58 },
  { id: 'shrine', name: 'Shrine Overlook Brazier', x: -720, z: 26 },
  { id: 'innsbruck', name: 'Inn Quay Brazier', x: -1525, z: 12 },
]
export const controls = [
  ['W A S D', 'Move relative to the camera'],
  ['Drag · ← → ↑ ↓', 'Turn and tilt the camera'],
  ['Shift · Space', 'Sprint / dragon boost · arcane shadow-blink dodge'],
  ['Left Click · F', '3-hit melee combo & arcane finisher · dragon fire'],
  ['Right Click · X', 'Salt Deflect / Perfect Parry · Aerial Wing-Gust roll in flight'],
  ['R · 1 2 3 4', 'Revelio (+ Guide Trail) · Ember · Rime · Aegis · Bloom'],
  ['Z', 'The Eighth Chord · Harmonic Twin Chord in co-op (when full)'],
  ['N · Tab', 'Guide Trail / Co-op Ping Beacon · Lock / cycle target'],
  ['E', 'Interact, loot, revive partner, or bite the exposed neck'],
  ['G · H', 'Call / Rally to partner (2×G) · return home outside combat'],
  ['V · T · C', 'Summon/land dragon · autopilot · dive-boost momentum'],
  ['Scroll', 'Adjust camera zoom distance'],
  ['Q · 5 · 6', 'Healing draught · Salt Tonic · Frost Oil'],
  ['O · B · P', 'Cycle atmosphere · photo mode · FPS meter'],
  ['I · J · M · Esc', 'Gear · Field Guide · Inn Valley map · Pause'],
]
