import { test, ok, eq } from './run.js';
import { parseListing, resolvePath, kindOf, human, suggest, createFs } from '../../src/terminal/fs.js';

test('fs: listing parse', () => {
  const m = parseListing([{ path: 'readme.txt', size: 512 }, { path: 'pics/', size: 0 }, { path: 'pics/a.jpg', size: 20480 }, { path: 'deep/x/y.txt', size: 1 }]);
  eq(m.get('pics').dir, true);
  eq(m.get('pics/a.jpg').size, 20480);
  eq(m.get('deep').dir, true, 'implied parent');
  eq(m.get('deep/x').dir, true);
  let threw = false;
  try {
    parseListing({});
  } catch (e) {
    threw = e instanceof TypeError;
  }
  ok(threw);
});

test('fs: paths', () => {
  eq(resolvePath('', 'pics'), 'pics');
  eq(resolvePath('pics', '..'), '');
  eq(resolvePath('', '../..'), '');
  eq(resolvePath('pics', '~/readme.txt'), 'readme.txt');
  eq(resolvePath('pics', './a.jpg'), 'pics/a.jpg');
  eq(resolvePath('a/b', '~'), '');
});

test('fs: kinds, sizes, hints', () => {
  eq(kindOf('x/A.JPG'), 'image');
  eq(kindOf('cyn.bat'), 'bat');
  eq(kindOf('notes'), 'text');
  eq(kindOf('pics', { dir: true }), 'dir');
  eq(human(512), '512 B');
  eq(human(20480), '20 K');
  eq(human(1468006), '1.4 M');
  const m = parseListing([{ path: 'readme.txt', size: 1 }]);
  eq(suggest(m, 'Readme.txt'), 'readme.txt');
  eq(suggest(m, 'nope'), null);
});

test('fs: reads text, spots binary, fetches fresh', async () => {
  const calls = [];
  const fake = async (u, o) => {
    calls.push([u, o?.cache]);
    return new Response(u.endsWith('.json') ? '[]' : u.endsWith('bin') ? new Uint8Array([65, 0, 66]) : '﻿hi');
  };
  const fs = createFs({ fetch: fake, base: '/' });
  await fs.list();
  const one = calls.length;
  await fs.list();
  eq(calls.length, one * 2, 'asks again each time');
  ok(calls.every((c) => c[1] === 'no-store'), 'never from the cache');
  eq((await fs.readText('a.txt')).text, 'hi');
  eq((await fs.readText('x.bin')).binary, true);
  eq(fs.url('my notes/a b.txt'), '/Assets/Terminal/my%20notes/a%20b.txt');
});

const html = (s) => new Response(s, { headers: { 'content-type': 'text/html' } });
const none = () => new Response('', { status: 404 });

test('fs: ls merges the shipped files, the build list, the folder page and files.txt', async () => {
  const pages = {
    '/Assets/Terminal.json': () => new Response('[{"path":"a.txt","size":5}]'),
    '/Assets/Terminal/': () =>
      html('<a href="../">..</a><a href="?C=N;O=D">Name</a><a href="b%20c.png">b c.png</a><a href="sub/">sub/</a><a href="/Assets/Terminal/c.txt">c.txt</a><a href="/Denver.html">x</a><a href="https://example.com/z">z</a>'),
    '/Assets/Terminal/sub/': () => html('<a href="../">..</a><a href="d.txt">d.txt</a>'),
    '/Assets/Terminal/files.txt': () => new Response('e.txt\n# a note\n\nnotes/\n'),
  };
  const fs = createFs({ fetch: async (u) => (pages[u] ?? none)(), base: '/' });
  const m = await fs.list();
  for (const p of ['readme.txt', 'cyn.bat', 'a.txt', 'b c.png', 'sub', 'sub/d.txt', 'c.txt', 'e.txt', 'notes', 'files.txt']) ok(m.has(p), `has ${p}: ${[...m.keys()]}`);
  eq(m.get('a.txt').size, 5);
  eq(m.get('sub').dir, true);
  eq(m.get('notes').dir, true);
  eq(m.get('readme.txt').size, null, 'size not known yet');
  ok(![...m.keys()].some((k) => /Denver|example|\.\.|\?/.test(k)), `${[...m.keys()]}`);
});

test('fs: with no list anywhere, the shipped files are still there', async () => {
  const fs = createFs({ fetch: async () => none(), base: '/' });
  eq([...(await fs.list()).keys()].sort().join(), 'cyn.bat,readme.txt,uzi.bat');
  const broken = createFs({ fetch: async () => { throw new Error('offline'); }, base: '/' });
  eq([...(await broken.list()).keys()].sort().join(), 'cyn.bat,readme.txt,uzi.bat');
});

test('fs: stat learns a size, or null when the file is gone', async () => {
  const fs = createFs({
    fetch: async (u) =>
      u.endsWith('x.txt') ? new Response('hello', { headers: { 'content-length': '5' } }) : u.endsWith('y.txt') ? new Response('abc') : none(),
    base: '/',
  });
  eq((await fs.stat('x.txt')).size, 5);
  eq((await fs.stat('y.txt')).size, 3);
  eq(await fs.stat('gone.txt'), null);
});

test('fs: a source the server lacks is asked once per visit; files.txt every time', async () => {
  const asked = [];
  const fs = createFs({
    fetch: async (u) => {
      asked.push(u);
      return u.endsWith('files.txt') ? new Response('# none yet\n') : none();
    },
    base: '/',
  });
  await fs.list();
  await fs.list();
  const count = (end) => asked.filter((u) => u.endsWith(end)).length;
  eq(count('Terminal.json'), 1);
  eq(count('Terminal/'), 1);
  eq(count('files.txt'), 2);
});
