/* FieldSim — the simulation half of an ASCII scene: terrain, weather,
   particles and wildlife, classified into (glyph, colour bucket, block bucket)
   per cell. No DOM here, so it runs in a worker (sim.worker.js) and keeps the
   page's main thread free; field.js paints what it produces.

   Seasons change the scene, not just its colours:
     winter  low snowline, snow-laden trees, bare aspens, iced river, white meadows
     spring  snow on the high peaks, swollen river, pink flowers, falling petals
     summer  high snowline, columbines in the meadows, deep green, blue river
     autumn  gold and orange aspens, falling leaves, leaf litter, tawny grass */

import { hash2, noise2, fbm2, clamp } from './noise.js';
import { Terrain } from './terrain.js';
import { C, B } from './palettes.js';

const codes = (s) => s.split('').map((c) => c.charCodeAt(0));
const TREES = codes('AA^Y^AtA');
const ASPENS = codes('o*°o%@');
const ASPENS_BARE = codes('|i!|:|');
const MEADOW = codes(",.'`,\";");
const WATER = codes('~≈~-~=~-');
const ICE = codes('=-=_');
const CLOUD = codes('.·:-~=+');
const MOON = codes('%#@&');
const SNOWFLAKES = "*+.*'".split('');
const ch = (s) => s.charCodeAt(0);
const SP = 32;
const CLOUD_GX = 4; // cloud noise grid spacing, in cells
const CLOUD_GY = 2;

const SEASON_FX = {
  winter: { snow: -0.32, leafRate: 0, leaves: '', flowers: 0, river: 0.85, frozen: true, bare: true, whiteGround: true, litter: 0 },
  spring: { snow: -0.12, leafRate: 0.7, leaves: "*'.*", flowers: 0.075, river: 1.35, frozen: false, bare: false, whiteGround: false, litter: 0 },
  summer: { snow: 0.06, leafRate: 0.25, leaves: "°,'", flowers: 0.05, river: 1, frozen: false, bare: false, whiteGround: false, litter: 0 },
  autumn: { snow: 0, leafRate: 2.6, leaves: "°,'°*", flowers: 0.012, river: 0.9, frozen: false, bare: false, whiteGround: false, litter: 0.05 },
};

export class FieldSim {
  /**
   * @param {object} o seed, scene, landmark, valley, drift, labels, stars,
   *   critters (birds / shooting stars), reduced (prefers-reduced-motion)
   */
  constructor(o = {}) {
    this.o = { seed: 7, scene: 'panorama', landmark: null, valley: undefined, drift: 0.8, labels: false, stars: true, critters: false, reduced: false, ...o };
    this.reduced = !!this.o.reduced;
    this.theme = 'day';
    this.season = 'summer';
    this.t = this.reduced ? 12.5 : hash2(this.o.seed, 1, 2) * 100;
    this.offset = (this.o.seed % 97) * 3;
    this.particles = [];
    this.ambientSnow = 0;
    this.spawnAcc = 0;
    this.leafAcc = 0;
    this.leafRate = this.o.scene === 'panorama' ? 0.6 : 0.25;
    this.birdAcc = 6 + Math.random() * 14;
    this.starAcc = 4 + Math.random() * 10;
    this.scrollShift = 0;
    this.windDir = 1;
    this.wakeActive = false;
    this.snowSettle = false;
    this.terrain = new Terrain({ seed: this.o.seed, scene: this.o.scene, landmark: this.o.landmark, valley: this.o.valley });
    this.cols = 0;
    this.rows = 0;
    this.labels = [];
  }

  /**
   * @param {number} cols
   * @param {number} rows
   * @param {number} k cells per reference cell
   * @param {number} aspect cell width / cell height
   */
  resize(cols, rows, k, aspect) {
    this.cols = cols;
    this.rows = rows;
    this.k = k;
    this.aspect = aspect;
    const n = cols * rows;
    this.chars = new Uint16Array(n);
    this.fg = new Uint8Array(n);
    this.bg = new Uint8Array(n);
    this.layerOf = new Int8Array(n);
    this.wake = new Float32Array(n);
    this.snowCover = new Float32Array(cols);
    this.surface = new Float32Array(cols);
    this.ridge = this.terrain.layers.map(() => new Float32Array(cols + 2));
    this.shifts = new Int32Array(this.terrain.layers.length);
    this.terrain.resize(cols, rows, k);
    this.particles.length = 0;
  }

  /** Settings from the page: theme, season, snow, scroll, wind. */
  set(s) {
    if (s.theme) this.theme = s.theme;
    if (s.season) this.season = s.season;
    if ('snowSettle' in s) this.snowSettle = s.snowSettle;
    if ('ambientSnow' in s) this.ambientSnow = this.reduced ? 0 : s.ambientSnow;
    if ('scrollShift' in s && !this.reduced) this.scrollShift = clamp(s.scrollShift, 0, 1.5);
    if (s.windDir) this.windDir = s.windDir;
    if ('snowCover' in s && this.snowCover) this.snowCover.fill(s.snowCover);
  }

  /** Pointer gust at cell (x, y), strength s. */
  stamp(x, y, s, dir) {
    if (!this.cols) return;
    if (dir) this.windDir = dir;
    const { cols, rows, wake } = this;
    const R = 4.2 * this.k;
    const rc = Math.ceil(R / this.aspect);
    const x0 = Math.max(0, Math.floor(x - rc));
    const x1 = Math.min(cols - 1, Math.ceil(x + rc));
    const y0 = Math.max(0, Math.floor(y - R));
    const y1 = Math.min(rows - 1, Math.ceil(y + R));
    for (let yy = y0; yy <= y1; yy++) {
      for (let xx = x0; xx <= x1; xx++) {
        const d = Math.hypot((xx + 0.5 - x) * this.aspect, yy + 0.5 - y) / R;
        if (d >= 1) continue;
        const i = yy * cols + xx;
        const v = (1 - d) * s;
        if (v > wake[i]) wake[i] = v;
      }
    }
    this.wakeActive = true;
  }

  /** Burst of snow at cell (x, y). */
  burst(x, y, n = Math.round(140 * this.k)) {
    if (this.reduced) return;
    const k = this.k;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (2 + Math.random() * 11) * k;
      this.particles.push({
        x, y, vx: Math.cos(a) * s * 1.7, vy: Math.sin(a) * s - 5 * k, g: (7 + Math.random() * 5) * k,
        life: 5 + Math.random() * 3, c: SNOWFLAKES[(Math.random() * SNOWFLAKES.length) | 0], fg: C.PART,
        k: Math.random() * 10, settle: true,
      });
    }
    const cap = Math.round(900 * k);
    if (this.particles.length > cap) this.particles.splice(0, this.particles.length - cap);
  }

  /** Birds crossing the sky: a small flock in a loose V, or a lone soaring hawk. */
  flock(dir = Math.random() < 0.5 ? 1 : -1, kind = Math.random() < 0.25 ? 'hawk' : 'flock') {
    if (this.reduced || !this.cols || this.theme === 'night') return;
    const k = this.k;
    const y = this.rows * (0.1 + Math.random() * 0.25);
    if (kind === 'hawk') {
      this.particles.push({
        x: this.cols * (0.2 + Math.random() * 0.6), y, cx: 0, cy: y, r: (6 + Math.random() * 6) * k, a: Math.random() * 6.28,
        w: (0.35 + Math.random() * 0.2) * (Math.random() < 0.5 ? 1 : -1), vx: dir * 1.2 * k, vy: 0, g: 0, life: 22,
        c: 'v', fg: C.BIRD, k: Math.random() * 10, settle: false, hawk: true, init: true,
      });
      return;
    }
    const n = 3 + ((Math.random() * 5) | 0);
    const x0 = dir > 0 ? -4 : this.cols + 4;
    const speed = (7 + Math.random() * 4) * k * dir;
    for (let i = 0; i < n; i++) {
      const row = (i + 1) >> 1;
      const side = i & 1 ? 1 : -1;
      this.particles.push({
        x: x0 - dir * row * 2.2 * k, y: y + side * row * 0.9 * k + (i ? 0 : 0), vx: speed, vy: 0, g: 0, life: 60,
        c: 'v', fg: C.BIRD, k: Math.random() * 10, settle: false, flap: 5 + Math.random() * 3, bob: Math.random() * 6.28,
      });
    }
  }

  shootingStar() {
    if (this.reduced || !this.cols) return;
    const k = this.k;
    const dir = Math.random() < 0.5 ? 1 : -1;
    this.particles.push({
      x: this.cols * (0.15 + Math.random() * 0.7), y: this.rows * (0.04 + Math.random() * 0.18),
      vx: dir * (42 + Math.random() * 20) * k, vy: (12 + Math.random() * 8) * k, g: 0, life: 0.55 + Math.random() * 0.3,
      c: '*', fg: C.STAR, k: 0, settle: false, trail: Math.round(5 * k),
    });
  }

  /* ---------- simulation ---------- */

  update(dt) {
    this.t += dt;
    this.offset += this.o.drift * dt;
    const fx = SEASON_FX[this.season] || SEASON_FX.summer;

    if (this.wakeActive) {
      const kk = Math.pow(0.05, dt);
      const w = this.wake;
      let any = false;
      for (let i = 0; i < w.length; i++) {
        if (w[i] > 0.01) {
          w[i] *= kk;
          any = true;
        } else w[i] = 0;
      }
      this.wakeActive = any;
    }

    const sc = this.snowCover;
    const melt = dt * (this.snowSettle ? 0.006 : 0.05); // while it snows, cover builds up
    for (let c = 0; c < sc.length; c++) if (sc[c] > 0) sc[c] = Math.max(0, sc[c] - melt);

    // ambient snowfall (live weather or the snow button)
    if (this.ambientSnow > 0) {
      this.spawnAcc += dt * this.ambientSnow * (this.cols / 100);
      while (this.spawnAcc >= 1) {
        this.spawnAcc -= 1;
        this.particles.push({
          x: Math.random() * (this.cols + 20) - 10, y: -1, vx: (0.6 * this.windDir + (Math.random() - 0.5)) * this.k,
          vy: (2 + Math.random() * 2.5) * this.k, g: 0, life: 30, c: SNOWFLAKES[(Math.random() * SNOWFLAKES.length) | 0],
          fg: C.PART, k: Math.random() * 10, settle: this.snowSettle,
        });
      }
    }

    // leaves / petals come loose from the aspens
    if (fx.leafRate > 0) {
      this.leafAcc += dt * this.leafRate * fx.leafRate;
      while (this.leafAcc >= 1) {
        this.leafAcc -= 1;
        for (let tries = 0; tries < 30; tries++) {
          const c = (Math.random() * this.cols) | 0;
          const y = (Math.random() * this.rows) | 0;
          const f = this.fg[y * this.cols + c];
          if (f === C.ASPEN || f === C.LIME) {
            const k = this.k;
            this.particles.push({
              x: c, y, vx: (2 + Math.random() * 3) * k * this.windDir, vy: -0.6 * k, g: 0.7 * k, life: 6,
              c: fx.leaves[(Math.random() * fx.leaves.length) | 0], fg: C.LEAF, k: Math.random() * 10, settle: false,
            });
            break;
          }
        }
      }
    }

    // wildlife and sky events
    if (this.o.critters && !this.reduced) {
      if (this.theme !== 'night') {
        this.birdAcc -= dt;
        if (this.birdAcc <= 0) {
          this.birdAcc = 22 + Math.random() * 38;
          this.flock();
        }
      } else if (this.o.stars) {
        this.starAcc -= dt;
        if (this.starAcc <= 0) {
          this.starAcc = 9 + Math.random() * 22;
          this.shootingStar();
        }
      }
    }

    // particles
    const P = this.particles;
    const t = this.t;
    const k = this.k;
    const vMax = 3.5 * k;
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i];
      p.life -= dt;
      if (p.hawk) {
        if (p.init) {
          p.cx = p.x - Math.cos(p.a) * p.r;
          p.init = false;
        }
        p.a += p.w * dt;
        p.cx += p.vx * dt;
        p.x = p.cx + Math.cos(p.a) * p.r;
        p.y = p.cy + Math.sin(p.a) * p.r * 0.35;
        if (p.life <= 0) P.splice(i, 1);
        continue;
      }
      p.vy += p.g * dt;
      if (p.g > 0) {
        p.vx *= Math.pow(0.35, dt);
        if (p.vy > vMax) p.vy = vMax;
      }
      const sway = p.flap || p.trail ? 0 : Math.sin(t * 2.2 + p.k) * 0.8 * k;
      p.x += (p.vx + sway) * dt;
      p.y += p.vy * dt + (p.flap ? Math.cos(t * 1.7 + p.bob) * 0.25 * k * dt : 0);
      const c = Math.floor(p.x);
      let dead = p.life <= 0 || p.y > this.rows + 2 || p.x < -16 * k || p.x > this.cols + 16 * k;
      if (!dead && p.settle && c >= 0 && c < this.cols && p.vy > 0 && p.y >= this.surface[c]) {
        this.snowCover[c] = Math.min(1, this.snowCover[c] + 0.16);
        dead = true;
      }
      if (dead) P.splice(i, 1);
    }
  }

  /* ---------- classification ---------- */

  classify() {
    const { cols, rows, terrain, chars, fg, bg, wake, layerOf } = this;
    if (!cols) return;
    const layers = terrain.layers;
    const nL = layers.length;
    const t = this.t;
    const night = this.theme === 'night';
    const seed = this.o.seed;
    const fx = SEASON_FX[this.season] || SEASON_FX.summer;
    // k = cells per reference cell; ik maps grid coords back to reference space for noise
    const k = this.k;
    const ik = 1 / k;

    // ridge rows per layer, with one column of padding each side
    for (let li = 0; li < nL; li++) {
      const L = layers[li];
      const R = this.ridge[li];
      const shift = Math.floor(this.offset * k * L.parallax);
      const sRow = this.scrollShift * L.scroll * rows;
      this.shifts[li] = shift;
      for (let c = -1; c <= cols; c++) R[c + 1] = rows * (L.yBase - terrain.altAt(li, c + shift) * L.yAmp) + sRow;
    }

    const V = terrain.valley;
    const vShift = this.shifts[nL - 1];
    const vBase = V ? rows * V.row + this.scrollShift * 0.14 * rows : Infinity;

    // sun / moon
    const aspect = this.aspect;
    const sx = terrain.sun[0] * cols;
    const sy = terrain.sun[1] * rows;
    const sR = Math.max(2.2 * k, rows * 0.055);
    const starP = 0.014 / k;

    for (let c = 0; c < cols; c++) {
      let s = Infinity;
      for (let li = 0; li < nL; li++) s = Math.min(s, this.ridge[li][c + 1]);
      this.surface[c] = Math.min(s, vBase);
    }

    // clouds are large and soft: evaluate fBm on a coarse grid, sample bilinearly per cell
    const cloudTop = rows * 0.55;
    const gw = Math.ceil(cols / CLOUD_GX) + 2;
    const gh = Math.ceil(cloudTop / CLOUD_GY) + 2;
    if (!this.cloudGrid || this.cloudGrid.length < gw * gh) this.cloudGrid = new Float32Array(gw * gh);
    const G = this.cloudGrid;
    for (let gy = 0; gy < gh; gy++) {
      const ny = gy * CLOUD_GY * ik * 0.12 + 3;
      for (let gx = 0; gx < gw; gx++) G[gy * gw + gx] = fbm2((gx * CLOUD_GX * ik + t * 0.9) * 0.035, ny, seed + 40, 3);
    }

    const riverHalf = 0.95 * k * fx.river;

    for (let y = 0; y < rows; y++) {
      const yc = y + 0.5;
      for (let c = 0; c < cols; c++) {
        const i = y * cols + c;
        let cc = SP;
        let f = 0;
        let b = 0;
        let kind = 0; // 0 sky, 1 terrain, 2 vegetation, 3 water/meadow
        let lay = -1;

        const vRow = V ? vBase + Math.sin((c + vShift) * 0.045 * ik) * 0.8 * k : Infinity;

        if (yc >= vRow) {
          // ---------- valley ----------
          lay = nL;
          const wx = c + vShift;
          if (V.type === 'lake') {
            const depth = yc - vRow;
            const far = this.ridge[0][c + 1];
            const reflY = vRow - depth * 1.7;
            const shimmer = noise2((c * ik + t * 1.5) * 0.25, y * ik * 0.9, seed + 31);
            if (fx.frozen) {
              cc = shimmer > 0.62 ? ch('=') : shimmer > 0.45 ? ch('-') : SP;
              f = C.ICE;
              b = B.SNOW;
            } else if (reflY >= far && shimmer > 0.35) {
              cc = shimmer > 0.7 ? ch('=') : ch('-');
              f = reflY < far + 3 * k ? C.SNOW_SH : C.ROCK_FAR;
              b = B.WATER;
            } else {
              if (shimmer > 0.55) {
                cc = WATER[(c + y * 3 + ((t * 3 * k) | 0)) & 7];
                f = shimmer > 0.75 ? C.WATER_LT : C.WATER;
              }
              b = B.WATER;
            }
            kind = 3;
          } else {
            const rc = rows * V.river + Math.sin((c + vShift) * 0.06 * ik) * 1.3 * k + this.scrollShift * 0.14 * rows;
            const h = hash2(wx, y, seed + 7);
            if (Math.abs(yc - rc) < riverHalf) {
              const hr = hash2(wx, y, seed + 13);
              if (hr < 0.03) {
                // boulders in the current
                cc = hr < 0.012 ? ch('@') : ch('o');
                f = C.ROCK_DK;
              } else if (fx.frozen && noise2(wx * ik * 0.08, y * ik * 0.5, seed + 21) < 0.64) {
                cc = ICE[(wx + y) & 3];
                f = C.ICE;
                b = B.SNOW;
              } else {
                const wk = (c - Math.floor(t * 5 * k) + y * 3) & 7;
                cc = WATER[wk];
                f = (wk & 1) === 0 ? C.WATER_LT : C.WATER;
                b = B.WATER;
              }
            } else if (fx.whiteGround) {
              // snow-covered meadow in soft drifts, a few dry stalks poking through
              if (noise2(wx * ik * 0.11, y * ik * 0.45, seed + 17) + h * 0.18 > 0.4) b = B.SNOW;
              if (h < 0.06) {
                cc = ch('.');
                f = C.SNOW_SH;
              } else if (h > 0.975) {
                cc = ch("'");
                f = C.MEADOW;
              }
            } else if (h < fx.flowers) {
              cc = h < fx.flowers * 0.5 ? ch('*') : ch('o');
              f = C.FLOWER;
              if (h < fx.flowers * 0.35) b = B.FLOWER;
            } else if (fx.litter && h > 1 - fx.litter) {
              cc = h > 1 - fx.litter * 0.4 ? ch('°') : ch(',');
              f = C.LEAF;
            } else if (h < 0.34) {
              const sway = noise2((c * ik + t * 2.2) * 0.14, y * ik * 0.5, seed + 3);
              cc = sway > 0.66 ? ch('/') : MEADOW[((h * 97) | 0) % MEADOW.length];
              f = h < 0.08 + fx.flowers ? C.LIME : C.MEADOW;
              if (h < 0.08 + fx.flowers) b = B.FOREST;
            }
            kind = 3;
          }
        } else {
          // ---------- frontmost layer ----------
          let li = -1;
          for (let j = nL - 1; j >= 0; j--) {
            if (yc >= this.ridge[j][c + 1]) {
              li = j;
              break;
            }
          }

          if (li >= 0) {
            lay = li;
            const L = layers[li];
            const R = this.ridge[li];
            const r = R[c + 1];
            const d = yc - r;
            const wx = c + this.shifts[li];
            const bx = wx * ik;
            const by = y * ik;
            const slope = (R[c + 2] - R[c]) * 0.5;
            const isFar = L.kind === 'far';
            const sRow = this.scrollShift * L.scroll * rows;
            const cellAlt = (L.yBase * rows + sRow - yc) / (L.yAmp * rows);
            const snowLine = L.snow + fx.snow + (noise2(bx * 0.12, by * 0.2, L.seed) - 0.5) * 0.14;
            const treeLine = L.tree + (noise2(bx * 0.09, by * 0.15, L.seed + 5) - 0.5) * 0.12;
            const edge = d < Math.max(1, Math.abs(slope) * 0.9);
            kind = 1;

            if (edge) {
              const peak = r <= R[c] && r <= R[c + 2] && (R[c] - r > 0.25 || R[c + 2] - r > 0.25);
              if (peak) cc = ch('^');
              else if (slope < -0.3) cc = ch('/');
              else if (slope > 0.3) cc = ch('\\');
              else cc = L.kind === 'near' ? (hash2(wx, y, 5) < 0.5 ? ch('A') : ch('^')) : ch('-');
              if (cellAlt > snowLine) {
                f = C.SNOW_SH;
                b = B.SNOW;
              } else if (cellAlt < treeLine && !isFar) {
                f = C.FOREST_DK;
                cc = hash2(wx, y, 9) < 0.5 ? ch('A') : ch('^');
                kind = 2;
                if (fx.whiteGround && hash2(wx, y, 19) < 0.35) b = B.SNOW;
              } else f = isFar ? C.EDGE_FAR : C.EDGE;
            } else if (cellAlt > snowLine) {
              // snowfield: white cells, hatched on the shadowed face, rock ribs and couloirs
              const h = hash2(wx, y, L.seed);
              // ribs run down the fall line: thin in x, a few reference cells long in y
              const rib = noise2(bx * 1.3 - by * slope * 0.6, by * 0.22, L.seed + 11);
              b = B.SNOW;
              if (rib > 0.8 && d > 1.2 * k) {
                cc = slope > 0.2 ? ch('\\') : slope < -0.2 ? ch('/') : ch('|');
                f = C.ROCK_DK;
              } else if (slope > 0.2) {
                const hatch = (((wx - y) % 3) + 3) % 3 === 0;
                cc = hatch || h < 0.18 ? ch('\\') : h < 0.4 ? ch(':') : SP;
                f = C.SNOW_SH;
              } else {
                cc = h < 0.12 ? ch("'") : h < 0.2 ? ch('.') : SP;
                f = C.SNOW;
              }
            } else if (cellAlt < treeLine && !isFar) {
              // forest in clumps, with aspen stands
              kind = 2;
              const h = hash2(wx, y, L.seed + 1);
              const stand = noise2(bx * 0.16, by * 0.32, L.seed + 8);
              const density = L.kind === 'near' ? 0.44 : 0.5;
              const asp = L.aspen && cellAlt > L.aspen[0] && cellAlt < L.aspen[1] && noise2(bx * 0.07, by * 0.2, L.seed + 2) > 0.54;
              if (asp && stand > density - 0.08) {
                if (fx.bare) {
                  // winter aspens: pale bare trunks in the snow
                  cc = ASPENS_BARE[((h * 37) | 0) % ASPENS_BARE.length];
                  f = C.ASPEN;
                  if (h < 0.45) b = B.SNOW;
                } else {
                  const shim = noise2((bx + t * 1.4) * 0.3, by * 0.6 + t * 0.4, L.seed + 3);
                  cc = ASPENS[((h * 31 + shim * 4) | 0) % ASPENS.length];
                  f = shim > 0.58 ? C.LIME : C.ASPEN;
                  if (h < 0.5) b = B.ASPEN;
                }
              } else if (stand > density) {
                cc = TREES[(h * 101) & 7];
                const shade = slope > 0.15 || h < 0.2;
                f = shade ? C.FOREST_DK : C.FOREST;
                if (fx.whiteGround && h > 0.62) {
                  // snow-laden branches
                  b = B.SNOW;
                  if (h > 0.86) {
                    cc = ch('*');
                    f = C.SNOW_SH;
                  }
                } else if (h < 0.45) b = shade ? B.FOREST_DK : B.FOREST;
              } else if (fx.whiteGround) {
                if (noise2(bx * 0.2, by * 0.5, L.seed + 18) + h * 0.2 > 0.4) b = B.SNOW;
                if (h < 0.07) {
                  cc = ch('.');
                  f = C.SNOW_SH;
                }
              } else if (h < fx.flowers * 0.6) {
                cc = ch('*');
                f = C.FLOWER;
              } else if (h < 0.1) {
                cc = h < 0.05 ? ch(',') : ch('.');
                f = fx.litter && h < 0.04 ? C.LEAF : C.MEADOW;
              }
            } else {
              // bare rock: hatching on the shaded face, sparse stipple on the lit face, strata ribs
              const h = hash2(wx, y, L.seed + 4);
              const fade = isFar ? Math.max(0, 1 - d / (18 * k)) : Math.max(0.25, 1 - d / (26 * k));
              const rib = noise2(bx * 1.2 - by * slope * 0.6, by * 0.24, L.seed + 6);
              if (slope > 0.15) {
                const hatch = (((wx - y) % 3) + 3) % 3 === 0;
                if ((hatch && h < 0.85 * fade + 0.1) || h < 0.12 * fade) {
                  cc = hatch ? ch('\\') : ch(':');
                  f = isFar ? C.ROCK_FAR : C.ROCK_DK;
                }
              } else if (slope < -0.15) {
                if (h < 0.16 * fade) {
                  cc = h < 0.06 ? ch("'") : ch('.');
                  f = isFar ? C.ROCK_FAR : C.ROCK;
                }
              } else if (h < 0.22 * fade) {
                cc = h < 0.1 ? ch('-') : ch('.');
                f = isFar ? C.ROCK_FAR : C.ROCK;
              }
              if (rib > 0.78 && d > 1.5 * k && h < 0.7) {
                cc = slope > 0 ? ch('\\') : ch('/');
                f = isFar ? C.ROCK_FAR : C.ROCK_DK;
              }
              // snow lingering in gullies just below the snowline
              if (cellAlt > snowLine - 0.09 && noise2(bx * 0.9, by * 0.05, L.seed + 23) > 0.7) {
                cc = ch('|');
                f = C.SNOW_SH;
                b = B.SNOW;
              }
              if (!isFar && h > 0.93 && !b) b = B.ROCK;
            }

            // drifting valley haze at the foot of far/mid layers
            if (L.mist > 0 && cellAlt < L.mist && !edge) {
              const m = noise2((bx + t * 1.6) * 0.07, by * 0.4 + t * 0.05, L.seed + 77);
              // mist veils the characters but keeps the cell blocks, so snow stays lit through it
              if (m > 0.58 && hash2(wx, y, L.seed + 78) < 0.55 + (m - 0.58) * 2) {
                cc = m > 0.72 ? ch('~') : m > 0.64 ? ch('-') : ch('.');
                f = C.MIST;
              }
            }
          } else {
            // ---------- sky ----------
            const dx = (c + 0.5 - sx) * aspect;
            const dy = yc - sy;
            const dist = Math.hypot(dx, dy);
            if (night) {
              if (dist < sR) {
                const dc = Math.hypot(dx + sR * 0.55, dy - sR * 0.15);
                if (dc > sR * 0.92) {
                  cc = MOON[(hash2(c, y, 3) * MOON.length) | 0];
                  f = C.MOON;
                }
              } else if (dist < sR + 1.1 * k) {
                cc = ch('.');
                f = C.SUN;
              } else if (this.o.stars) {
                const h = hash2(c, y, seed + 99);
                if (h < starP) {
                  const tw = Math.sin(t * 1.6 + h * 9000);
                  cc = tw > 0.55 ? ch('*') : tw > -0.4 ? ch('+') : ch('.');
                  f = C.STAR;
                }
              }
            } else if (dist < sR) {
              cc = dist < sR * 0.55 ? ch(':') : ch('.');
              f = C.SUN;
            } else if (Math.abs(dist - sR - 0.9 * k) < 0.35 * k && hash2(c, y, 4) < 0.5) {
              cc = ch('.');
              f = C.SUN;
            }

            if (cc === SP || f === C.STAR) {
              if (yc < cloudTop) {
                const fxg = c / CLOUD_GX;
                const fyg = y / CLOUD_GY;
                const ix = fxg | 0;
                const iy = fyg | 0;
                const ax = fxg - ix;
                const ay = fyg - iy;
                const g = iy * gw + ix;
                const top0 = G[g] + (G[g + 1] - G[g]) * ax;
                const bot0 = G[g + gw] + (G[g + gw + 1] - G[g + gw]) * ax;
                const n = top0 + (bot0 - top0) * ay;
                const v = n * (1 - yc / cloudTop) * 1.3;
                if (v > 0.5) {
                  cc = CLOUD[Math.min(CLOUD.length - 1, ((v - 0.5) * 14) | 0)];
                  f = C.CLOUD;
                }
              }
            }
          }
        }

        // pointer wake: wind bends trees, stirs sky
        const w = wake[i];
        if (w > 0.12) {
          if (kind === 2 || kind === 3) {
            cc = this.windDir > 0 ? ch('/') : ch('\\');
            f = C.WAKE;
            if (w > 0.45) b = B.WAKE;
          } else if (kind === 0) {
            cc = w > 0.5 ? ch('~') : ch('-');
            f = C.CLOUD;
          } else if (kind === 1 && w > 0.35) {
            cc = ch('*');
            f = C.WAKE;
          }
        }

        chars[i] = cc;
        fg[i] = f;
        bg[i] = b;
        layerOf[i] = lay;
      }
    }

    this.drawTrees();

    // fresh snow settles on the frontmost surface
    const sc = this.snowCover;
    const depth = Math.max(2, Math.round(2 * k));
    for (let c = 0; c < cols; c++) {
      if (sc[c] <= 0.02) continue;
      const top = Math.max(0, Math.ceil(this.surface[c] - 0.5));
      for (let y = top; y < Math.min(rows, top + depth); y++) {
        if (hash2(c, y, 61) > sc[c]) continue;
        const i = y * cols + c;
        chars[i] = y === top ? ch('*') : ch('.');
        fg[i] = C.SNOW;
        bg[i] = B.SNOW;
      }
    }

    // particles: snow, leaves, birds, shooting stars
    for (const p of this.particles) {
      const c = Math.floor(p.x);
      const y = Math.floor(p.y);
      if (p.trail) {
        const sp = Math.hypot(p.vx, p.vy) || 1;
        for (let s = 1; s <= p.trail; s++) {
          const tc = Math.floor(p.x - (p.vx / sp) * s * 1.6);
          const ty = Math.floor(p.y - (p.vy / sp) * s * 0.7);
          if (tc < 0 || tc >= cols || ty < 0 || ty >= rows) continue;
          const ti = ty * cols + tc;
          if (layerOf[ti] >= 0) continue;
          chars[ti] = s < p.trail * 0.4 ? ch('-') : ch('.');
          fg[ti] = C.STAR;
        }
      }
      if (c < 0 || c >= cols || y < 0 || y >= rows) continue;
      const i = y * cols + c;
      if ((p.flap || p.hawk || p.trail) && layerOf[i] >= 0) continue; // birds fly behind ridges
      let glyph = p.c;
      if (p.flap) glyph = Math.sin(t * p.flap + p.k) > 0 ? 'v' : '-';
      else if (p.hawk) glyph = Math.sin(t * 0.8 + p.k) > 0.85 ? 'w' : 'v';
      chars[i] = ch(glyph);
      fg[i] = p.fg;
      if (p.flap || p.hawk) bg[i] = 0;
    }

    // landmark labels: leader lines go into the grid, the text is drawn by the painter
    this.labels = [];
    if (this.o.labels && layers[0].landmarks) {
      const R0 = this.ridge[0];
      const shift = this.shifts[0];
      const seen = new Set();
      for (let c = 0; c < cols; c += 6) {
        for (const inst of terrain.landmarksNear(c + shift)) {
          const id = inst.key + '@' + Math.round(inst.cx);
          if (seen.has(id)) continue;
          seen.add(id);
          let best = -1;
          let bestRow = Infinity;
          const c0 = Math.max(0, Math.floor(inst.cx - inst.w / 2 - shift));
          const c1 = Math.min(cols - 1, Math.ceil(inst.cx + inst.w / 2 - shift));
          for (let x = c0; x <= c1; x++) {
            if (R0[x + 1] < bestRow) {
              bestRow = R0[x + 1];
              best = x;
            }
          }
          if (best < 0 || best <= 1 || best >= cols - 2) continue;
          const sr = Math.floor(bestRow);
          const lead = Math.max(2, Math.round(2.2 * k));
          if (sr < lead + 3 || this.surface[best] < bestRow - 0.5) continue;
          for (let y = sr - lead; y < sr; y++) {
            const i = y * cols + best;
            chars[i] = ch(':');
            fg[i] = C.LABEL;
            bg[i] = 0;
          }
          this.labels.push({ c: best, row: sr - lead, name: inst.lm.name, elev: inst.lm.elev });
        }
      }
    }
  }

  /* Big conifers standing on the mid and near ridgelines: tiered silhouettes
     with "/" "\" flanks and a "^" tip, painted over whatever lies behind them
     (sky, farther ridges) but never over anything nearer. */
  drawTrees() {
    const { cols, rows, k, chars, fg, bg, layerOf, wake } = this;
    const layers = this.terrain.layers;
    const nL = layers.length;
    const fx = SEASON_FX[this.season] || SEASON_FX.summer;
    const seed = this.o.seed;
    const aspect = this.aspect || 0.46;
    for (let li = Math.max(0, nL - 2); li < nL; li++) {
      const L = layers[li];
      if (L.kind === 'far') continue;
      const near = L.kind === 'near';
      const R = this.ridge[li];
      const shift = this.shifts[li];
      const sp = Math.max(3, Math.round((near ? 9 : 5) * k));
      const scale = near ? 0.8 : 0.45;
      const sRow = this.scrollShift * L.scroll * rows;
      const s0 = Math.floor((shift - 12 * k) / sp);
      const s1 = Math.ceil((shift + cols + 12 * k) / sp);
      const tier = Math.max(2, Math.round(1.6 * k * scale));
      for (let s = s0; s <= s1; s++) {
        if (hash2(s, li * 7 + 3, seed + 51) > (near ? 0.55 : 0.45)) continue;
        const cx = s * sp + hash2(s, li, seed + 52) * sp - shift;
        const cxi = Math.round(cx);
        if (cxi < -8 * k || cxi > cols + 8 * k) continue;
        const base = R[clamp(cxi, -1, cols) + 1];
        const alt = (L.yBase * rows + sRow - base) / (L.yAmp * rows);
        if (alt > L.tree - 0.03 + (fx.snow < 0 ? 0 : 0)) continue; // above the treeline: no big trees
        const H = Math.max(2, Math.round((2 + 4 * hash2(s, li, seed + 53)) * k * scale));
        const top = Math.floor(base) - H + 1;
        for (let j = 0; j < H; j++) {
          const y = top + j;
          if (y < 0 || y >= rows) continue;
          const tierK = 0.72 + 0.28 * ((j % tier) / tier);
          const hw = ((j + 0.6) * 0.2 * tierK) / aspect;
          const x0 = Math.ceil(cx - hw);
          const x1 = Math.floor(cx + hw);
          for (let x = x0; x <= x1; x++) {
            if (x < 0 || x >= cols) continue;
            const i = y * cols + x;
            if (layerOf[i] > li) continue; // something nearer is in front
            let c2;
            let f2 = C.FOREST_DK;
            let b2 = 0;
            const hh = hash2(x + shift, y, seed + 77);
            if (j === 0) c2 = ch('^');
            else if (x === x0 && x1 > x0) c2 = ch('/');
            else if (x === x1 && x1 > x0) c2 = ch('\\');
            else {
              c2 = j % tier === 0 ? ch('^') : hh < 0.5 ? ch('A') : ch('Y');
              f2 = hh < 0.3 ? C.FOREST : C.FOREST_DK;
              if (hh < 0.5) b2 = B.FOREST_DK;
            }
            if (fx.whiteGround && j % tier === 0 && hh < 0.7) {
              c2 = j === 0 ? ch('^') : ch('*');
              f2 = C.SNOW_SH;
              b2 = B.SNOW;
            }
            if (wake[i] > 0.25) {
              c2 = this.windDir > 0 ? ch('/') : ch('\\');
              f2 = C.WAKE;
            }
            chars[i] = c2;
            fg[i] = f2;
            bg[i] = b2;
            layerOf[i] = li;
          }
        }
      }
    }
  }
}
