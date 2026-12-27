// The compass along the top of your view: a strip that slides as you turn, its middle always showing and the rest of it with Tab

const NAMES = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
// px to a degree, and how far round the strip runs before north and after it
const [DEG, FROM, TO] = [3.3, -200, 560];
const HIGH = 38;
const x = (deg) => ((deg - FROM) * DEG).toFixed(1);
const round = (deg) => ((deg % 360) + 360) % 360;
const every = (step) => Array.from({ length: Math.floor((TO - FROM) / step) + 1 }, (_, i) => FROM + i * step);
const ticks = (step, not, h) => every(step).filter((d) => !not || d % not).map((d) => `M${x(d)} ${HIGH - 1}v-${h}`).join('');

// read: how a word stands on the glass now
export function createBearing(doc, { read = (text) => text } = {}) {
  const el = doc.createElement('div');
  el.className = 'term-bearing mono';
  const names = every(5).filter((d) => d % 45 === 0).map((d) => `<text class="${d % 90 ? '' : 'is-main'}" x="${x(d)}" y="${d % 90 ? 21 : 22}">${NAMES[round(d) / 45]}</text>`);
  const numbers = every(5).filter((d) => d % 15 === 0 && d % 45).map((d) => `<tspan x="${x(d)}" y="20">${round(d)}</tspan>`);
  el.innerHTML = `<svg width="${(TO - FROM) * DEG}" height="${HIGH}" viewBox="0 0 ${(TO - FROM) * DEG} ${HIGH}"><path class="term-bearing__fine" d="${ticks(5, 15, 5)}"/><path d="${ticks(15, 45, 9)}${every(5).filter((d) => d % 45 === 0).map((d) => `M${x(d)} ${HIGH - 1}v-12`).join('')}"/><g class="term-bearing__deg">${numbers.map((n) => `<text>${n}</text>`).join('')}</g>${names.join('')}<path class="term-bearing__home" d="M0 2l4.5 5L0 12l-4.5-5z"/></svg><i class="term-bearing__here"></i>`;
  const strip = el.querySelector('svg');
  const pod = el.querySelector('.term-bearing__home');
  const letters = [...el.querySelectorAll('text')].filter((t) => NAMES.includes(t.textContent)).map((t) => [t, t.textContent]);
  let was = '';
  let said = '';
  return {
    el,
    // heading, home: which way you face and which way the pod lies, in radians clockwise from north; home null hides its mark
    update({ heading, home = null, open = false }) {
      const words = NAMES.map(read);
      if (words.join() !== said) ((said = words.join()), letters.forEach(([t, n]) => (t.textContent = words[NAMES.indexOf(n)])));
      const at = round((heading * 180) / Math.PI);
      const to = home === null ? null : at + ((round((home * 180) / Math.PI) - at + 540) % 360) - 180;
      const now = `${at.toFixed(1)} ${to?.toFixed(0)} ${open}`;
      if (now === was) return;
      was = now;
      strip.style.transform = `translateX(${(-x(at)).toFixed(1)}px)`;
      pod.style.display = to === null ? 'none' : '';
      if (to !== null) pod.setAttribute('transform', `translate(${x(to)} 0)`);
      el.classList.toggle('is-open', open);
    },
  };
}
