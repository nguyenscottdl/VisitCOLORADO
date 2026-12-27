// What the picture costs, for the dev panel: frames a second and lost ones, milliseconds of script and of the graphics chip, and how much is drawn and held in memory

const KEEP = 4000;
const BEAT = 1000 / 60;

const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);

export function createMeter(renderer) {
  const { info } = renderer;
  const gl = renderer.getContext?.() ?? null;
  const ext = gl?.getExtension?.('EXT_disjoint_timer_query_webgl2') ?? null;
  // [when, gap, script ms] of the last frames, the graphics chip's last times, and the timers still running
  let frames = [];
  let chip = [];
  const waiting = [];
  let [last, began, all] = [0, 0, 0];
  let timing = null;
  let drawn = { calls: 0, triangles: 0 };

  // how many frames of the screen a gap swallowed
  const lostIn = (gap) => Math.max(0, Math.round(gap / BEAT) - 1);

  function collect() {
    while (waiting.length && gl.getQueryParameter(waiting[0], gl.QUERY_RESULT_AVAILABLE)) {
      const q = waiting.shift();
      if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) chip.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(q);
    }
    if (chip.length > 60) chip = chip.slice(-60);
  }

  return {
    // around everything a frame draws
    begin(now, clock = performance.now()) {
      info.autoReset = false;
      info.reset();
      const gap = last ? now - last : 0;
      last = now;
      if (gap > 0 && gap < 1000) (frames.push([now, gap, 0]), (all += lostIn(gap)));
      frames = frames.filter((f) => now - f[0] < KEEP);
      if (ext && !timing && waiting.length < 4) gl.beginQuery(ext.TIME_ELAPSED_EXT, (timing = gl.createQuery()));
      began = clock;
    },
    end(clock = performance.now()) {
      if (frames.length) frames.at(-1)[2] = clock - began;
      drawn = { calls: info.render.calls, triangles: info.render.triangles };
      if (!ext) return;
      if (timing) (gl.endQuery(ext.TIME_ELAPSED_EXT), waiting.push(timing), (timing = null));
      collect();
    },
    // three counts for itself again
    stop() {
      info.autoReset = true;
      last = 0;
      frames = [];
    },
    read() {
      const gaps = frames.map((f) => f[1]);
      const ms = mean(gaps);
      const script = mean(frames.map((f) => f[2]));
      const heap = globalThis.performance?.memory?.usedJSHeapSize;
      return {
        fps: ms ? 1000 / ms : 0,
        ms,
        worst: Math.max(0, ...gaps),
        lost: gaps.reduce((s, g) => s + lostIn(g), 0),
        all,
        script,
        chip: chip.length ? mean(chip.slice(-20)) : null,
        load: (100 * script) / BEAT,
        ...drawn,
        textures: info.memory.textures,
        shapes: info.memory.geometries,
        shaders: info.programs?.length ?? 0,
        heap: heap ? heap / 1048576 : null,
      };
    },
  };
}
