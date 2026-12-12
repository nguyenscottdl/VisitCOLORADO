// Power prompt and boot log: timing and screen rows

export const BOOT_MS = 10000;
export const REDUCED_MS = 2000;
export const PROMPT = '[ PRESS ANY KEY OR CLICK TO POWER ON ]';

// one boot line, its status dot-padded to a column
const line = (at, text, tone = 'green') => ({ at, text, tone });
const check = (at, what, status = 'OK', tone = 'green') => line(at, `${what} ${'.'.repeat(Math.max(2, 42 - what.length))} ${status}`, tone);

export const BOOT_LINES = [
  line(0, 'COPPER-9 ADMIN NODE · JC JENSON SYSTEMS', 'bright'),
  line(250, 'BIOS v2.91 · build 3041.07', 'dim'),
  check(700, 'CPU   JCX-9 core @ 4.2 THz'),
  check(1050, 'FPU   lattice co-processor'),
  check(1400, 'MEMORY TEST  65536K'),
  check(1800, 'CACHE  L1 512K · L2 8192K'),
  line(2150, ''),
  line(2300, 'probing devices …', 'dim'),
  check(2600, 'tty0  CRT tube 80x25, P1 phosphor'),
  check(2900, 'hd0   core store 2.0 PB'),
  check(3200, 'net0  orbital relay'),
  check(3500, 'snd0  audio bus'),
  check(3800, 'grv0  singularity probe', 'STANDBY', 'dim'),
  line(4150, ''),
  line(4300, 'loading kernel jcx-os 9.4.1 …'),
  check(4800, 'mounting /'),
  check(5150, 'mounting /home/darkxwolf17'),
  line(5500, 'checking file system · 0 errors'),
  check(5900, 'starting clock · GST', 'ok'),
  check(6250, 'starting relay link', 'ok'),
  check(6600, 'link: copper9-admin', 'ok'),
  check(6950, 'sync: Galactic Standard Time', 'ok'),
  line(7300, 'WARNING: planetary core readings unstable', 'red'),
  line(7700, 'AUTHORISED ADMINISTRATORS ONLY', 'bright'),
  line(8100, ''),
  line(8400, 'all systems nominal'),
  line(8900, 'handing over to login …', 'dim'),
  line(9400, 'starting secure shell …', 'bright'),
];

const fit = (text, cols) => text.slice(0, cols).padEnd(cols);

// Screen rows for paint(): the power prompt (t null) or the boot log at t ms
export function bootRows(cols, rows, t, { reduced = false, blink = true } = {}) {
  const out = Array.from({ length: rows }, () => [[fit('', cols), 'green']]);
  let cursor = null;
  if (t === null) {
    if (blink && rows > 0) {
      const p = PROMPT.slice(0, cols);
      out[Math.floor(rows / 2)] = [[fit(' '.repeat(Math.floor((cols - p.length) / 2)) + p, cols), 'bright']];
    }
  } else {
    const due = reduced ? BOOT_LINES : BOOT_LINES.filter((l) => l.at <= t);
    const shown = due.slice(-Math.max(1, rows - 1));
    shown.forEach((l, i) => {
      if (i < rows) out[i] = [[fit(l.text, cols), l.tone]];
    });
    if (shown.length < rows) cursor = { row: shown.length, col: 0 };
  }
  out.cursor = cursor;
  out.scroll = 0;
  out.maxScroll = 0;
  return out;
}

// Power, boot and done; a press powers on, a second one skips
export function createBoot({ reduced = false, now = () => performance.now(), onPower = () => {}, onDone = () => {}, setTimer = setTimeout, clearTimer = clearTimeout } = {}) {
  let phase = 'power';
  let start = 0;
  let timer = null;

  function finish(skipped) {
    if (phase !== 'boot') return;
    phase = 'done';
    if (timer !== null) clearTimer(timer);
    timer = null;
    onDone({ skipped });
  }

  return {
    phase: () => phase,
    elapsed: () => (phase === 'boot' ? now() - start : null),
    press() {
      if (phase === 'power') {
        phase = 'boot';
        start = now();
        timer = setTimer(() => finish(false), reduced ? REDUCED_MS : BOOT_MS);
        onPower();
      } else if (phase === 'boot') finish(true);
    },
    destroy() {
      if (timer !== null) clearTimer(timer);
      timer = null;
    },
  };
}
