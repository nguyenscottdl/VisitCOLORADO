// What the machine says as it boots: its firmware, the kernel's log, then its services one after another, and a job that waits for the ground for as long as that takes

import { AGAIN, counted, dice, FINDS, FIRMWARE, KERNEL, LOGIN, MADE, MORE, SERVICES, waiting } from './bootwords.js';

const KEPT = 90;
const FILLED = 118;
// how much of its time the firmware's screen has, and how long it counts its memory for
const [FIRST, COUNTS] = [0.2, 0.9];
const clamp01 = (x) => Math.min(1, Math.max(0, x));
// how many columns a line takes: a Japanese letter is two wide
export const colsOf = (text) => [...text].reduce((n, c) => n + (c >= '⺀' ? 2 : 1), 0);

// another kind each time, in no order
const findOf = (k) => (n) => {
  const pick = (i) => Math.floor(dice(i, 95) * FINDS.length);
  let text = FINDS[(pick(k) + (pick(k) === pick(k - 1) ? 1 : 0)) % FINDS.length](n);
  for (let i = 0; colsOf(text) < FILLED; i++) text += MORE[(n + i) % MORE.length](n);
  return text;
};
const STARS = ['*     ', '**    ', '***   ', ' ***  ', '  *** ', '   ***', '    **', '     *', '    **', '   ***', '  *** ', ' ***  ', '***   ', '**    '];

// when each of n lines comes, 0..1: in bursts, with a held breath here and there
function paced(n) {
  const gaps = Array.from({ length: n }, (_, i) => (dice(i, 90) > 0.93 ? 7 : dice(i, 91) > 0.6 ? 1.6 : 0.35));
  const all = gaps.reduce((a, b) => a + b, 0);
  let t = 0;
  return gaps.map((g) => ((t += g), t / all));
}
const ran = (l) => (typeof l === 'function' ? l : () => l);
const kernel = (l) => (f, n) => [null, l(f, n)];

// step({ s seconds in, hold: how long it goes on by itself, end 0..1 through handing over }, facts) adds what is due; facts: { day, place, server, user, temp in °C, heat 0..1, load: how much of the ground is there, or null after a restart }
export function createBootLog({ short = false } = {}) {
  const first = short ? [] : FIRMWARE.map((l) => (f) => { const [text, kind] = l(f); return [null, text, kind]; });
  // between its services the kernel goes on talking
  const rest = short ? AGAIN.map(ran) : [...KERNEL.map(kernel), ...SERVICES.flatMap((l, i) => [ran(l), ...(i > 3 && i % 2 ? [kernel((f, n) => findOf(n)(n))] : [])])];
  const script = [...first, ...rest];
  const from = first.length ? FIRST : 0;
  const due = [...first.map((_, i) => (from * 0.72 * i) / first.length), ...paced(rest.length).map((q) => from + (1 - from) * q)];
  const rows = [];
  let fresh = [];
  let next = 0;
  let finds = 0;
  let findAt = null;
  let made = 0;
  let told = 0;
  let stamp = 0;
  let status = null;
  let said = 0;
  let counting = null;
  const add = (tag, text, s, kind = null) => {
    const r = { text };
    if (tag) r.tag = tag;
    else if (kind) r.kind = kind;
    else r.at = stamp = Math.max(stamp + 0.000004 + 0.0009 * dice(said, 92), short ? 8123.4 + s : s < 1.4 ? 0 : (s - 1.4) * 1.31);
    if (kind === 'count') counting = { r, s };
    rows.push(r);
    fresh.push(r);
    said++;
    if (rows.length > KEPT) rows.shift();
  };
  return {
    rows,
    // the lines the last step added, how many there were in all, and the job it waits for: { mark, text } or null
    get fresh() {
      return fresh;
    },
    get said() {
      return said;
    },
    get status() {
      return status;
    },
    step({ s, hold, end = 0 }, facts) {
      const f = { day: 1, place: '', server: 'copper9', user: 'cyn', temp: 0, heat: 1, load: null, ...facts };
      fresh = [];
      const p = clamp01(s / (hold * 0.97));
      while (next < script.length && p >= due[next]) {
        // the kernel starts on an empty screen
        if (next === first.length) rows.length = 0;
        const [tag, text, kind] = script[next](f, next);
        next++;
        add(tag, text, s, kind);
      }
      if (counting) {
        const k = clamp01((s - counting.s) / COUNTS);
        counting.r.text = counted(next > first.length ? 1 : k * k * (3 - 2 * k));
        if (k >= 1) counting = null;
      }
      if (f.load === null) return this;
      if (s >= hold && end <= 0) {
        findAt ??= hold;
        while (findAt <= s) {
          if (made < MADE.length && f.load >= MADE[made][0]) add('OK', MADE[made++][1], findAt);
          else add(null, findOf(finds)(finds + 1000), findAt), finds++;
          const u = dice(finds + made, 93);
          findAt += u > 0.95 ? 0.95 : u > 0.6 ? 0.16 : 0.045;
        }
        status = { mark: STARS[Math.floor((s - hold) * 9) % STARS.length], text: waiting(Math.floor(s - hold), clamp01(f.load)) };
      }
      if (end > 0) {
        status = null;
        const last = LOGIN(f);
        while (told < last.length && end >= last[told][0]) add(last[told][1], last[told][2], s, 'plain'), told++;
      }
      return this;
    },
  };
}
