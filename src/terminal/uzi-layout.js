// Uzi Server Control inside the terminal: the screen as rows of [text, tone], plus tap regions

export const WIDE = 96;
const STATUS_TONE = { ready: 'green', starting: 'grey', stopped: 'grey', down: 'red', kubelet: 'red', unknown: 'dim' };
const LEVEL_TONE = { info: 'green', ok: 'bright', warn: 'gold', error: 'red' };
const ENDED = {
  'no-session': ['SESSION ENDED', 'your session has ended; log in again in the terminal'],
  'admin-only': ['ADMIN ONLY', 'Uzi Server Control answers only to the admin account'],
  'local-only': ['THIS PC ONLY', 'Uzi Server Control works only on the PC that runs the cluster'],
};
const len = (segs) => segs.reduce((n, s) => n + s[0].length, 0);

// Cuts or pads segments to exactly w characters
function fit(segs, w) {
  const out = [];
  let n = 0;
  for (const [t, tone] of segs) {
    if (n >= w) break;
    const piece = String(t).slice(0, w - n);
    if (piece) out.push([piece, tone]);
    n += piece.length;
  }
  if (n < w) out.push([' '.repeat(w - n), 'green']);
  return out;
}

// Where the 3D view goes: left of the panels when wide, above them when narrow
export function viewBox(cols, rows) {
  const inner = Math.max(0, cols - 2);
  const content = Math.max(0, rows - 6);
  if (cols >= WIDE) return { row: 3, col: 1, w: Math.floor(inner * 0.42), h: content };
  return { row: 3, col: 1, w: inner, h: Math.min(20, Math.floor(content * 0.34)) };
}

function topBar(cols, clock) {
  const title = cols >= 60 ? 'UZI SERVER CONTROL' : 'UZI';
  const left = [['╔═ ', 'dim'], [title, 'bright'], [' ', 'dim']];
  const right = cols >= len(left) + clock.length + 6 ? [[' ', 'dim'], [clock, 'green'], [' ═╗', 'dim']] : [['╗', 'dim']];
  return [...left, ['═'.repeat(Math.max(0, cols - len(left) - len(right))), 'dim'], ...right];
}

// The action words along the bottom; each one can be tapped
function bottomBar(cols, actions) {
  const segs = [['╚', 'dim']];
  const hits = [];
  let col = 1;
  const wide = cols >= WIDE;
  for (const [id, word] of actions) {
    const gap = wide ? '═ ' : ' ';
    segs.push([gap, 'dim']);
    col += gap.length;
    hits.push({ col, end: col + word.length, id });
    segs.push([word, 'green']);
    col += word.length;
    segs.push([' ', 'dim']);
    col += 1;
  }
  segs.push(['═'.repeat(Math.max(0, cols - col - 1)), 'dim'], ['╝', 'dim']);
  return { segs: fit(segs, cols), hits: hits.filter((h) => h.end <= cols - 1) };
}

const rule = (cols, at, joint) => {
  const line = `╟${'─'.repeat(Math.max(0, cols - 2))}╢`.split('');
  if (at > 0 && at < cols - 1) line[at] = joint;
  return [[line.join(''), 'dim']];
};

function serverLine(s, ui, wide) {
  const picked = s.id === ui.server;
  const mark = picked ? (ui.focus === 'servers' ? ['▶ ', 'gold'] : ['› ', 'dim']) : ['  ', 'green'];
  const segs = [mark, [s.name.padEnd(16), picked ? 'bright' : 'green'], [s.statusText.padEnd(13), STATUS_TONE[s.status] ?? 'green'], [s.load.padEnd(7), 'green']];
  if (wide) segs.push([s.probe.padEnd(8), 'dim'], [s.node, 'dim']);
  return { segs, id: `server:${s.id}` };
}

function playerLines(p, ui, wide) {
  const picked = ui.focus === 'players' && p.sid === ui.player;
  const mark = picked ? ['▶ ', 'gold'] : ['  ', 'green'];
  const name = [p.user.padEnd(wide ? 14 : 15), picked ? 'bright' : 'green'];
  const ping = [p.ping.padEnd(12), p.pingMs == null ? 'dim' : 'green'];
  if (wide) return [{ segs: [mark, name, [p.ip.padEnd(16), 'green'], [p.mac.padEnd(19), 'green'], ping, [p.since, 'dim']], id: `player:${p.sid}` }];
  return [{ segs: [mark, name, ping, [p.since, 'dim']], id: `player:${p.sid}` }, { segs: [[`    ${p.ip} · ${p.mac}`, 'dim']] }];
}

// Servers, the picked server's players, then the log, in h lines
function panel(model, ui, h, wide) {
  const head = (t) => ({ segs: [[t, 'bright']] });
  const blank = { segs: [] };
  const lines = [head('SERVERS'), ...model.servers.map((s) => serverLine(s, ui, wide))];
  const server = model.servers.find((s) => s.id === ui.server);
  const players = model.players.filter((p) => p.server === ui.server);
  if (wide) lines.push(blank);
  lines.push(head(`PLAYERS · ${server?.name ?? '—'} (${players.length})`));
  const per = wide ? 1 : 2;
  const room = Math.max(per, h - lines.length - (wide ? 4 : 2));
  if (!players.length) lines.push({ segs: [[`  nobody is connected to ${server?.name ?? 'this server'}`, 'dim']] });
  else {
    const fits = Math.max(1, Math.floor(room / per));
    const at = Math.max(0, players.findIndex((p) => p.sid === ui.player));
    const first = Math.min(Math.max(0, at - fits + 1), Math.max(0, players.length - fits));
    const shown = players.slice(first, first + fits);
    for (const p of shown) lines.push(...playerLines(p, ui, wide));
    if (players.length > shown.length) lines.push({ segs: [[`  … ${players.length - shown.length} more`, 'dim']] });
  }
  if (lines.length + 2 <= h) {
    if (wide) lines.push(blank);
    lines.push(head('LOG'));
    for (const e of model.events.slice(0, Math.max(0, h - lines.length))) lines.push({ segs: [[`${e.time}  `, 'dim'], [e.text, LEVEL_TONE[e.level] ?? 'green']] });
  }
  return lines.slice(0, h);
}

function statusLine(ui, wide) {
  if (ui.armed) return [[ui.armed.text, 'gold']];
  if (ui.status) return [[ui.status.text, ui.status.tone ?? 'green']];
  return [[wide ? 'arrows select · Tab servers/players · S stop or start · K kick · Esc close' : 'arrows · Tab · S · K · Esc', 'dim']];
}

// The whole screen: cols×rows rows of segments, with .hits for taps
export function layoutUzi({ model, ui, cols, rows, clock = '', who = '', view = null }) {
  const inner = Math.max(0, cols - 2);
  const wide = cols >= WIDE;
  const box = viewBox(cols, rows);
  const ended = ENDED[ui.ended] ?? null;
  const out = [];
  const hits = [];
  const framed = (segs) => [['║', 'dim'], ...fit(segs, inner), ['║', 'dim']];

  out.push(fit(topBar(cols, clock), cols));
  const chip = ended ? [`● ${ended[0]}`, 'red'] : [`● ${model.chip}`, model.online ? 'bright' : 'red'];
  const reach = ended || !model.reachable ? [] : model.public ? [[` · PUBLIC ${model.public.replace(/^https:\/\//, '')}`, 'gold']] : [[' · LOCAL ONLY', 'dim']];
  const head = [[' ', 'green'], chip, ...reach, [ended ? '' : ` · ${model.headline}`, model.reachable ? 'green' : 'red']];
  const whoSegs = who ? [[who, 'dim'], [' ', 'green']] : [];
  const gap = inner - len(head) - len(whoSegs);
  out.push(framed(gap >= 2 ? [...head, [' '.repeat(gap), 'green'], ...whoSegs] : head));
  const divider = wide ? box.col + box.w : -1;
  out.push(rule(cols, divider, '┬'));

  const content = Math.max(0, rows - 6);
  const body = [];
  if (ended) {
    for (let i = 0; i < content; i++) body.push({ segs: i === 1 ? [[`  ${ended[0]}`, 'red']] : i === 2 ? [[`  ${ended[1]}`, 'green']] : [] });
  } else if (wide) {
    const lines = panel(model, ui, content, true);
    for (let i = 0; i < content; i++) body.push({ view: view?.[i] ?? null, ...(lines[i] ?? { segs: [] }) });
  } else {
    for (let i = 0; i < box.h; i++) body.push({ view: view?.[i] ?? null, full: true });
    for (const l of panel(model, ui, content - box.h, false)) body.push(l);
    while (body.length < content) body.push({ segs: [] });
  }
  body.slice(0, content).forEach((l, i) => {
    const row = 3 + i;
    if (wide && !ended) {
      const pw = inner - box.w - 2;
      out.push([['║', 'dim'], ...fit(l.view ?? [], box.w), ['│', 'dim'], [' ', 'green'], ...fit(l.segs, pw), ['║', 'dim']]);
      if (l.id) hits.push({ row, col: box.w + 3, end: cols - 1, id: l.id });
    } else if (l.full) {
      out.push(framed(l.view ?? []));
    } else {
      out.push(framed([[' ', 'green'], ...l.segs]));
      if (l.id) hits.push({ row, col: 1, end: cols - 1, id: l.id });
    }
  });

  out.push(rule(cols, ended ? -1 : divider, '┴'));
  out.push(framed([[' ', 'green'], ...statusLine(ui, wide)]));
  const s = model.servers.find((x) => x.id === ui.server);
  const actions = ended
    ? [['act:close', '[ESC] close']]
    : wide
      ? [
          ['act:tab', '[TAB] servers/players'],
          ['act:stop', `[S] ${s?.canStart ? 'start' : 'stop'}`],
          ['act:kick', '[K] kick'],
          ['act:close', '[ESC] close'],
        ]
      : [
          ['act:stop', `[S] ${s?.canStart ? 'start' : 'stop'}`],
          ['act:kick', '[K] kick'],
          ['act:tab', '[TAB]'],
          ['act:close', '[ESC]'],
        ];
  const bar = bottomBar(cols, actions);
  out.push(bar.segs);
  for (const h of bar.hits) hits.push({ row: rows - 1, ...h });

  out.length = Math.min(out.length, rows);
  out.hits = hits.filter((h) => h.row < rows);
  return out;
}
