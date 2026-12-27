// The houses, stores and motel that stand alone by the roads: where, which way they face, what is inside, and how far round them the ground is levelled

// past this x there is no land, only the rooms behind the doors
export const FAR = 3500;
// the cabins' sizes: across, deep, up to the eaves, and the roof's rise
export const CABIN = { w: 5.2, d: 4.2, h: 2.5, rise: 1.75, door: 1.1 };
export const STORE = { w: 9.4, d: 7.6, h: 3.3 };
// the motel's rooms in a row, each so wide, with the office at its end
export const MOTEL = { rooms: 4, unit: 4.7, office: 4.6, d: 6, h: 2.75, blocked: [2, 3] };

// a town's kinds of house: across, deep, and how far along its front the door is
// a broken cabin whose doorway is open, w by d: what is left of its walls, its fallen corner, its chimney and its wood, [x, z, w, d]
export const ruinWalls = (w = 5.2, d = 4.2) => {
  const [X, Z] = [w / 2, d / 2];
  return [[(0.5 - X) / 2, Z, X + 0.5, 0.36], [0, -Z, w + 0.6, 0.36], [-X, 0, 0.36, d + 0.4], [X, -0.2 * d, 0.36, 0.6 * d], [X - 0.1, Z - 0.3, 1.1, 1.2], [-X - 0.52, -0.85, 0.9, 0.9], [X + 0.65, -0.7, 0.6, 2.1]];
};
export const PLANS = {
  cottage: { w: 8.2, d: 6.6, door: -0.6 }, tall: { w: 6.6, d: 7.4, door: -1.7 }, shop: { w: 7.6, d: 6.4, door: 1.75 }, works: { w: 8.4, d: 7, door: 2.4 }, hall: { w: 8.8, d: 10.4, door: 0 },
  shed: { w: 3.7, d: 3, door: 0 }, sento: { w: 10.8, d: 8.6, door: 0 }, signal: { w: 10.4, d: 6.8, door: 2.5 },
  halt: { w: 8.6, d: 5.2, door: 0 }, kura: { w: 4.8, d: 6.2, door: 0 },
  cabin: { w: CABIN.w, d: CABIN.d, door: CABIN.door }, lone: { w: CABIN.w, d: CABIN.d, door: CABIN.door },
};
const [SAND, SKY, ROSE, MOSS, CREAM, SLATE, OCHRE] = [[0.86, 0.74, 0.52], [0.42, 0.58, 0.68], [0.72, 0.36, 0.3], [0.42, 0.52, 0.36], [0.92, 0.86, 0.7], [0.46, 0.5, 0.54], [0.8, 0.56, 0.28]];

// yaw is the way their fronts look; inside names a room of rooms.js for good
export const HOMES = [
  // cabins by the roads, each with a neighbour or two, a fence, a path and its wood
  { id: 'shore', what: 'yard', name: 'the shore cabin', x: -197.2, z: 139.2, yaw: 0.08, r: 12, firs: [[1.6, 1.6, 4.3]],
    houses: [{ shape: 'lone', x: -3.8, z: -1.6, yaw: 0.14, look: 'snowed', inside: 'reader' }, { shape: 'cabin', x: 6, z: -4, yaw: -0.36, state: 'worn' }, { shape: 'shed', x: -10, z: 3.4, yaw: 1.2, tone: [0.5, 0.44, 0.36] }], racks: [[-10.3, -3.4, 1.35, 'salmon']],
    fences: [['board', 'normal', [[-11, 8.4], [-4, 10.4], [-1.6, 10.6]]], ['board', 'crooked', [[2, 10.6], [9.6, 8.4]]]], paths: [['boards', [-2.4, 2.4], [0.2, 6.4], [0.2, 11.6]], ['boards', [6, 0.2], [0.2, 6.4]]], cars: [['estate', 6.6, 5.2, 1.1, { tone: [0.4, 0.5, 0.42], flat: [2] }]], woods: [[1.1, -6.6, 0, 9]] },
  { id: 'reeds', what: 'yard', name: 'the reed cabin', x: -269.4, z: 188.3, yaw: 1.01, r: 12, firs: [[2, 1.2, 4.1]],
    houses: [{ shape: 'lone', x: -3.6, z: -1.4, yaw: 0.12, look: 'normal', inside: 'boatless', bulb: false }, { shape: 'cabin', x: 6.2, z: -3.4, yaw: -0.36, state: 'ruin', left: 'gone' }, { shape: 'shed', x: 9.8, z: 4, yaw: -1.3, state: 'worn', tone: [0.42, 0.5, 0.5] }],
    fences: [['wire', 'normal', [[-10.6, 8], [-2, 10.2]]], ['wire', 'crooked', [[2.4, 10.2], [8.6, 8.8]]]], paths: [['boards', [-2.2, 2.6], [0.2, 7], [0.2, 11.4]]], cars: [], woods: [[-10.4, 2.4, 1.3, 9]] },
  { id: 'bluff', what: 'yard', name: 'the bluff cabin', x: -302.8, z: 300.7, yaw: 2.14, r: 12, firs: [[-0.6, 1.6, 4.4]],
    houses: [{ shape: 'lone', x: 3.4, z: -1.8, yaw: -0.12, look: 'crooked', inside: 'radioless', bulb: false }, { shape: 'cabin', x: -6.6, z: -3, yaw: 0.34, state: 'sound' }, { shape: 'shed', x: -10.2, z: 4.2, yaw: 1.3, state: 'ruin' }],
    fences: [['board', 'snowed', [[-9.4, 8.8], [-1.8, 10.6]]], ['board', 'normal', [[2, 10.6], [9.8, 8.6]]]], paths: [['boards', [4.2, 2], [0.2, 7], [0.2, 11.4]], ['boards', [-4.4, 1], [0.2, 7]]], cars: [['pickup', 8.6, 4.4, 0.4, { tone: [0.34, 0.4, 0.46], flat: [1] }]], woods: [[-1.9, -5.6, 0, 9]] },
  { id: 'ridge', what: 'yard', name: 'the ridge cabin', x: 189.7, z: -1.7, yaw: -0.66, r: 11, firs: [[1.6, 2, 4.2]],
    houses: [{ shape: 'lone', x: -3.6, z: -1.4, yaw: 0.12, look: 'snowed', inside: 'trapper' }, { shape: 'shed', x: 3.6, z: -4.4, yaw: -0.2, tone: [0.56, 0.4, 0.3] }, { shape: 'shed', x: 8.4, z: -0.6, yaw: -0.8, state: 'ruin' }],
    fences: [['board', 'normal', [[-9.6, 7.4], [-1.8, 9.4]]], ['board', 'snowed', [[2, 9.4], [9.4, 7.2]]]], paths: [['boards', [-2.3, 2.6], [0.1, 6], [0.1, 10.4]]], cars: [['jeep', 5.4, 4.2, 0.9]], woods: [[-9, 3.4, 1.4, 9]] },
  { id: 'bend', what: 'yard', name: 'the cabin at the bend', x: 72.4, z: 19.1, yaw: 0.33, r: 11, firs: [[0, 2, 4.1]],
    houses: [{ shape: 'lone', x: 3.2, z: -1.6, yaw: -0.14, look: 'normal', inside: 'trapperless', bulb: false }, { shape: 'cabin', x: -6.2, z: -2.4, yaw: 0.36, state: 'ruin', left: 'hung' }],
    fences: [['board', 'crooked', [[-9.6, 7.2], [-1.8, 9.4]]], ['board', 'destroyed', [[2, 9.4], [9.4, 7]]]], paths: [['boards', [3.8, 2.4], [0.1, 6.2], [0.1, 10.4]]], cars: [['hatch', -4.4, 4.6, 2, { tone: [0.62, 0.28, 0.22], flat: [0, 3] }]], woods: [[9, 3, -1.5, 9]] },
  // the radio station: its own building with the studio in it, where they slept, and the shed that fed it, log roads between them
  { id: 'halfway', what: 'yard', name: 'the radio station', x: -49.8, z: -221.3, yaw: 1.07, r: 13, firs: [[-6.4, 3.4, 4.5]],
    houses: [{ shape: 'signal', x: -4.6, z: -3.2, yaw: 0.14, inside: 'station', n: 1, name: 'the radio station' }, { shape: 'cabin', x: 5.2, z: -8.2, yaw: -0.12, state: 'sound', flue: false, inside: 'bunks', n: 2, name: 'the radio station’s bunkhouse' }, { shape: 'cabin', x: 9.4, z: -1.4, yaw: -0.5, state: 'worn', inside: 'power', n: 3, name: 'the radio station’s generator shed', paint: 0.8, stack: false }],
    fences: [['wire', 'normal', [[-13, 7], [-8.4, 10], [-2.4, 11.8]]], ['wire', 'crooked', [[2.4, 11.8], [8.8, 9.8], [13, 6.8]]]], paths: [['logs', [0, 12.6], [0, 5.4]], ['logs', [0, 5.4], [-1.9, 2.6]], ['logs', [0, 5.4], [4.6, -0.6], [6.1, -4.6]], ['logs', [0, 5.4], [7.6, 2.2]]],
    cars: [['jeep', 5.6, 6.6, 1.2]], woods: [[10.6, -6.4, -0.9, 9]], aerials: [[-1.2, -10.6, 24]], boards: [['半道放送局', -3.4, 9.6, 0.15]] },
  { id: 'far', what: 'yard', name: 'the last cabin', x: -52.4, z: -532.7, yaw: 2.42, r: 11, firs: [[1.2, 2, 4.1]],
    houses: [{ shape: 'lone', x: -3.4, z: -1.6, yaw: 0.12, look: 'normal', inside: 'readerless', bulb: false }, { shape: 'cabin', x: 5.8, z: -2.6, yaw: -0.36, state: 'sound' }],
    fences: [['wire', 'crooked', [[-9.4, 7.4], [-1.8, 9.6]]], ['wire', 'normal', [[2, 9.6], [9.4, 7.2]]]], paths: [['boards', [-2.1, 2.4], [0.1, 6], [0.1, 10.4]], ['boards', [5.4, 1.4], [0.1, 6]]], cars: [], woods: [[-9, 3.2, 1.4, 9]] },
  { id: 'store', what: 'store', name: 'Northline Provisions', x: -37.1, z: -26.9, yaw: 2.23, r: 9, sign: 'NORTHLINE', tone: [0.5, 0.72, 0.7], inside: 'store' },
  { id: 'fuel', what: 'store', name: 'Halfway Fuel', x: 18.2, z: -252.9, yaw: -2.31, r: 9, sign: 'HALFWAY FUEL', tone: [0.86, 0.42, 0.34], inside: 'fuel' },
  { id: 'motel', what: 'motel', name: 'the Cold Lantern motel', x: -38.2, z: -143.6, yaw: -1.92, r: 16, lift: 1.7, inside: { 1: 'motel', 4: 'holed', 5: 'lobby' } },
  // the town of Blackmore, yard by yard from the lab to the chapel: houses [shape, x, z, yaw, state], lift raises the yard toward the road
  { id: 'foundry', what: 'yard', town: true, name: 'Blackmore', x: -58, z: -107, yaw: -1.99, r: 13, firs: [[4.2, 3.2, 4.4]], lift: 0.5,
    houses: [{ shape: 'cottage', x: -8, z: -2.6, yaw: 0.3, state: 'ruin', tone: SAND }, { shape: 'tall', x: 0.4, z: -6, state: 'worn', tone: SKY }, { shape: 'shop', x: 8.6, z: -2.4, yaw: -0.32, state: 'sound', tone: ROSE, sign: '黒野製パン', lights: true, pines: [1.05, 3.75], tins: [['left', 1.95, 1.5, '黒野味噌', [0.06, 0.11, 0.4]]], inside: 'bakery', n: 1, name: 'the bakery', late: true }],
    fences: [['board', 'crooked', [[-12.4, 5.6], [-5.6, 8.2]]], ['board', 'snowed', [[4.6, 8.2], [12.2, 5.8]]]], paths: [['boards', [8.4, 2.4], [3, 8.4], [0.6, 12.4]], ['boards', [-1.2, -1.4], [0.8, 7.8]]],
    cars: [['hatch', -3.4, 4.2, 0.9, { tone: [0.5, 0.62, 0.7], flat: [1] }]], woods: [[5.6, -8.7, 0]], strings: [[[-6.4, 9.6], [0, 9.2], [6.7, 8.5]]] },
  { id: 'works', what: 'yard', town: true, name: 'Blackmore', x: -81, z: -151, yaw: 1.2, r: 14, firs: [[4.4, -1.2, 4.2]], lift: -0.9,
    houses: [{ shape: 'works', x: -8.4, z: -3, yaw: 0.28, state: 'worn', tone: SLATE, inside: 'workshop', n: 1, name: 'the Blackmore workshop' }, { shape: 'cottage', x: 1.3, z: -6.6, state: 'sound', tone: CREAM, lights: true, inside: 'family', n: 2, name: 'the house by the workshop', late: true }, { shape: 'tall', x: 9.8, z: -2.6, yaw: -0.3, state: 'ruin', tone: MOSS }],
    fences: [['board', 'normal', [[-2.6, -0.6], [-2.2, 5.4]]], ['wire', 'crooked', [[6.2, 9], [13, 6.6]]]], paths: [['boards', [0.6, -1.2], [0.8, 9.4]]],
    cars: [['pickup', -8.8, 5.2, 0.5, { tone: [0.7, 0.5, 0.3] }], ['estate', 5, 3.4, 2.5, { tone: [0.46, 0.5, 0.52], flat: [0, 2] }]], woods: [[7.4, -9, 0, 13]], strings: [[[-4.2, 9.8], [4.4, 9.8]]] },
  { id: 'square', what: 'yard', town: true, name: 'Blackmore', x: -20, z: -190, yaw: -2.01, r: 15, firs: [[-4.4, 8.4, 5.6]], lift: 2.4,
    houses: [{ shape: 'hall', x: 0, z: -7.6, state: 'sound', tone: CREAM, lights: true, pines: [1.95, 7.3], inside: 'townhall', n: 2, name: 'the town hall', late: true }, { shape: 'cottage', x: -10.2, z: -2.4, yaw: 0.36, state: 'sound', tone: SKY, lights: true, pines: [1.35, 5.0], inside: 'home', n: 1, name: 'the house on the square' }, { shape: 'shop', x: 10, z: -2.6, yaw: -0.36, state: 'sound', tone: OCHRE, sign: '黒野郵便局', post: true, tins: [['left', 1.95, 1.5, '鴉印石鹸', [0.62, 0.07, 0.05]]], lights: true, inside: 'post', n: 3, name: 'the post office', late: true }],
    fences: [['board', 'snowed', [[-14.6, 5.6], [-8, 8.6]]]], paths: [['boards', [0, 0.2], [0, 6.4], [0, 13.2]], ['boards', [-9.3, 2.4], [0, 6.4]], ['boards', [9.8, 2], [0, 6.4]]],
    cars: [['saloon', 9.6, 7.2, 1.9, { tone: [0.62, 0.24, 0.2] }]], woods: [[-14.4, -8, 0.5]], strings: [[[-8.6, 9.8], [-3.4, 3.4, 5], [3.4, 3.4, 5], [8.6, 10.2]]] },
  { id: 'terrace', what: 'yard', town: true, name: 'Blackmore', x: -2, z: -219, yaw: -2.26, r: 13, firs: [[-4.2, 3.6, 4.5]], lift: 2.3,
    houses: [{ shape: 'tall', x: -8, z: -2.8, yaw: 0.3, state: 'worn', tone: OCHRE, lights: true, inside: 'ochre', n: 2, up: true, name: 'the ochre house', late: true }, { shape: 'shop', x: 0.2, z: -6.2, state: 'worn', tone: [0.62, 0.74, 0.72], sign: '黒野診療所', inside: 'clinic', n: 1, name: 'the Blackmore clinic', paint: [0.9, 0.95, 0.95] }, { shape: 'cottage', x: 9, z: -2.2, yaw: -0.3, state: 'burnt' }],
    fences: [['block', 'crooked', [[-12, 6], [-5.4, 8.6]]]], paths: [['boards', [1.8, -2.2], [0.6, 6], [0.4, 12]]], cars: [['van', 4.6, 4.6, 0.7, { tone: [0.86, 0.86, 0.8] }]], woods: [[-5.4, -8.9, 0]], strings: [[[-6.6, 9.8], [6.4, 9.8]]] },
  { id: 'bank', what: 'yard', town: true, name: 'Blackmore', x: -23, z: -260, yaw: 0.75, r: 13, firs: [[-3.6, 1.2, 4.3]], lift: -1.6,
    houses: [{ shape: 'cottage', x: -8, z: -2.8, yaw: 0.3, state: 'worn', tone: MOSS, lights: true, inside: 'green', n: 1, name: 'the green house' }, { shape: 'tall', x: 0.8, z: -6.2, state: 'sound', tone: ROSE, lights: true, pines: [1.0, 5.4], inside: 'rose', n: 2, up: true, name: 'the rose house', late: true }, { shape: 'shop', x: 8.8, z: -2.4, yaw: -0.3, state: 'ruin', tone: SLATE }],
    fences: [['board', 'snowed', [[-12.4, 5.8], [-5.8, 8.4]]], ['board', 'destroyed', [[5, 8.4], [12, 6]]]], paths: [['boards', [-0.9, -1.4], [0.4, 6], [0.2, 12]], ['boards', [-7.4, 2.2], [0.4, 6]]],
    cars: [['estate', 5.4, 4.6, 2.2, { tone: [0.36, 0.42, 0.34], flat: [3] }]], woods: [[5.9, -8.7, 0]], strings: [[[-6.6, 10], [6.2, 9.8]]] },
  { id: 'slope', what: 'yard', town: true, name: 'Blackmore', x: 4, z: -287, yaw: 0.63, r: 13, firs: [[2.8, -0.4, 4.1]], lift: -1.2,
    houses: [{ shape: 'tall', x: -8, z: -2.6, yaw: 0.3, state: 'ruin', tone: CREAM }, { shape: 'cottage', x: 0.4, z: -6.4, state: 'sound', tone: OCHRE, lights: true, pines: [1.35, 5.0], inside: 'slope', n: 1, name: 'the house on the slope', late: true }, { shape: 'works', x: 9.4, z: -2.2, yaw: -0.3, state: 'worn', tone: ROSE }],
    fences: [['board', 'normal', [[-2.9, 1.2], [-2.7, 6]]], ['wire', 'normal', [[-12.6, 6], [-5.6, 8.6]]]], paths: [['boards', [-0.2, -1], [0.2, 11.6]]], cars: [['hatch', 4.2, 4.4, 0.4, { tone: [0.74, 0.6, 0.24] }]], woods: [[-6, -8.9, 0, 12]], strings: [[[-6.2, 9.8], [6.4, 9.8]]], racks: [[10.4, 6, -0.4, 'persimmon']] },
  { id: 'turning', what: 'yard', town: true, name: 'Blackmore', x: 41, z: -273, yaw: -2.41, r: 12, firs: [[-1, 1.4, 4.3]], lift: 0,
    houses: [{ shape: 'cottage', x: -5.4, z: -3.6, yaw: 0.2, state: 'worn', tone: SAND, lights: true, inside: 'turning', n: 1, name: 'the house at the turning' }, { shape: 'tall', x: 5, z: -4, yaw: -0.22, state: 'burnt' }],
    fences: [['board', 'crooked', [[-11.4, 4.4], [-5, 7.6]]]], paths: [['boards', [-5.4, 1.6], [-1, 7], [-0.4, 11]]], cars: [['saloon', 4.8, 4.4, 1.1, { tone: [0.3, 0.36, 0.44], flat: [0] }]], woods: [[0.4, -8.2, 0]], strings: [[[-4.4, 9], [6, 8.6]]], racks: [[-8.9, 2.2, 0.5, 'persimmon']] },
  { id: 'lastyard', what: 'yard', town: true, name: 'Blackmore', x: 97, z: -311, yaw: -2.86, r: 11, firs: [[-0.6, 1.6, 4.3]], lift: 0.5,
    houses: [{ shape: 'cottage', x: -5, z: -3.2, yaw: 0.18, state: 'sound', tone: SKY, lights: true, inside: 'priest', n: 1, name: 'the priest’s house' }, { shape: 'tall', x: 4.6, z: -3.4, yaw: -0.18, state: 'ruin', tone: SAND }],
    fences: [['board', 'snowed', [[-10.6, 4.2], [-4.4, 7]]]], paths: [['boards', [-5, 2.2], [-0.6, 6.6], [0, 10.6]]], cars: [], woods: [[0.2, -8.1, 0]], strings: [[[-3.6, 8.4], [5, 7.8]]], racks: [[8.2, 3, -0.25, 'radish']] },
  // the shrine above the road, the fire watch with its tower and storehouse, and the station at the end of the line
  { id: 'jinja', what: 'grounds', name: 'the Blackmore shrine', x: -34, z: -239, yaw: 0.95, r: 10.5, lift: -1.5 },
  { id: 'watch', what: 'yard', name: 'the fire watch', x: -69, z: -172, yaw: 1.21, r: 9.5, lift: -1.1,
    houses: [{ shape: 'kura', x: -3.9, z: -2.6, yaw: 0.12, state: 'sound', inside: 'kura', n: 1, name: 'the fire watch’s storehouse', late: 2 }, { shape: 'shed', x: 6.6, z: -3.4, yaw: -0.4, state: 'sound', tone: [0.5, 0.44, 0.36] }],
    fences: [['board', 'snowed', [[-9, 3.4], [-4.2, 6.4]]]], paths: [['boards', [-3.6, 1.6], [0.2, 5], [0.2, 9.4]]], cars: [], woods: [[1.6, -7.4, 0, 9]], more: 'watch' },
  { id: 'halt', what: 'yard', name: 'Kurono station', x: 11, z: -28, yaw: -0.93, r: 16, firs: [[4.4, 5.2, 4.8]],
    houses: [{ shape: 'halt', x: -1, z: -1.9, state: 'sound', tone: [0.8, 0.72, 0.56], roof: 'red', lights: true, tins: [['left', 1.75, 1.5, '霜露サイダー', [0.04, 0.3, 0.22]], ['right', 1.4, 1.5, '黒野味噌', [0.06, 0.11, 0.4]]], inside: 'station9', n: 1, name: 'Kurono station', late: 2 }, { shape: 'shed', x: 8.4, z: -1.6, yaw: -0.16, state: 'worn', tone: [0.42, 0.5, 0.5] }],
    fences: [['board', 'normal', [[-13.4, -4.6], [-6.4, -4.4]]], ['board', 'snowed', [[4.6, -4.4], [6, -4.4]]]], paths: [['boards', [-1, 3.2], [-0.4, 9], [0, 15.4]]], cars: [], woods: [[11.6, 0.6, -1.2, 9]], more: 'halt' },
];
