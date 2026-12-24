import { test, ok, near } from './run.js';
import * as THREE from 'three';
import { loadHand, createHand, GRIPS, SOLID } from '../../src/world/hand.js';

const mats = () => Object.fromEntries(['white', 'black', 'steel', 'glow'].map((k) => [k, new THREE.MeshBasicMaterial()]));
const data = loadHand('../../Assets/World/models/hand/hand.json');

test('hand: the model comes with a palm, three fingers, a thumb and its forearm', async () => {
  const hand = createHand(THREE, await data, mats());
  for (const b of ['arm', 'palm', 'a1', 'a2', 'a3', 'b3', 'c3', 't1', 't2', 't3']) ok(hand.bones[b]?.children.some((o) => o.isMesh), b);
  hand.group.updateMatrixWorld(true);
  near(hand.tip('b3').y, 0.197, 0.004, 'wrist to fingertip');
  near(hand.bones.b1.getWorldPosition(new THREE.Vector3()).y, 0.0957, 0.002);
});

test('hand: every finger closes on what it holds and none goes into it', async () => {
  const hand = createHand(THREE, await data, mats());
  for (const [id, { r, thumb }] of Object.entries(GRIPS)) {
    hand.grip(id);
    hand.group.updateMatrixWorld(true);
    const c = hand.axis(id);
    const off = (b, t = 1) => {
      const p = hand.tip(b, t);
      return Math.hypot(p.y - c.y, p.z - c.z);
    };
    for (const f of ['a', 'b', 'c']) {
      ok(off(`${f}3`) < Math.max(r, 0.012) + SOLID + 0.014, `${id} ${f}: tip ${off(`${f}3`).toFixed(4)} from the middle of r ${r}`);
      for (const k of [1, 2, 3]) for (const t of [0.5, 1]) ok(off(`${f}${k}`, t) > r + 0.4 * SOLID, `${id} ${f}${k} is ${off(`${f}${k}`, t).toFixed(4)} from the middle`);
    }
    ok(off('t3') < thumb + 0.02, `${id} thumb ${off('t3').toFixed(4)}`);
  }
});
