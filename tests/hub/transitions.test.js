import { test, eq } from './run.js';

// Page-to-page crossfades

const TAKING_PART = ['/', '/Denver.html', '/RockyMountains.html'];

async function page(path) {
  const frame = Object.assign(document.createElement('iframe'), { width: 800, height: 600, src: `${path}?t=${Math.random()}` });
  frame.style.border = '0';
  document.body.append(frame);
  await new Promise((r) => (frame.onload = r));
  return { frame, win: frame.contentWindow };
}

// Rejects a promise in the page's window and reports whether the page handled the rejection
function handled(win, reason) {
  return new Promise((resolve) => {
    const on = (e) => {
      if (e.reason !== reason) return;
      win.removeEventListener('unhandledrejection', on);
      resolve(e.defaultPrevented);
    };
    win.addEventListener('unhandledrejection', on);
    win.Promise.reject(reason);
  });
}

// Leaves the page for `to`
function skipsTowards(win, to) {
  const vt = { skipped: false, skipTransition() { this.skipped = true; } };
  for (const k of ['ready', 'updateCallbackDone', 'finished']) vt[k] = new win.Promise(() => {});
  const e = new win.Event('pageswap');
  Object.defineProperty(e, 'viewTransition', { value: vt });
  Object.defineProperty(e, 'activation', { value: to == null ? null : { entry: { url: new URL(to, win.location.href).href } } });
  win.dispatchEvent(e);
  return vt.skipped;
}

test('an aborted crossfade does not reach the console on the hub, Denver or Rocky Mountains', async () => {
  for (const path of TAKING_PART) {
    const { frame, win } = await page(path);
    try {
      const abort = new win.DOMException('Transition was aborted because of invalid state. ViewTransition opt-in disabled', 'InvalidStateError');
      eq(await handled(win, abort), true, `aborted crossfade on ${path}`);
    } finally {
      frame.remove();
    }
  }
});

test('other rejections still reach the console on those pages', async () => {
  for (const path of TAKING_PART) {
    const { frame, win } = await page(path);
    try {
      eq(await handled(win, new win.Error('Transition was aborted')), false, `plain Error on ${path}`);
      eq(await handled(win, new win.DOMException('The object is in an invalid state.', 'InvalidStateError')), false, `other InvalidStateError on ${path}`);
      eq(await handled(win, new win.DOMException('Transition was aborted', 'AbortError')), false, `other DOMException on ${path}`);
    } finally {
      frame.remove();
    }
  }
});

test('leaving, the hub skips its crossfade to every site', async () => {
  const { frame, win } = await page('/');
  try {
    for (const to of ['Denver.html', 'RockyMountains.html', 'Aspen.html', 'ColoradoSprings.html', 'PikesPeak.html', 'RedRocks.html']) {
      eq(skipsTowards(win, to), true, `hub → ${to}`);
    }
  } finally {
    frame.remove();
  }
});

test('leaving, Denver and Rocky Mountains keep the crossfade only towards a page that takes part', async () => {
  for (const path of ['/Denver.html', '/RockyMountains.html']) {
    const { frame, win } = await page(path);
    try {
      for (const to of ['./', 'index.html', 'Denver.html', 'RockyMountains.html#route=maroon-bells']) {
        eq(skipsTowards(win, to), false, `${path} → ${to}`);
      }
      for (const to of ['Aspen.html', 'ColoradoSprings.html', 'PikesPeak.html', 'RedRocks.html', null]) {
        eq(skipsTowards(win, to), true, `${path} → ${to}`);
      }
    } finally {
      frame.remove();
    }
  }
});
