// The caves as a surveyor would draw them: the edge, the way up, the cathedral, the clock tower, the tunnels and their lifts; [x, z] in the cave's metres

import { CAVE, FEET, RAISED, STAIR, TUNNELS } from './cave.js';
import { CHURCH } from './cathedral.js';
import { at } from './drifts.js';

const TAU = Math.PI * 2;
const round = (x, z, rx, rz, n = 48) => Array.from({ length: n + 1 }, (_, i) => [x + rx * Math.cos((i / n) * TAU), z + rz * Math.sin((i / n) * TAU)]);
const box = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]];
const { z: Z, pit, clock } = CHURCH;

export const EDGE = round(CAVE.x, CAVE.z, CAVE.rx, CAVE.rz, 72);
export const CLOCK = { x: clock.x, z: Z + clock.z + 4, half: 4 };
export const CHOIR = { x: 0, z: Z + pit.z, r: 15.5 };
// each tunnel's middle line, from its mouth to its lift
export const WAYS_OUT = TUNNELS.map((t) => ({ id: t.id, points: Array.from({ length: 49 }, (_, i) => at(t, (i / 48) * t.long)).map((p) => [p.x, p.z]) }));
export const LIFTS = FEET.map(({ id, x, z }) => ({ id, x, z }));
// the building's outline and its parts, closed lines
export const WALLS = [
  box(-15.7, Z + 10, 15.7, Z + 58),
  box(-7.2, Z + 0.5, 7.2, Z + 58),
  ...[-1, 1].map((k) => box(k * 13 - 5.5, Z - 1, k * 13 + 5.5, Z + 10)),
  round(CHOIR.x, CHOIR.z, CHOIR.r, CHOIR.r, 18),
  round(CHOIR.x, CHOIR.z, pit.r, pit.r, 18),
  box(CLOCK.x - 4, CLOCK.z - 4, CLOCK.x + 4, CLOCK.z + 4),
];
export const STEPS = Array.from({ length: 9 }, (_, i) => STAIR.z0 + ((STAIR.z1 - STAIR.z0) * i) / 8).map((z) => [[-STAIR.x, z], [STAIR.x, z]]);
export const TERRACE = box(-RAISED.x, RAISED.z0, RAISED.x, RAISED.z1);
