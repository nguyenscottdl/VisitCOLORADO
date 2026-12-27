// Makes one of the manor's pieces for each name it is sent, and hands its arrays over

import * as tiny from './tiny.js';
import { manorThing } from './manormake.js';

self.onmessage = ({ data }) => {
  const made = manorThing(tiny, data);
  self.postMessage(made, [...new Set(made.pieces.flat().flatMap((p) => [p.position, p.normal, p.uv, p.color, p.deep, p.low, p.index, p.mid, p.far]).filter(Boolean).map((a) => a.buffer))]);
};
