// Makes pieces of the valley off the page, one a number, and hands their arrays over

import * as tiny from './tiny.js';
import { openLand } from './land.js';
import { jobs } from './make.js';

let all = null;
self.onmessage = ({ data }) => {
  // the ground comes first
  if (!all) return void (all = jobs(tiny, openLand(data)));
  const { to, make } = all[data];
  const made = make();
  const give = new Set();
  const find = (v) => {
    if (ArrayBuffer.isView(v)) give.add(v.buffer);
    else if (v && typeof v === 'object') Object.values(v).forEach(find);
  };
  // what the plans of the ground keep for later pieces is copied instead
  if (to.length > 1) find(made);
  self.postMessage([data, made], [...give]);
};
