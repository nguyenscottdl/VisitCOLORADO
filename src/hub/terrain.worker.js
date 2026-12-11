// VisitCOLORADO hub: builds the elevation and river-flow grids off the main thread

import { REGION } from './geo.js';
import { loadElevation, fallbackElevation } from './relief.js';
import { fillPits, flowAccumulation } from './terrain.js';

function send(elev, cols, rows, real, done) {
  const acc = flowAccumulation(fillPits(elev, cols, rows), cols, rows);
  self.postMessage({ elev, acc, cols, rows, real, done }, [elev.buffer, acc.buffer]);
}

self.onmessage = async (e) => {
  const { cols, rows, offline = false, progressive = false } = e.data || {};
  const real = offline ? Promise.resolve(null) : loadElevation(REGION, cols, rows).catch(() => null);
  if (progressive) send(fallbackElevation(REGION, cols, rows), cols, rows, false, false);
  const elev = await real;
  if (elev) send(elev, cols, rows, true, true);
  else if (progressive) self.postMessage({ cols, rows, real: false, done: true });
  else send(fallbackElevation(REGION, cols, rows), cols, rows, false, true);
};
