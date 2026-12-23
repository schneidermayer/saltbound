// The families' stories survive either disposition of the mine.
export const villagers = [
  { name: 'Elsbeth', job: 'Chandler of Hall', x: -7, z: 4.7, model: 1 },
  { name: 'Jörg', job: 'Coppersmith of Innsbruck', x: -1444, z: 7, model: 2 },
  { name: 'Leni', job: 'Ferry keeper of Mariahilf', x: -1615, z: 7, model: 4 },
]
const errands = [
  ['Seven wicks', 'Find Elsbeth at the Hall market.'],
  ['The lampsmith', 'Ask Jörg near the Golden Roof for seven copper lanterns.'],
  ['The toll', 'Take the lamps to Leni on the Mariahilf bank. Bring a draught for her burns.'],
  ['The return crossing', 'Tell Elsbeth what the river carried home.'],
  ['Seven wicks', 'The families lit the Inn. A wick now burns for every lost miner.'],
]
export const errand = (s) => errands[s.lamps || 0]
export const contact = (s) => villagers[[0, 1, 2, 0][s.lamps || 0]]
export function meet(g, npc) {
  const s = g.story,
    n = s.lamps || 0
  const talk = (...lines) => g.emit('conversation', lines)
  if (contact(s) === npc) {
    if (n === 2 && !s.potions) {
      talk([
        'Leni',
        'I’ve burnt both palms trying to hold the rope. A healing draught would see us across. Try your kitchen, or ask Elsbeth.',
      ])
      return
    }
    s.lamps = n + 1
    if (n === 0)
      talk(
        [
          'Elsbeth',
          'I know that sound. You carry my husband’s last wage. Every time I put the coin away it rolled back under his empty chair.',
        ],
        ['Mara', 'What can I do?'],
        [
          'Elsbeth',
          'I have seven wicks, one for each of the missing. Take them to Jörg in Innsbruck. Ask for the small lamps, the kind a person can float on the river.',
        ]
      )
    if (n === 1)
      talk(
        ['Jörg', 'I made these for the gallery. You can have them, but the copper is too heavy to float.'],
        ['Veit', 'I can write a feather’s name on each one. An old trick of mine.'],
        [
          'Jörg',
          'Then hurry to Leni. She tends the ferry west of the bridge. Take a draught. The ropes have cut her hands raw.',
        ]
      )
    if (n === 2) {
      s.potions--
      talk(
        ['Leni', 'That salve is good. Keep hold of the bow while I set them down.'],
        [
          'The Inn',
          'Three lamps turn in the current. Four join them. From each little copper dish a black crust of lead peels away and sinks.',
        ],
        [
          'Leni',
          'Take this back to Elsbeth. It’s the button off her man’s cuff. It was lying in the bottom of the very last lamp.',
        ]
      )
    }
    if (n === 3) {
      s.gold += 24
      s.herbs += 2
      talk(
        ['Elsbeth', 'Two holes too close together and one right through the edge. He made it himself.'],
        ['Mara', 'She puts it on the chair, in the hollow worn into the wood. This time it stays.'],
        ['Seven wicks', 'You receive 24 silver and two sprigs of sage. The lanterns will keep burning at the bridge.']
      )
      g.fx('loot', npc)
    }
    g.pin = null
    g.save()
    return
  }
  if (npc === villagers[0]) {
    g.emit('merchant')
    return
  }
  if (s.ending === 'river')
    talk([
      npc.name,
      'I’ve taken a share in the ferry. We’re calling it the Little Plum. Will you come to the launch?',
    ])
  else if (s.ending === 'common')
    talk([
      npc.name,
      'The pump broke yesterday. For once the foreman had money enough to mend it before the next shift.',
    ])
  else if (npc === villagers[1])
    talk([
      'Jörg',
      'Hold the silver to the light and turn it on its side. See the thin black line? I’d trust a promise from a fox before I’d trust that coin.',
    ])
  else
    talk([
      'Leni',
      'That mare was soaked to the ears. I dried her with my best shawl and still she wouldn’t let me lift her hoof.',
    ])
}
export function buy(g, id, forVeit = false) {
  const s = g.story
  const price = {
    potion: 5,
    armor: 22,
    cloak: 16,
    helm: 27,
    crystalStaff: 22,
    mantle: 16,
    signet: 24,
    brooch: 26,
  }[id]
  const isVeitItem = ['crystalStaff', 'mantle', 'signet', 'brooch'].includes(id)
  if (!price) return
  if (isVeitItem && s.veitBag?.includes(id)) return
  if (!isVeitItem && id !== 'potion' && s.bag.includes(id)) return
  if (s.gold < price) return g.say('You need ' + (price - s.gold) + ' more silver.')
  s.gold -= price
  if (id === 'potion') {
    s.potions++
    g.say('Healing draught purchased.')
  } else if (isVeitItem || forVeit) {
    g.rewardVeit(id)
  } else {
    g.reward(id)
  }
  g.emit('sound', 'equip')
  g.save()
}
