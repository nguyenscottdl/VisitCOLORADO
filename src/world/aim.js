// What you look at: whether your gaze meets a thing you could use, and how nearly

// how far you reach, and how wide and tall a thing is to your gaze to each side of its middle, in metres
export const AIM = { reach: 2.1, wide: 0.34, tall: 0.48 };

// how far off its middle you look at o { x, z, y, half, yaw, reach, wide, tall }, 0 dead on, 1 at its edge, more past it: y is left out for what reaches from floor to head, half is how far it lies each way along its yaw
export function aimAt([ex, ey, ez], yaw, pitch, o) {
  const [reach, wide, tall] = [o.reach ?? AIM.reach, o.wide ?? AIM.wide, o.tall ?? AIM.tall];
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  let best = Infinity;
  for (const q of o.half ? [-1, -0.6, -0.2, 0.2, 0.6, 1] : [0]) {
    const along = q * (o.half ?? 0);
    const [dx, dz] = [o.x + along * Math.cos(o.yaw ?? 0) - ex, o.z - along * Math.sin(o.yaw ?? 0) - ez];
    const [ahead, over] = [-s * dx - c * dz, c * dx - s * dz];
    if (Math.hypot(dx, dz) > reach || ahead < 0.05) continue;
    // your gaze as it passes the thing
    const up = o.y === undefined ? 0 : Math.abs(ey + ahead * Math.tan(pitch) - o.y) / tall;
    best = Math.min(best, Math.max(Math.abs(over) / wide, up));
  }
  return best;
}
