import { random } from './geometry.js'

export const bounds = [-1830, 480, -390, 640]
export const arena = [-1000, -140]
export const shrine = [-705, 40]
export const city = [-1450, 0]
export const crossings = [
  { name: 'Innbrücke', x: -1570, z: 0, yaw: 0, half: 34 },
  { name: 'Toll crossing', x: -943, z: 321, yaw: -1.02, half: 43 },
  { name: 'Innsteg', x: 81, z: 551, yaw: 1.37, half: 37 },
]

// A compact, playable adaptation of the river bend. The Inn widens below
// the bridge, turns east, then winds past the outskirts of Hall.
export const river = [
  [-1588, -900],
  [-1595, -450],
  [-1583, -300],
  [-1570, -140],
  [-1570, 129],
  [-1573, 205],
  [-1532, 286],
  [-1467, 325],
  [-1332, 351],
  [-1259, 348],
  [-1104, 317],
  [-1009, 309],
  [-920, 324],
  [-819, 391],
  [-703, 428],
  [-610, 445],
  [-545, 510],
  [-480, 601],
  [-413, 708],
  [-326, 727],
  [-161, 625],
  [-70, 592],
  [145, 536],
  [316, 548],
  [780, 601],
]

function banks() {
  const edges = [[], []]
  for (let i = 0; i < river.length; i++) {
    const [x, z] = river[i],
      p = river[Math.max(i - 1, 0)],
      q = river[Math.min(i + 1, river.length - 1)]
    const a = Math.atan2(q[1] - p[1], q[0] - p[0])
    const r = i === 3 || i === 4 ? 30 : 30 + 5 * Math.sin(i * 1.93)
    for (const j of [0, 1]) edges[j].push([x + (j * 2 - 1) * r * Math.sin(a), z - (j * 2 - 1) * r * Math.cos(a)])
  }
  return edges[0].concat(edges[1].reverse())
}

export function prepareRegion(data, heights) {
  const rand = random(5486)
  // Place the main road through both markets and align it with Fassergasse.
  const path = (name, highway, points) => data.streets.push({ tags: { name, highway }, points })
  path('Salt road', 'residential', [
    [-520, 48.62],
    [-568, 61],
    [-594, 54],
    [-618, 39],
    [-673, 37],
    shrine,
    [-766, 53],
    [-808, 49],
    [-884, 24],
    [-940, 20],
    [-1000, 30],
    [-1091, 46],
    [-1144, 43],
    [-1228, 13],
    [-1261, 0],
    city,
    [-1695, 0],
    [-1800, -41],
    [-1910, -44],
  ])
  path('Toll road', 'track', [
    [-520, -139.28],
    [-585, -130],
    [-684, -57],
    shrine,
    [-765, 158],
    [-873, 251],
    [-915, 280],
    [-970, 366],
    [-1046, 488],
    [-1182, 541],
    [-1251, 710],
  ])
  path('The descent', 'track', [
    [-1000, 30],
    [-994, -12],
    [-992, -61],
    arena,
    [-1007, -206],
    [-1100, -302],
    [-1144, -499],
  ])
  path('Huntsmen’s path', 'path', [
    [-1377, -3],
    [-1377, -88],
    [-1353, -117],
    [-1283, -133],
    [-1256, -146],
    [-1204, -198],
    [-1167, -220],
    [-1081, -178],
    arena,
    [-912, -184],
    [-841, -181],
    [-749, -124],
    [-684, -57],
  ])
  path('Herzog-Friedrich-Straße', 'residential', [
    [-1450, -18],
    city,
    [-1450, 154],
    [-1433, 191],
    [-1348, 258],
    [-1178, 278],
    [-1015, 235],
    [-873, 251],
  ])
  path('Mariahilf', 'residential', [
    [-1614, -142],
    [-1614, 155],
    [-1592, 207],
    [-1564, 279],
    [-1536, 345],
  ])
  path('Inn quay', 'residential', [
    [-1529, -171],
    [-1529, 157],
    [-1510, 181],
    [-1481, 203],
    [-1433, 191],
  ])
  data.areas = data.areas.filter((a) => a.tags.natural !== 'water' || !a.outer.some(([x, z]) => z >= 500))
  data.areas.push({ tags: { natural: 'water', name: 'Inn' }, outer: banks(), holes: [] })

  let i = 0
  function house(x, z, w, d, levels, style) {
    const id = 'i' + ++i,
      h = levels * 3.47 + rand() * 1.7
    data.buildings.push({
      id,
      tags: { building: 'house' },
      holes: [],
      style,
      outer: [
        [x, z],
        [x + w, z],
        [x + w, z + d],
        [x, z + d],
      ],
    })
    heights[id] = [h, h + rand() * 2 + 3.1]
  }
  // Schematic street blocks. Alleys remain open across the town.
  for (const [x, w] of [
    [-1520, 18],
    [-1496, 18],
    [-1478, 14],
    [-1435, 19],
    [-1416, 16],
    [-1388, 16],
    [-1372, 16],
    [-1347, 14],
  ]) {
    for (const [z, count] of [
      [-132, 4],
      [-70, 4],
      [9, 4],
      [70, 4],
    ]) {
      if ((x === -1478 && z === -70) || (x === -1435 && z === -70)) continue
      for (let j = 0; j < count; j++) {
        if (x === -1435 && z === 9 && j === 0) continue
        house(x, z + j * 13, w - 0.04, 12.95, 3 + Math.floor(rand() * 2.2))
      }
    }
  }
  for (const x of [-1459, -1446]) house(x, -130, 12.9, 22, 4)
  for (const x of [-1459, -1446]) house(x, -102, 12.9, 22, 4)
  for (const x of [-1464, -1452]) house(x, -72, 11.9, 22, 3)
  for (const x of [-1479, -1467, -1435, -1423]) house(x, 135, 11.9, 20, 3)
  for (const z of [-115, -58, 17, 64, 126])
    for (let n = 0; n < 3; n++) {
      house(-1320 + n * 15, z + rand() * 2, 14.4, 22, 2 + Math.floor(rand() * 2))
    }
  for (let j = -10; j <= 10; j++) {
    if (!j) continue
    house(
      -1646.5,
      j * 13 - 6.46,
      20,
      12.92,
      3 + Math.floor(rand() * 2.5),
      [0, 5, 6, 2, 4, 7, 10, 8, 1, 3][Math.abs(j) % 10]
    )
  }
  // Sparse homesteads along the western half of the pass.
  for (const [x, z] of [
    [-634, 93],
    [-883, 91],
    [-1140, 98],
    [-1151, 125],
    [-1263, -64],
    [-1250, 229],
    [-646, -108],
    [-828, 205],
    [-1310, 205],
    [-1724, -55],
    [-1712, 78],
  ]) {
    house(x, z, 16, 11, 2)
    house(x - 17, z + 7, 9, 13, 1)
  }
}
