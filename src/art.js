// Visual & lore metadata for every speaking character, item, mount, spell, quest and codex entry.
export const speakers = {
  Mara: { img: 'art/portraits/mara.webp', role: 'Silver Assayer of Hall', kind: 'person' },
  Veit: { img: 'art/portraits/veit.webp', role: 'Salt Seer', kind: 'person' },
  Ruprecht: { img: 'art/portraits/ruprecht.webp', role: 'Mint Master · The False Heir', kind: 'person' },
  Elsbeth: { img: 'art/portraits/elsbeth.webp', role: 'Chandler of Hall', kind: 'person' },
  Jörg: { img: 'art/portraits/jorg.webp', role: 'Coppersmith of Innsbruck', kind: 'person' },
  Leni: { img: 'art/portraits/leni.webp', role: 'Ferry Keeper of Mariahilf', kind: 'person' },
  'The seal': { img: 'art/portraits/seal.webp', video: 'art/cutscenes/seal.mp4', role: 'Vision in the Gold', kind: 'scene' },
  'The furnace': { img: 'art/paintings/dante_virgil.webp', video: 'art/cutscenes/neck_bite.mp4', role: 'The Eighth Furnace · Breaking the Curse', kind: 'scene' },
  'One winter later': { img: 'art/portraits/winter.webp', video: 'art/cutscenes/winter.mp4', role: 'Epilogue · Inn Valley', kind: 'scene' },
  'The Inn': { img: 'art/portraits/inn.webp', video: 'art/cutscenes/winter.mp4', role: 'River of Lanterns', kind: 'scene' },
  'Seven wicks': { img: 'art/portraits/wicks.webp', role: 'Remembrance', kind: 'scene' },
}

export function speakerMeta(name) {
  return speakers[name] || { img: 'art/portraits/mara.webp', role: 'Inn Valley', kind: 'scene' }
}

export const itemArt = {
  sword: {
    img: 'art/items/sword.webp',
    rarity: 'Heirloom',
    slotLabel: 'Weapon',
    lore: 'Balanced for swift assays and close streets; its brass crossguard bears the Hall stamp.',
  },
  axe: {
    img: 'art/items/axe.webp',
    rarity: 'Rare',
    slotLabel: 'Weapon',
    lore: 'Forged in the Burg Hasegg mint yard to shear silver ingots and plate armour alike.',
  },
  spear: {
    img: 'art/items/spear.webp',
    rarity: 'Rare',
    slotLabel: 'Weapon',
    lore: 'A slender Inn bridge lance weighted for long reach and clean thrusts across narrow stone.',
  },
  armor: {
    img: 'art/items/armor.webp',
    rarity: 'Rare',
    slotLabel: 'Body',
    lore: 'Riveted blackened steel over oiled leather. Turns a quarter of every blow aside.',
  },
  cloak: {
    img: 'art/items/cloak.webp',
    rarity: 'Relic',
    slotLabel: 'Back',
    lore: 'Heavy petrol-teal velvet stitched with an eight-pointed star. Draws focus back twice as fast.',
  },
  helm: {
    img: 'art/items/helm.webp',
    rarity: 'Relic',
    slotLabel: 'Head',
    lore: 'Winged alpine iron crowned with emerald jade. Fortifies its wearer with +35 vitality.',
  },
  charm: {
    img: 'art/items/charm.webp',
    rarity: 'Legendary',
    slotLabel: 'Neck',
    lore: 'Held a place on Veit’s mother’s cloak for thirty years. Amplifies every salt art by 40%.',
  },
  potion: {
    img: 'art/items/potion.webp',
    rarity: 'Supply',
    slotLabel: 'Consumable',
    lore: 'Warm mountain-sage tincture. Press Q in battle to restore 60 vitality immediately.',
  },
  herb: {
    img: 'art/items/herb.webp',
    rarity: 'Supply',
    slotLabel: 'Reagent',
    lore: 'Fragrant silver-green sage harvested along the Inn. Brew one sprig at home into two draughts.',
  },
  silver: {
    img: 'art/items/silver.webp',
    rarity: 'Currency',
    slotLabel: 'Treasury',
    lore: 'Honest Tyrolean silver talers. Spend with Elsbeth, at your home armory, or to train with Veit.',
  },
  letter: {
    img: 'art/items/letter.webp',
    rarity: 'Quest',
    slotLabel: 'Keepsake',
    lore: 'Sealed in pale enchanted wax stamped with a sprig of rue. Visible only under Revelio.',
  },
  dragon: {
    img: 'art/items/silex.webp',
    rarity: 'Companion',
    slotLabel: 'Mount',
    name: 'Silex',
    title: 'Petrol-Blue Alpine Dragon',
    lore: 'Still answers Mara’s whistle over the rooftops of Hall. Steady wings, keen eyes, fierce loyalty.',
  },
  wild: {
    img: 'art/items/cinder.webp',
    rarity: 'Legendary',
    slotLabel: 'Mount',
    name: 'Cinder',
    title: 'Wild Emberwing',
    lore: 'Won in the sky above the Red Aerie. Breathes hotter furnace fire than any tamed beast.',
  },
  staff: {
    img: 'art/spells/reveal.webp',
    rarity: 'Heirloom',
    slotLabel: 'Staff',
    lore: 'Carved from aged alpine ruewood with a rock-salt crystal seated in brass. Channels swift Salt Bolts.',
  },
  crystalStaff: {
    img: 'art/spells/ice.webp',
    rarity: 'Rare',
    slotLabel: 'Staff',
    lore: 'Cut from Innsbruck gallery quartz. Amplifies Brine Seals and Glacial Bind across wide courtyards.',
  },
  scepter: {
    img: 'art/spells/ward.webp',
    rarity: 'Legendary',
    slotLabel: 'Staff',
    lore: 'Crowned with an eighth-bell tuning fork. Fires piercing Resonant Lances that prime foes for Mara’s blade.',
  },
  mantle: {
    img: 'art/items/cloak.webp',
    rarity: 'Relic',
    slotLabel: 'Back',
    lore: 'Woven with salt-silver thread. Doubles Veit’s focus recovery and softens blows by 15%.',
  },
  signet: {
    img: 'art/items/helm.webp',
    rarity: 'Relic',
    slotLabel: 'Head',
    lore: 'An old cantor’s ring worn on a brow cord. Fortifies Veit with +35 vitality.',
  },
  brooch: {
    img: 'art/items/charm.webp',
    rarity: 'Legendary',
    slotLabel: 'Neck',
    lore: 'Cast from Hall’s bell-bronze. Boosts Veit’s Salt Seer arts and Mending Tide healing.',
  },
}

export const spellArt = [
  {
    id: 'reveal',
    key: 'R',
    name: 'Revelio',
    img: 'art/spells/reveal.webp',
    tone: '#298b87',
    cost: 0,
    cd: 2.4,
    summary: 'Reveal hidden caches, veiled letters, clues, and enemy weak spots for 10 seconds.',
    lore: 'An assayer’s sight bound in rock salt: it strips illusion and exposes every hairline seam.',
  },
  {
    id: 'ember',
    key: '1',
    name: 'Ember',
    img: 'art/spells/ember.webp',
    tone: '#cb5434',
    cost: 16,
    cd: 0.85,
    summary: 'Hurl a blazing bolt of furnace fire for 30 arcane damage (scales with Widow’s star).',
    lore: 'Drawn from the breath of the smelting pits—swift, bright, and unforgiving at range.',
  },
  {
    id: 'ice',
    key: '2',
    name: 'Rime',
    img: 'art/spells/ice.webp',
    tone: '#5998bd',
    cost: 24,
    cd: 4,
    summary: 'Freeze nearby foes in alpine crystal (3.6s) and slow Ruprecht. Pair with Shattering Blow.',
    lore: 'Calls down the Nordkette frost in a heartbeat, locking blade and breath alike.',
  },
  {
    id: 'ward',
    key: '3',
    name: 'Aegis',
    img: 'art/spells/ward.webp',
    tone: '#705596',
    cost: 26,
    cd: 9,
    summary: 'Raise an arcane barrier that turns aside all harm and dragon fire for 4 seconds.',
    lore: 'A geometric salt-ward spun into a crystalline sphere around the caster.',
  },
  {
    id: 'bloom',
    key: '4',
    name: 'Bloom',
    img: 'art/spells/bloom.webp',
    tone: '#518842',
    cost: 34,
    cd: 7,
    summary: 'Mend wounds and restore 44 vitality instantly in a swirl of alpine light.',
    lore: 'Spring thaw coaxed out of frozen stone—quiet magic remembered from the valley meadows.',
  },
]

export const veitSpellArt = [
  {
    id: 'reveal',
    key: 'R',
    name: 'Salt Sight',
    img: 'art/spells/reveal.webp',
    tone: '#298b87',
    cost: 0,
    cd: 2.4,
    summary: 'Uncover hidden pages, letters, caches & seams, shatter wards, and trace a golden trail.',
    lore: 'Veit’s scholarly sight reads every imprint kept in stone, wax, and coin.',
  },
  {
    id: 'ember',
    key: '1',
    name: 'Brine Seal',
    img: 'art/spells/ember.webp',
    tone: '#cb5434',
    cost: 13,
    cd: 0.58,
    summary: 'Hurl a rune bolt that seals foes (+30% Mara dmg, -25% foe dmg) or triggers Twin Shatter on frozen targets.',
    lore: 'An assay-rune branded in burning brine that weakens armour and cracks alpine frost.',
  },
  {
    id: 'ice',
    key: '2',
    name: 'Glacial Bind',
    img: 'art/spells/ice.webp',
    tone: '#5998bd',
    cost: 24,
    cd: 4,
    summary: 'Wide 18m alpine frost burst that freezes foes for 3.8s, priming Mara’s Twin Shatter.',
    lore: 'Calls the Nordkette winter into a courtyard, freezing guards mid-stride.',
  },
  {
    id: 'ward',
    key: '3',
    name: 'Sanctuary',
    img: 'art/spells/ward.webp',
    tone: '#705596',
    cost: 26,
    cd: 9,
    summary: 'Project a crystal Aegis onto BOTH Veit and Mara (22m) and restore +15 focus to both.',
    lore: 'A twin salt-ward tuned to Mara’s ring so two fighters share one unbreakable shield.',
  },
  {
    id: 'bloom',
    key: '4',
    name: 'Mending Tide',
    img: 'art/spells/bloom.webp',
    tone: '#518842',
    cost: 34,
    cd: 7,
    summary: 'Restore +44 HP to Veit and Mara (22m) and revive downed Mara from up to 16m away.',
    lore: 'Warm spring-water magic that pulls a fallen companion back onto their feet.',
  },
]

export const chapterArt = [
  'art/quests/hearth.webp', // 0 The eighth bell
  'art/quests/church.webp', // 1 The hollow coin
  'art/quests/mint.webp', // 2 The price of salt
  'art/quests/shrine.webp', // 3 Breath of the mountain
  'art/quests/shrine.webp', // 4 A will in two hands
  'art/quests/bridge.webp', // 5 The horse in the river
  'art/quests/roof.webp', // 6 Under a thousand suns
  'art/quests/roof.webp', // 7 A borrowed tongue
  'art/quests/pit.webp', // 8 The last assayer
  'art/quests/hearth.webp', // 9 What the living owe
  'art/quests/hearth.webp', // 10 After the thaw
]

export const sideQuestArt = {
  wicks: 'art/portraits/inn.webp',
  post: 'art/quests/post.webp',
  aerie: 'art/quests/aerie.webp',
  caches: 'art/items/silver.webp',
  book: 'art/quests/book.webp',
}

export const codex = [
  {
    name: 'Mara',
    role: 'Silver Assayer of Hall',
    img: 'art/portraits/mara.webp',
    bio: 'Daughter of Hall’s late mine keeper. Her teeth tested every silver blank struck at Hasegg—and now she hears her mother’s song trapped inside a widow’s coin.',
  },
  {
    name: 'Veit',
    role: 'Salt Seer',
    img: 'art/portraits/veit.webp',
    bio: 'Scholar of salt-memory and old books. He walks at Mara’s side, binding moments into crystal while carrying a confession of his own.',
  },
  {
    name: 'Ruprecht',
    role: 'Mint Master · The False Heir',
    img: 'art/portraits/ruprecht.webp',
    bio: 'Lord of the eighth furnace. He gilds lead with stolen voices and wears a silver collar forged to outlast every winter in the valley.',
  },
  {
    name: 'Elsbeth',
    role: 'Chandler of Hall',
    img: 'art/portraits/elsbeth.webp',
    bio: 'Keeps a candle and supply stall on the Hall market square. Her husband’s last wage coin refuses to rest beneath his empty chair.',
  },
  {
    name: 'Jörg',
    role: 'Coppersmith of Innsbruck',
    img: 'art/portraits/jorg.webp',
    bio: 'Master smith near the Golden Roof. He knows bad silver by its dark seam and hammers lanterns meant for the deep galleries.',
  },
  {
    name: 'Leni',
    role: 'Ferry Keeper of Mariahilf',
    img: 'art/portraits/leni.webp',
    bio: 'Tends the crossing west of the Inn bridge. The cold river ropes have burnt her palms raw, yet she never lets the ferry drift.',
  },
  {
    name: 'Silex',
    role: 'Bonded Alpine Dragon',
    img: 'art/items/silex.webp',
    bio: 'A petrol-blue horned dragon with copper-red wings. Still answers Mara’s whistle above the spires of Hall and melts salt locks with ease.',
  },
  {
    name: 'Cinder',
    role: 'Wild Emberwing of the Red Aerie',
    img: 'art/items/cinder.webp',
    bio: 'A fierce crimson dragon nesting north of the salt shrine. Yielding only to a worthy rider, its breath burns hotter than any forge.',
  },
  {
    name: 'The Eighth Circle (after Bouguereau)',
    role: 'Oil Canvas · Burg Hasegg Mint',
    img: 'art/paintings/dante_virgil.webp',
    bio: 'A fiery Salon canvas after William-Adolphe Bouguereau’s Dante and Virgil in Hell (1850, Inferno Canto XXX): in the Eighth Circle of coin-counterfeiters and forged wills, the avenger sinks teeth into the alchemist’s throat while Virgil looks on. Ruprecht hung it in Hasegg’s mint hall as a boast—never guessing Mara’s tooth-mark would fulfil it.',
  },
  {
    name: 'The Furies of the Salt Gallery',
    role: 'Oil Canvas · Burg Hasegg Mint',
    img: 'art/paintings/orestes.webp',
    bio: 'After Bouguereau’s Remorse of Orestes (1862): a crowned false heir recoils beneath vaulted arches as seven pale miners’ shades close in with lanterns. Hall’s assayers whisper that the paint sweats brine whenever the lower gallery floods.',
  },
  {
    name: 'The Choir of the Eight Bells',
    role: 'Oil Canvas · St. Nikolaus',
    img: 'art/paintings/angels.webp',
    bio: 'After Bouguereau’s Song of the Angels (1881): golden-robed musicians keep vigil over a sleeping child in candlelit stone. Gifted to St. Nikolaus by the miners’ guild so the seven lost men—and the eighth voice—would never sing alone.',
  },
  {
    name: 'The Assayer’s Bite & The Curse of the Collar',
    role: 'Chronicle · Law of the Hasegg Mint',
    img: 'art/paintings/dante_virgil.webp',
    bio: 'By the ancient Law of the Assayer’s Seal (Probierbiss), an assayer’s tooth-mark struck into a master die binds every ounce of alloy to that living hand. Because Mara’s mother hid Mara’s childhood milk tooth inside the Hasegg die, no steel blade, salt spell, or dragon flame can shatter Ruprecht’s forged silver collar—killing him by fire would trap the eight stolen voices in molten lead forever. Only Mara’s own teeth biting straight through the hairline seam at his throat can unseal the silver and banish the curse.',
  },
  {
    name: 'The First Mourning of Hall',
    role: 'Oil Canvas · Elsbeth’s Shop',
    img: 'art/paintings/mourning.webp',
    bio: 'After Bouguereau’s First Mourning (1888): a Tyrolean widow bows beside a winter hearth while seven silver talers glimmer on dark oak. Elsbeth kept it behind her counter the winter her husband’s coin first began to hum.',
  },
]
