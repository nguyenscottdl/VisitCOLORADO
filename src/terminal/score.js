// The music of Copper 9: ambience songs that fade one into the next wherever you are, and songs that each play once, the first time something happens

// file, name, who made it, how loud it plays, and the seconds it is played from and to where its own ends are silent
export const AMBIENCE = [{ file: 'ambience/calm-after-the-storm.mp3', name: 'Calm After the Storm', by: 'Chris Remo', level: 0.26 }];
export const EVENTS = {
  stacks: { file: 'event/dapper-cadaver.mp3', name: 'Dapper Cadaver', by: 'Valve Studio Orchestra', level: 0.36 },
  lake: { file: 'event/darkness-falls.mp3', name: 'Darkness Falls', by: 'Cris Velasco & Sascha Dikiciyan', level: 1.1, from: 5, to: 262 },
  cathedral: { file: 'event/being-x.mp3', name: 'Being X', by: 'Shūji Katayama', level: 0.75 },
};
// seconds: between two ambience songs, coming up and dying away, into and out of an event song, and back from a pause
const FADE = { between: 8, up: 6, away: 2.5, event: 1.5, end: 5, back: 0.8 };

// a whole song at a time, so that it can be started anywhere and never waits on the network midway
const whole = async (src) => {
  const r = await fetch(src);
  if (!r.ok) throw new Error(`${src}: ${r.status}`);
  return URL.createObjectURL(await r.blob());
};

export function createScore(AC, out, { base = 'Assets/Music/', ambience = AMBIENCE, events = EVENTS, makeAudio = () => new Audio(), load = whole } = {}) {
  const got = new Map();
  const fetched = (song) => got.get(song) ?? got.set(song, load(base + song.file)).get(song);
  let voices = [];
  let on = false;
  let held = false;
  let turn = 0;
  // the ambience song playing or waiting its turn, and the event song playing
  let calm = null;
  let told = null;

  // how far up a song is now, 0..1; kept here, as not every browser tells a gain's value on its way
  const loud = ({ from, goal, t0, t1 }) => (AC.currentTime >= t1 ? goal : from + ((goal - from) * (AC.currentTime - t0)) / (t1 - t0));
  const ramp = (q, to, secs, from = loud(q)) => {
    const t = AC.currentTime;
    Object.assign(q, { from, goal: to, t0: t, t1: t + secs });
    q.g.gain.cancelScheduledValues(t);
    q.g.gain.setValueAtTime(from * q.song.level, t);
    q.g.gain.linearRampToValueAtTime(to * q.song.level, t + secs);
  };
  const drop = (q) => {
    voices = voices.filter((k) => k !== q);
    if (q === calm) calm = null;
    if (q === told) told = null;
    q.el.pause();
    q.node.disconnect();
    q.g.disconnect();
    q.el.removeAttribute('src');
    q.el.load();
  };
  function voice(song) {
    const el = makeAudio();
    const g = AC.createGain();
    const node = AC.createMediaElementSource(el);
    g.gain.value = 0;
    node.connect(g).connect(out);
    const q = { song, el, g, node, from: 0, goal: 0, t0: 0, t1: 0, get loud() { return loud(q); } };
    const lose = () => voices.includes(q) && ((song.lost = true), drop(q));
    const begin = (url) => {
      if (!voices.includes(q)) return;
      el.src = url;
      if (song.from) el.currentTime = song.from;
      q.ready = true;
      if (q.secs && !q.over) play(q, q.secs);
    };
    el.addEventListener('error', lose);
    voices.push(q);
    const url = fetched(song);
    if (url.then) url.then(begin, lose);
    else begin(url);
    return q;
  }
  function play(q, secs) {
    q.secs = secs;
    if (!q.ready) return;
    ramp(q, 1, secs);
    if (!held) q.el.play()?.catch?.(() => {});
  }
  const left = ({ song, el }) => (Number.isFinite(el.duration) ? Math.min(song.to ?? Infinity, el.duration) - el.currentTime : Infinity);
  // the next ambience song that can be played
  function nextCalm(secs) {
    for (let i = 0; i < ambience.length; i++) {
      const song = ambience[turn++ % ambience.length];
      if (song.lost) continue;
      calm = voice(song);
      return play(calm, secs);
    }
  }

  return {
    get on() {
      return on;
    },
    get voices() {
      return voices;
    },
    // the event song playing, or null
    get now() {
      return told?.ready ? told.song : null;
    },
    start() {
      on = true;
    },
    stop(secs = FADE.away) {
      if (!on) return;
      on = false;
      for (const q of voices) (ramp(q, 0, secs), (q.over = true));
      calm = told = null;
    },
    // fetches the songs of events that may come
    expect(ids) {
      for (const id of ids) if (events[id]) Promise.resolve(fetched(events[id])).catch(() => {});
    },
    // stops everything at once, for good
    close() {
      this.stop(0.15);
      setTimeout(() => {
        [...voices].forEach(drop);
        for (const url of got.values()) Promise.resolve(url).then(URL.revokeObjectURL, () => {});
      }, 200);
    },
    // plays an event's song over whatever plays; false when it cannot
    event(id) {
      const song = events[id];
      if (!on || !song || song.lost) return false;
      if (told) (ramp(told, 0, FADE.away), (told.over = true));
      if (calm) ramp(calm, 0, FADE.away);
      told = voice(song);
      play(told, FADE.event);
      return true;
    },
    pause(want) {
      if (held === want) return;
      held = want;
      for (const q of voices) {
        if (held) {
          // down first, then still
          const t = AC.currentTime;
          q.g.gain.cancelScheduledValues(t);
          q.g.gain.setValueAtTime(loud(q) * q.song.level, t);
          q.g.gain.linearRampToValueAtTime(0, t + 0.12);
          setTimeout(() => held && q.el.pause(), 140);
        } else if (q.goal && q.ready) {
          ramp(q, 1, FADE.back, 0);
          q.el.play()?.catch?.(() => {});
        }
      }
    },
    step() {
      if (held) return;
      for (const q of voices) {
        if (q.goal || loud(q) > 0.0005) continue;
        // faded out: over for good, or an ambience song waiting under an event's
        if (q.over) drop(q);
        else if (q.ready) q.el.pause();
      }
      if (!on) return;
      if (told && left(told) <= FADE.end) {
        ramp(told, 0, FADE.end);
        told.over = true;
        told = null;
      }
      if (told) return;
      if (!calm) nextCalm(FADE.up);
      // back from under an event's song
      else if (calm.ready && !calm.goal) play(calm, FADE.end);
      else if (left(calm) <= FADE.between) {
        ramp(calm, 0, FADE.between);
        calm.over = true;
        nextCalm(FADE.between);
      }
    },
  };
}
