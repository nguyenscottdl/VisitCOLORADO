// The boot-up you come to behind: a machine's log pouring down until there is ground to stand on, painted off the page and bent like your view

import { createBootLog } from './bootlog.js';
import { createBootPainter } from './bootpaint.js';
import { loadDotFont } from './dotfont.js';

// the screen on the page: show(when, facts) with when { s seconds in, hold: how long it goes on by itself, end 0..1 through handing over to the picture, rate: how fast that goes }, or null to put it away
export function createWakeScreen(doc, { still = false } = {}) {
  const el = doc.createElement('div');
  el.className = 'term-wake';
  el.setAttribute('aria-hidden', 'true');
  el.hidden = true;
  let hand = null;
  let size = [960, 600, 1];
  let now = null;
  const surface = () => {
    el.replaceChildren(doc.createElement('canvas'));
    return el.firstChild;
  };
  // painted here, frame by frame
  function local() {
    loadDotFont(doc);
    const paint = createBootPainter(surface());
    return {
      tell(m) {
        if (m.size) paint.size(...m.size);
        if (m.hide) paint.rest();
        if (m.show) paint.draw(m.show);
      },
      dispose: () => paint.dispose(),
    };
  }
  // painted by another thread, which goes on while this one is busy
  function helper() {
    let w = null;
    try {
      const sheet = surface().transferControlToOffscreen();
      w = new Worker(new URL('./boot.worker.js', import.meta.url), { type: 'module' });
      w.onerror = () => {
        w.terminate();
        hand = local();
        hand.tell({ size });
      };
      w.postMessage({ sheet }, [sheet]);
      return { tell: (m) => w.postMessage(m), dispose: () => w.terminate() };
    } catch {
      w?.terminate();
      return local();
    }
  }
  return {
    el,
    // the words on it now
    get text() {
      if (!now) return '';
      const log = createBootLog(now);
      for (let s = 0; s < now.s; s += 0.1) log.step({ ...now, s, end: 0 }, now.facts);
      log.step(now, now.facts);
      return [...log.rows, ...(log.status ? [log.status] : [])].map((r) => r.text).join('\n');
    },
    setSize(w, h, dpr = 1) {
      size = [w, h, dpr];
      hand?.tell({ size });
    },
    show(when, facts = {}) {
      if (!when) {
        if (now) hand?.tell({ hide: true });
        now = null;
        el.hidden = true;
        return;
      }
      now = { ...when, s: still ? when.hold : when.s, short: (facts.load ?? null) === null, still, facts: { ...facts } };
      el.hidden = false;
      if (!hand) {
        hand = still ? local() : helper();
        hand.tell({ size });
      }
      hand.tell({ show: now });
    },
    dispose() {
      hand?.dispose();
      hand = null;
    },
  };
}
