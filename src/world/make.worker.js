// Makes the valley off the page and hands its arrays over

import * as tiny from './tiny.js';
import { openLand } from './land.js';
import { makeValley, finish } from './make.js';

self.onmessage = (e) => {
  const m = finish(makeValley(tiny, openLand(e.data)));
  const give = new Set();
  const all = (v) => {
    if (ArrayBuffer.isView(v)) give.add(v.buffer);
    else if (v && typeof v === 'object') Object.values(v).forEach(all);
  };
  all(m);
  self.postMessage(m, [...give]);
};
