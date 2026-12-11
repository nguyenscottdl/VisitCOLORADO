// CRT hum and warm-up whine, played as the page soundscape

export function crtHum(AC, out) {
  let nodes = [];

  return {
    start() {
      if (nodes.length) return;
      const t = AC.currentTime;
      const level = AC.createGain();
      level.gain.setValueAtTime(0.0001, t);
      level.gain.exponentialRampToValueAtTime(0.02, t + 0.3);
      level.connect(out);

      const hum = AC.createOscillator();
      hum.type = 'sine';
      hum.frequency.value = 60;
      hum.connect(level);

      const second = AC.createOscillator();
      second.type = 'triangle';
      second.frequency.value = 120;
      const soft = AC.createGain();
      soft.gain.value = 0.35;
      second.connect(soft).connect(level);

      const whine = AC.createOscillator();
      whine.type = 'sine';
      whine.frequency.setValueAtTime(1800, t);
      whine.frequency.exponentialRampToValueAtTime(9000, t + 0.45);
      const fade = AC.createGain();
      fade.gain.setValueAtTime(0.0001, t);
      fade.gain.exponentialRampToValueAtTime(0.01, t + 0.05);
      fade.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      whine.connect(fade).connect(out);
      whine.start(t);
      whine.stop(t + 0.65);

      hum.start(t);
      second.start(t);
      nodes = [hum, second, soft, level];
    },
    stop() {
      for (const n of nodes) {
        try {
          n.stop?.();
        } catch {
          /* already stopped */
        }
        n.disconnect();
      }
      nodes = [];
    },
    setPlace() {},
  };
}
