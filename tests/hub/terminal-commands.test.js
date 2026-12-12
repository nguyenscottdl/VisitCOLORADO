import { test, ok, eq } from './run.js';
import { runBat } from '../../src/terminal/bat.js';
import { asciiRows, fitSize, loadPicture } from '../../src/terminal/picture.js';
import { parseListing } from '../../src/terminal/fs.js';
import { run as shellRun, promptFor, words } from '../../src/terminal/shell.js';

test('bat: cyn.bat and errors', () => {
  const r = runBat('@echo off\r\nrem x\r\necho CYN // singularity drive online\r\nstart singularity\r\n');
  eq(r.out.join('|'), 'CYN // singularity drive online');
  eq(r.start.join(), 'singularity');
  eq(runBat('echo.\nfoo bar').out.join('|'), "|'foo' is not recognized as an internal or external command");
  eq(runBat('start "" doom').out[0], "'doom' is not recognized as an internal or external command");
  eq(runBat('start "" doom').start.length, 0);
  ok(runBat(':: note\n@ECHO ON\necho off').out.length === 0, 'comments and echo switches print nothing');
});

test('picture: glyphs, tones, size', () => {
  const px = (v) => [v, v, v, 255];
  const rows = asciiRows({ width: 3, height: 1, data: new Uint8ClampedArray([...px(0), ...px(128), ...px(255)]) });
  eq(rows.length, 1);
  eq(rows[0].map((s) => s[0]).join(''), ' +@');
  eq(rows[0].map((s) => s[1]).join(), 'dim,green,bright');
  eq(rows[0].nowrap, true);
  const s = fitSize(400, 200, 200, 0.5);
  eq(s.cols, 120);
  eq(s.rows, 30);
});

test('picture: a broken image rejects fast', async () => {
  const t0 = performance.now();
  let err = null;
  try {
    await loadPicture('data:image/png;base64,AAAA', 40, 0.5, { timeout: 2000 });
  } catch (e) {
    err = e;
  }
  ok(err, 'rejects');
  ok(performance.now() - t0 < 2500, 'within the timeout');
});

const TEXTS = { 'readme.txt': 'hello\tworld\n', 'my notes.txt': 'spaced\n', 'cyn.bat': '@echo off\r\necho CYN // singularity drive online\r\nstart singularity\r\n' };
function fakeFs({ broken = false } = {}) {
  const listing = [
    { path: 'readme.txt', size: 12 },
    { path: 'cyn.bat', size: 90 },
    { path: 'pics/', size: 0 },
    { path: 'pics/a.jpg', size: 5000 },
    { path: 'my notes.txt', size: 3 },
    { path: 'big.txt', size: 300000 },
    { path: 'bin.dat', size: 10 },
  ];
  return {
    list: async () => {
      if (broken) throw new Error('no listing');
      return parseListing(listing);
    },
    readText: async (p) => (p === 'bin.dat' ? { text: '', binary: true } : { text: TEXTS[p] ?? '', binary: false }),
    url: (p) => `fake:${p}`,
  };
}
const shellCtx = (o = {}) => ({ now: () => new Date(Date.UTC(2026, 11, 11)), user: 'darkxwolf17', fs: fakeFs(), cwd: '', cols: 76, cellAspect: 0.5, ...o });
const lines = (r) => r.out.map((l) => (typeof l === 'string' ? l : l.map((s) => s[0]).join('')));

test('commands: ls and cd', async () => {
  const ls = lines(await shellRun('ls', shellCtx()));
  eq(ls[0], 'pics/');
  ok(ls.some((l) => /^big\.txt\s+293 K$/.test(l)), ls.join('|'));
  ok(lines(await shellRun('ls readme.txt', shellCtx())).some((l) => /^readme\.txt\s+12 B$/.test(l)));
  eq(lines(await shellRun('ls nope', shellCtx()))[0], 'ls: nope: No such file or directory');
  const cd = await shellRun('cd pics', shellCtx());
  eq(cd.cwd, 'pics');
  eq(promptFor('darkxwolf17', cd.cwd), 'darkxwolf17@copper9:~/pics$');
  eq(promptFor('darkxwolf17', ''), 'darkxwolf17@copper9:~$');
  eq((await shellRun('cd ..', shellCtx({ cwd: 'pics' }))).cwd, '');
  eq((await shellRun('cd', shellCtx({ cwd: 'pics' }))).cwd, '');
  eq(lines(await shellRun('cd readme.txt', shellCtx()))[0], 'cd: readme.txt: Not a directory');
});

test('commands: cat', async () => {
  eq(lines(await shellRun('cat readme.txt', shellCtx())).join('|'), 'hello    world');
  eq(lines(await shellRun('cat "my notes.txt"', shellCtx())).join('|'), 'spaced');
  eq(lines(await shellRun('cat my\\ notes.txt', shellCtx())).join('|'), 'spaced');
  eq(lines(await shellRun('cat Readme.txt', shellCtx()))[0], 'cat: Readme.txt: No such file (did you mean readme.txt?)');
  eq(lines(await shellRun('cat big.txt', shellCtx()))[0], 'cat: big.txt: too large (over 256 K)');
  eq(lines(await shellRun('cat bin.dat', shellCtx()))[0], 'cat: bin.dat: binary file');
  eq(lines(await shellRun('cat pics/a.jpg', shellCtx()))[0], 'cat: pics/a.jpg: is an image — try: open pics/a.jpg');
  eq(lines(await shellRun('cat pics', shellCtx()))[0], 'cat: pics: Is a directory');
  eq(lines(await shellRun('cat', shellCtx()))[0], 'cat: missing file name');
});

test('commands: open and run', async () => {
  eq(lines(await shellRun('open readme.txt', shellCtx()))[0], 'open: readme.txt: not an image — try: cat readme.txt');
  const art = Array.from({ length: 28 }, () => Object.assign([['#'.repeat(64), 'green']], { nowrap: true }));
  const got = await shellRun('open pics/a.jpg', shellCtx({ picture: async (u) => (u === 'fake:pics/a.jpg' ? art : []) }));
  eq(got.note, 'opened pics/a.jpg (64×28 characters)');
  eq(got.out.length, 28);
  const bad = await shellRun('open pics/a.jpg', shellCtx({ picture: async () => { throw new Error('x'); } }));
  eq(lines(bad)[0], 'open: pics/a.jpg: cannot read image');
  eq(lines(await shellRun('run readme.txt', shellCtx()))[0], 'run: readme.txt: not a program');
  const go = await shellRun('run cyn.bat', shellCtx());
  eq(go.action, 'start');
  eq(go.start.join(), 'singularity');
  eq(go.file, 'cyn.bat');
  eq(lines(go).join('|'), 'CYN // singularity drive online');
});

test('commands: no listing, help', async () => {
  eq(lines(await shellRun('ls', shellCtx({ fs: fakeFs({ broken: true }) })))[0], 'ls: cannot read ~ (no listing)');
  const help = shellRun('help', shellCtx()).out.join(' ');
  for (const c of ['ls', 'cd', 'cat', 'open', 'run']) ok(help.includes(`  ${c} `), `help lists ${c}`);
  eq(words('cat pics\\a.jpg').join('|'), 'cat|pics/a.jpg');
});

test('commands: files no list names still open by name; ls learns sizes and hides gone files', async () => {
  const sizes = { 'readme.txt': 12, 'extra.txt': 3, 'pics/new.png': 900 };
  const fs = {
    list: async () => parseListing([{ path: 'readme.txt' }, { path: 'gone.txt' }, { path: 'cyn.bat', size: 90 }]),
    stat: async (p) => (p in sizes ? { size: sizes[p] } : null),
    readText: async (p) => ({ text: p === 'extra.txt' ? 'yo\n' : '', binary: false }),
    url: (p) => `fake:${p}`,
  };
  const ls = lines(await shellRun('ls', shellCtx({ fs })));
  ok(ls.some((l) => /^readme\.txt\s+12 B$/.test(l)), ls.join('|'));
  ok(!ls.some((l) => l.startsWith('gone.txt')), 'a listed file that is gone is left out');
  eq(lines(await shellRun('cat extra.txt', shellCtx({ fs }))).join('|'), 'yo');
  eq(lines(await shellRun('cat ghost.txt', shellCtx({ fs })))[0], 'cat: ghost.txt: No such file');
  const art = [Object.assign([['#', 'green']], { nowrap: true })];
  const got = await shellRun('open pics/new.png', shellCtx({ fs, picture: async (u) => (u === 'fake:pics/new.png' ? art : []) }));
  eq(got.note, 'opened pics/new.png (1×1 characters)');
});
