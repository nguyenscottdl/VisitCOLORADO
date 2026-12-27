import { test, ok, eq } from './run.js';
import { AMBIENCE, EVENTS, createScore } from '../../src/terminal/score.js';
import { createFirsts } from '../../src/terminal/firsts.js';
import { createHud } from '../../src/terminal/hud.js';
import { createLastPlace } from '../../src/terminal/lastplace.js';
import { loadLand } from '../../src/world/land.js';
import { SITES } from '../../src/world/sites.js';
import { WEATHERS } from '../../src/world/weather.js';

// a song that plays as fast as the test steps it, and a sound card that remembers its fades
function rig(songs = {}) {
  const made = [];
  let now = 0;
  class Tape extends EventTarget {
    constructor() {
      super();
      Object.assign(this, { src: '', currentTime: 0, duration: 100, paused: true });
      made.push(this);
    }
    play() { this.paused = false; return Promise.resolve(); }
    pause() { this.paused = true; }
    removeAttribute() {}
    load() {}
  }
  const param = () => {
    let [v0, t0, v1, t1] = [1, 0, 1, 0];
    const p = {
      get value() { return now >= t1 ? v1 : v0 + ((v1 - v0) * (now - t0)) / (t1 - t0); },
      set value(v) { v0 = v1 = v; t0 = t1 = now; },
      cancelScheduledValues() { const v = p.value; v0 = v1 = v; t0 = t1 = now; },
      setValueAtTime(v) { p.value = v; },
      linearRampToValueAtTime(v, t) { v0 = p.value; t0 = now; v1 = v; t1 = t; },
    };
    return p;
  };
  const node = (more = {}) => ({ connect: (to) => to, disconnect() {}, ...more });
  const AC = { get currentTime() { return now; }, createGain: () => node({ gain: param() }), createMediaElementSource: () => node() };
  const score = createScore(AC, node(), { makeAudio: () => new Tape(), load: (src) => src, ...songs });
  const run = (s) => { for (let i = 0; i < s * 10; i++) { now += 0.1; for (const t of made) if (!t.paused) t.currentTime = Math.min(t.duration, t.currentTime + 0.1); score.step(); } };
  // how loud each song is now, by its file
  const loud = () => Object.fromEntries(score.voices.map((q) => [q.song.file.split('/').pop(), q.loud]));
  return { score, run, made, loud };
}
const two = [{ file: 'a.mp3', name: 'A', by: 'x', level: 1 }, { file: 'b.mp3', name: 'B', by: 'x', level: 1 }];

test('music: ambience songs fade one into the next, never silent and never cut', () => {
  const { score, run, loud } = rig({ ambience: two });
  run(2);
  eq(score.voices.length, 0, 'nothing before you stand there');
  score.start();
  run(1);
  ok(loud()['a.mp3'] > 0 && loud()['a.mp3'] < 0.5, 'it comes up slowly');
  let [low, both, was] = [9, 0, 1];
  run(10);
  for (let i = 0; i < 2400; i++) {
    run(0.1);
    const all = Object.values(loud());
    const sum = all.reduce((a, b) => a + b, 0);
    low = Math.min(low, sum);
    ok(Math.abs(sum - was) < 0.1 || i === 0, `a jump of ${Math.abs(sum - was).toFixed(2)}`);
    was = sum;
    both += all.length > 1 && all[0] > 0.1 && all[1] > 0.1 ? 1 : 0;
  }
  ok(low > 0.5 && both > 40, `lowest ${low.toFixed(2)}, ${both} together`);
});

test('music: an event song takes over from the ambience, tells its name, and hands back', () => {
  const { score, run, loud } = rig({ ambience: two });
  score.start();
  run(20);
  eq(score.now, null);
  ok(score.event('stacks'), 'it plays');
  const file = EVENTS.stacks.file.split('/').pop();
  run(0.5);
  ok(loud()['a.mp3'] > 0.3 && loud()[file] >= 0, 'the ambience is still fading');
  run(8);
  ok(!(loud()['a.mp3'] > 0) && loud()[file] > 0.99, JSON.stringify(loud()));
  eq(score.now?.name, 'Dapper Cadaver');
  run(100);
  ok(score.now === null && loud()['a.mp3'] > 0.9, `back to the ambience: ${JSON.stringify(loud())}`);
  ok(!score.event('nothing'), 'no such song');
});

test('music: an event song that cannot be fetched leaves the ambience playing', async () => {
  const { score, run, loud } = rig({ ambience: two, load: (src) => (/event/.test(src) ? Promise.reject(new Error('gone')) : src) });
  score.start();
  run(10);
  score.event('lake');
  run(1);
  await new Promise((r) => setTimeout(r));
  run(10);
  ok(score.now === null && loud()['a.mp3'] > 0.99, JSON.stringify(loud()));
  ok(!score.event('lake'), 'and is not asked for again');
});

test('music: pausing holds it, leaving stops it', async () => {
  const { score, run, made } = rig({ ambience: two });
  score.start();
  run(10);
  score.pause(true);
  await new Promise((r) => setTimeout(r, 200));
  ok(made.every((t) => t.paused), 'held');
  const at = made[0].currentTime;
  score.pause(false);
  run(3);
  ok(made[0].currentTime > at + 2, 'and on from there');
  score.stop();
  run(4);
  ok(made.every((t) => t.paused) && !score.voices.length, 'gone');
});

test('music: every song is there, with its name and who made it', async () => {
  for (const s of [...AMBIENCE, ...Object.values(EVENTS)]) {
    ok(s.name && s.by && s.level > 0, s.file);
    const r = await fetch(`../../Assets/Music/${s.file}`);
    r.body?.cancel();
    ok(r.ok, s.file);
  }
  eq(['stacks', 'lake', 'cathedral'].map((k) => `${EVENTS[k].name} / ${EVENTS[k].by}`).join(' | '), 'Dapper Cadaver / Valve Studio Orchestra | Darkness Falls / Cris Velasco & Sascha Dikiciyan | Being X / Shūji Katayama');
});

test('firsts: the Stacks song starts at the lorry outside it, the lake from the crest of its hill', async () => {
  const land = await loadLand('../../Assets/World/land/');
  // walks a road, looking along it; returns how far off the place is when it is first seen whole
  const walked = (to, id, { x, z }) => {
    const firsts = createFirsts(land);
    const { points } = land.roads.find((r) => r.to === to);
    for (let i = 1; i < points.length; i++) {
      const [[ax, az], [bx, bz]] = [points[i - 1], points[i]];
      const pose = { pos: [bx, land.height(bx, bz) + 1.1, bz], yaw: Math.atan2(ax - bx, az - bz) };
      const got = firsts.look(pose);
      if (got) return { got, far: Math.hypot(x - bx, z - bz), at: [bx, bz] };
    }
    return { got: null };
  };
  const st = SITES.find((s) => s.id === 'stacks');
  const a = walked('stacks', 'stacks', st);
  ok(a.got === 'stacks' && Math.hypot(a.at[0] - 105, a.at[1] + 441) < 14, `at the last army lorry before the turning: ${JSON.stringify(a)}`);
  const b = walked('tarn', 'lake', land.lake);
  ok(b.got === 'lake' && Math.hypot(b.at[0] + 25, b.at[1] - 76) < 14, `the lake: ${JSON.stringify(b)}`);
  // wherever you look there, but not in a room, nor far down the road
  const firsts = createFirsts(land);
  const pos = [105, land.height(105, -441) + 1.1, -441];
  const yaw = Math.atan2(pos[0] - st.x, pos[2] - st.z);
  eq(firsts.look({ pos, yaw, shut: true }), null);
  eq(firsts.look({ pos, yaw: yaw + Math.PI }), 'stacks');
  eq(firsts.look({ pos: [pos[0] + 60, pos[1], pos[2]], yaw }), null);
});

test('firsts: the cathedral is met on the step out of a tunnel, not by waking in its cave', () => {
  const firsts = createFirsts(null);
  const at = (tunnel) => firsts.look({ pos: [0, 0, 0], yaw: 0, below: true, tunnel });
  eq(at(null), null, 'you woke in the cave');
  eq(at('lab'), null, 'still in the tunnel');
  eq(at(null), 'cathedral');
  eq(at(null), null, 'only on the step out');
});

test('firsts: what you have heard is kept for you alone', () => {
  const kept = new Map();
  const store = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
  const p = createLastPlace(store);
  eq(p.heard('uzi').length, 0);
  p.keepHeard('uzi', 'stacks');
  p.keepHeard('uzi', 'lake');
  p.keepHeard('uzi', 'lake');
  p.day('uzi', 4);
  eq(createLastPlace(store).heard('uzi').join(), 'stacks,lake');
  eq(p.heard('cyn').length, 0);
});

test('hud: a small note stands at the top right while an event song plays and Tab is open; O tells what it is', () => {
  const h = createHud(document);
  document.body.append(h.el);
  const song = { name: 'Being X', by: 'Shūji Katayama' };
  const see = (more) => h.update({ heat: 1, word: 'warm', feels: -5, wood: 0, stamina: 1, winded: false, weather: { ...WEATHERS[0], temp: -4, wind: 1, snow: 0, dir: 0 }, ...more });
  const note = h.el.querySelector('.term-song');
  see({ song });
  ok(note.hidden, 'not while you walk');
  ok(!h.tellSong(), 'O does nothing then');
  see({ song, tabbed: true });
  ok(!note.hidden && note.querySelector('svg') && !note.classList.contains('is-open'));
  eq(h.tellSong(), 'Being X by Shūji Katayama');
  ok(note.classList.contains('is-open') && /Being X/.test(note.textContent) && /Shūji Katayama/.test(note.textContent) && !/\d:\d/.test(note.textContent), note.textContent);
  h.tellSong();
  ok(!note.classList.contains('is-open'), 'O again folds it');
  h.tellSong();
  see({ song });
  see({ song, tabbed: true });
  ok(!note.classList.contains('is-open'), 'folded again after Tab');
  see({ tabbed: true });
  ok(note.hidden, 'gone with the song');
  h.el.remove();
});
