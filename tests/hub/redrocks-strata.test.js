import { test, ok } from './run.js';
import { strataGrid } from '../../src/redrocks/strata.js';

const COLS = 120;
const ROWS = 40;
const AIR = new Set([0, 7]);
const at = (s, c, r) => s.layer[r * COLS + c];
const firstOf = (s, r, L) => {
  for (let c = 0; c < COLS; c++) if (at(s, c, r) === L) return c;
  return -1;
};
const ground = (s, c) => {
  for (let r = 0; r < ROWS; r++) if (!AIR.has(at(s, c, r))) return r;
  return ROWS;
};

test('basement to the west, sandstone to the east', () => {
  const s = strataGrid(COLS, ROWS);
  ok(at(s, 0, ROWS - 1) === 1, `bottom-left is layer ${at(s, 0, ROWS - 1)}`);
  let bed = false;
  for (let c = COLS / 2; c < COLS; c++) if (at(s, c, ROWS - 1) >= 2 && at(s, c, ROWS - 1) <= 5) bed = true;
  ok(bed, 'no Fountain bed in the right half of the bottom row');
});

test('the beds are tilted under the ground', () => {
  const s = strataGrid(COLS, ROWS);
  const high = firstOf(s, 28, 3);
  const low = firstOf(s, ROWS - 1, 3);
  ok(high >= 0 && low >= 0, `layer 3 at row 28: ${high}, row ${ROWS - 1}: ${low}`);
  ok(low - high >= 6, `layer 3 starts at ${high} on row 28 and ${low} on row ${ROWS - 1}`);
});

test('every layer appears, junipers too', () => {
  const seen = new Set(strataGrid(COLS, ROWS).layer);
  for (let L = 0; L <= 7; L++) ok(seen.has(L), `layer ${L} missing`);
});

test('nothing floats: under the ground line there is no sky, and junipers stand on it', () => {
  for (const [cols, rows] of [[COLS, ROWS], [86, 27], [146, 38], [229, 38]]) {
    const s = strataGrid(cols, rows);
    for (let c = 0; c < cols; c++) {
      let r = 0;
      while (r < rows && AIR.has(s.layer[r * cols + c])) r++;
      for (let k = r; k < rows; k++) {
        ok(!AIR.has(s.layer[k * cols + c]), `${cols}x${rows}: sky under the ground at column ${c}, row ${k}`);
      }
      for (let k = 0; k < rows - 1; k++) {
        if (s.layer[k * cols + c] === 7) {
          ok(!AIR.has(s.layer[(k + 1) * cols + c]), `${cols}x${rows}: juniper in the air at column ${c}, row ${k}`);
        }
      }
    }
  }
});

test('the hard beds stand as fins, no higher than the top quarter', () => {
  const s = strataGrid(COLS, ROWS);
  const plains = ground(s, COLS - 1);
  const fins = [];
  let run = null;
  for (let c = 0; c < COLS; c++) {
    const g = ground(s, c);
    const fin = g <= plains - 3 && (at(s, c, g) === 3 || at(s, c, g) === 5);
    if (fin && run) run.w++;
    else if (fin) fins.push((run = { c, w: 1, top: g }));
    else run = null;
    if (fin) run.top = Math.min(run.top, g);
  }
  const wide = fins.filter((f) => f.w >= 3);
  ok(wide.length >= 2, `fins: ${JSON.stringify(fins)}`);
  for (const f of wide) ok(f.top >= ROWS * 0.25, `a fin at column ${f.c} reaches row ${f.top}`);
});

test('the mountains rise in the west, in basement rock', () => {
  const s = strataGrid(COLS, ROWS);
  const plains = ground(s, COLS - 1);
  const west = ground(s, 0);
  ok(plains - west >= ROWS * 0.2, `west ground row ${west}, plains row ${plains}`);
  let r = ground(s, 2);
  while (r < ROWS && at(s, 2, r) === 6) r++;
  ok(at(s, 2, r) === 1, `under the soil at column 2 is layer ${at(s, 2, r)}`);
});
