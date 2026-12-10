/* Walk mode: input. Keyboard (WASD / arrows), mouse drag to look, and on
   touch screens a floating joystick (left part of the screen) plus drag
   anywhere else to look. No pointer lock: Escape always reaches the dialog,
   so it always exits. */

const MOVE = {
  KeyW: ['fwd', 1], ArrowUp: ['fwd', 1],
  KeyS: ['fwd', -1], ArrowDown: ['fwd', -1],
  KeyA: ['side', -1], KeyD: ['side', 1],
  ArrowLeft: ['turn', -1], ArrowRight: ['turn', 1],
  ShiftLeft: ['run', 1], ShiftRight: ['run', 1],
};
const ACTIONS = {
  KeyF: 'follow', KeyN: 'next', KeyB: 'prev', KeyM: 'map', KeyH: 'help', Slash: 'help',
  KeyE: 'interact', Enter: 'interact', Home: 'level', KeyL: 'theme',
  KeyR: 'weather', KeyT: 'lantern',
  KeyP: 'pace', // the car only: race pace
};

/**
 * @param {HTMLElement} root the walk dialog
 * @param {HTMLCanvasElement} canvas
 * @param {HTMLElement} stick the joystick element (shown while a thumb holds it)
 * @param {{onAction: (name: string) => void, onInput?: () => void}} cb
 */
export function createControls(root, canvas, stick, cb) {
  const down = new Map(); // code -> [axis, value]
  const look = { x: 0, y: 0 };
  const pad = { x: 0, y: 0, id: null, ox: 0, oy: 0 };
  const lookers = new Map(); // pointerId -> [x, y]
  let lastLook = 0;

  const typing = (t) => t.closest?.('input, textarea, select, [contenteditable]');

  function onKeyDown(e) {
    if (typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    // buttons keep Enter and Space
    if (e.target.closest?.('button, a') && (e.key === 'Enter' || e.key === ' ')) return;
    const m = MOVE[e.code];
    if (m) {
      down.set(e.code, m);
      if (e.code.startsWith('Arrow')) e.preventDefault();
      cb.onInput?.();
      return;
    }
    const a = ACTIONS[e.code] || (e.key === '?' ? 'help' : null);
    if (a && !e.repeat) {
      e.preventDefault();
      cb.onAction(a);
    }
  }
  function onKeyUp(e) {
    down.delete(e.code);
  }
  const clear = () => down.clear();

  const coarse = matchMedia('(pointer: coarse)').matches;
  function onPointerDown(e) {
    if (e.button > 0) return;
    const r = canvas.getBoundingClientRect();
    const inStickZone = e.pointerType !== 'mouse' && e.clientX - r.left < r.width * 0.45 && e.clientY - r.top > r.height * 0.4;
    try {
      canvas.setPointerCapture(e.pointerId); // keep the drag when the thumb leaves the canvas
    } catch {
      // the pointer is already gone (or synthetic): carry on without capture
    }
    if (inStickZone && pad.id == null) {
      pad.id = e.pointerId;
      pad.ox = e.clientX;
      pad.oy = e.clientY;
      pad.x = 0;
      pad.y = 0;
      stick.style.transform = `translate(${e.clientX - 60}px, ${e.clientY - 60}px)`;
      stick.classList.add('is-on');
      stick.firstElementChild.style.transform = '';
    } else lookers.set(e.pointerId, [e.clientX, e.clientY]);
    cb.onInput?.();
  }
  function onPointerMove(e) {
    if (e.pointerId === pad.id) {
      let dx = e.clientX - pad.ox;
      let dy = e.clientY - pad.oy;
      const d = Math.hypot(dx, dy);
      const R = 46;
      if (d > R) {
        dx = (dx / d) * R;
        dy = (dy / d) * R;
      }
      pad.x = dx / R;
      pad.y = -dy / R;
      stick.firstElementChild.style.transform = `translate(${dx}px, ${dy}px)`;
      return;
    }
    const p = lookers.get(e.pointerId);
    if (!p) return;
    const k = e.pointerType === 'mouse' ? 1 : 1.5;
    look.x += (e.clientX - p[0]) * k;
    look.y += (e.clientY - p[1]) * k;
    p[0] = e.clientX;
    p[1] = e.clientY;
    lastLook = performance.now();
  }
  function onPointerUp(e) {
    if (e.pointerId === pad.id) {
      pad.id = null;
      pad.x = 0;
      pad.y = 0;
      stick.classList.remove('is-on');
    }
    lookers.delete(e.pointerId);
  }

  root.addEventListener('keydown', onKeyDown);
  root.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', clear);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    coarse,
    /** Current axes: fwd/side in -1..1, turn in -1..1, run. */
    axes() {
      let fwd = 0;
      let side = 0;
      let turn = 0;
      let run = false;
      for (const [axis, v] of down.values()) {
        if (axis === 'fwd') fwd += v;
        else if (axis === 'side') side += v;
        else if (axis === 'turn') turn += v;
        else run = true;
      }
      fwd += pad.y;
      side += pad.x;
      const mag = Math.hypot(pad.x, pad.y);
      if (mag > 0.92) run = true; // a thumb pushed to the rim strides
      return { fwd: Math.max(-1, Math.min(1, fwd)), side: Math.max(-1, Math.min(1, side)), turn: Math.max(-1, Math.min(1, turn)), run };
    },
    /** Look deltas (CSS px) since the last call. */
    takeLook() {
      const out = [look.x, look.y];
      look.x = 0;
      look.y = 0;
      return out;
    },
    get lookedAt() {
      return lastLook;
    },
    dispose() {
      root.removeEventListener('keydown', onKeyDown);
      root.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clear);
    },
  };
}
