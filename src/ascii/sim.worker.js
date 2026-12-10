/* Runs the ASCII scene simulations off the main thread. One worker hosts every
   field on the page; field.js sends settings and pointer input, asks for a
   frame, and gets back the classified grid (transferred, not copied). */

import { FieldSim } from './sim.js';

const sims = new Map();

self.onmessage = (e) => {
  const m = e.data;
  let sim = sims.get(m.id);
  switch (m.t) {
    case 'create':
      sims.set(m.id, new FieldSim(m.opts));
      break;
    case 'resize':
      sim?.resize(m.cols, m.rows, m.k, m.aspect);
      if (sim) sim.gen = m.gen;
      break;
    case 'set':
      sim?.set(m.s);
      break;
    case 'stamp':
      sim?.stamp(m.x, m.y, m.s, m.dir);
      break;
    case 'burst':
      sim?.burst(m.x, m.y, m.n);
      break;
    case 'flock':
      sim?.flock(m.dir, m.kind);
      break;
    case 'step': {
      if (!sim || !sim.cols) return;
      if (m.dt > 0) sim.update(m.dt);
      sim.classify();
      const n = sim.cols * sim.rows;
      // reuse the buffers the painter handed back, if they still fit
      const r = m.recycle;
      const chars = r && r.chars.length === n ? r.chars : new Uint16Array(n);
      const fg = r && r.fg.length === n ? r.fg : new Uint8Array(n);
      const bg = r && r.bg.length === n ? r.bg : new Uint8Array(n);
      chars.set(sim.chars);
      fg.set(sim.fg);
      bg.set(sim.bg);
      self.postMessage({ t: 'frame', id: m.id, gen: sim.gen, chars, fg, bg, labels: sim.labels }, [chars.buffer, fg.buffer, bg.buffer]);
      break;
    }
    case 'destroy':
      sims.delete(m.id);
      break;
    default:
      if (!sim) sims.delete(m.id);
  }
};
