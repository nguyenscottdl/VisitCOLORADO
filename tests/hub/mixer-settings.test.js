import { test, ok, eq } from './run.js';
import { CHANNELS, settingsStorage, declareSetting, setting, setSetting, openMixer, closeMixer } from '../../src/modules/mixer.js';

// In-memory storage that records the keys it was asked for
function fakeStore(init = {}) {
  const data = { ...init };
  const asked = [];
  return {
    data,
    asked,
    getItem: (k) => (asked.push(k), k in data ? data[k] : null),
    setItem: (k, v) => {
      asked.push(k);
      data[k] = String(v);
    },
  };
}

test('mixer settings: no Picture group until a setting is declared', () => {
  settingsStorage(fakeStore());
  openMixer();
  try {
    const sets = document.querySelector('#soundMixer .mixer__sets');
    ok(sets, 'the group exists');
    ok(sets.hidden, 'and is hidden');
  } finally {
    closeMixer();
  }
});

test('mixer settings: default, saved, event', () => {
  const s = fakeStore();
  settingsStorage(s);
  declareSetting('t1', { label: 'T one', value: true });
  eq(setting('t1'), true);
  const seen = [];
  const on = (e) => seen.push(e.detail);
  window.addEventListener('rm:setting', on);
  try {
    setSetting('t1', false);
  } finally {
    window.removeEventListener('rm:setting', on);
  }
  eq(s.data['rm-picture'], '{"t1":false}');
  eq(JSON.stringify(seen), '[{"id":"t1","value":false}]');
  settingsStorage(s);
  eq(setting('t1'), false, 'read back');
});

test('mixer settings: rm-mix untouched', () => {
  const s = fakeStore();
  settingsStorage(s);
  declareSetting('t3', { label: 'T three' });
  setSetting('t3', false);
  setting('t3');
  ok(!s.asked.includes('rm-mix'), s.asked.join());
});

test('mixer settings: Picture group with an on/off switch', () => {
  const s = fakeStore();
  settingsStorage(s);
  declareSetting('t2', { label: 'T two', value: true });
  openMixer();
  try {
    const sets = document.querySelector('#soundMixer .mixer__sets');
    ok(!sets.hidden, 'shown');
    eq(sets.querySelector('.mixer__group').textContent, 'Picture');
    const sw = sets.querySelector('input[data-set="t2"]');
    eq(sw.getAttribute('role'), 'switch');
    ok(sw.checked, 'on by default');
    ok(sw.closest('label').textContent.includes('T two'));
    sw.click();
    eq(JSON.parse(s.data['rm-picture']).t2, false);
    ok(!sw.isConnected || !sw.checked, 'shows off');
  } finally {
    closeMixer();
  }
});

test('mixer: Space channel sits before the soundscape', () => {
  const keys = Object.keys(CHANNELS);
  eq(CHANNELS.space, 'Space');
  eq(keys.indexOf('space'), keys.indexOf('scene') - 1);
});

test('mixer: opens inside the full-screen element that holds its opener', () => {
  settingsStorage(fakeStore());
  const full = document.createElement('div');
  const inside = document.createElement('button');
  const outside = document.createElement('button');
  full.append(inside);
  document.body.append(full, outside);
  // the browser keeps everything outside the full-screen element inert
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => full });
  try {
    openMixer(inside);
    eq(document.querySelector('#soundMixer').parentElement, full, 'inside the full-screen element');
    closeMixer();
    openMixer(outside);
    eq(document.querySelector('#soundMixer').parentElement, document.body, 'an opener outside it keeps the page');
  } finally {
    closeMixer();
    delete document.fullscreenElement;
    full.remove();
    outside.remove();
  }
});
