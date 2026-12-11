import { test, ok, eq } from './run.js';
import { STATIONS, RATED, dialPos } from '../../src/hub/stations.js';

test('stations: the top-rated that stream worldwide, in rating order', () => {
  eq(STATIONS.map((s) => s.id).join(), 'cpr,kool,kbco,altitude,koa');
  eq(STATIONS.map((s) => s.rank).join(), '4,4,7,8,8', 'Denver ranks (two ties)');
  eq(STATIONS.map((s) => s.freq).join(), '90.1,105.1,97.3,92.5,94.1', 'frequencies');
  eq(STATIONS.map((s) => s.name).join(), 'CPR News,KOOL 105,KBCO 97.3,Altitude 92.5,KOA', 'names');
  eq(RATED, 'Nielsen, Nov 2026');
});

test('stations: none of the US-only streams', () => {
  const all = STATIONS.flatMap((s) => s.streams).join(' ');
  for (const gone of ['KOSIFM', 'KYGOFM', 'audacy-kalc']) ok(!all.includes(gone), gone);
});

test('stations: every one has a site and https streams', () => {
  for (const s of STATIONS) {
    ok(/^https:\/\//.test(s.site), `${s.id} site ${s.site}`);
    ok(Array.isArray(s.streams) && s.streams.length > 0, `${s.id} streams`);
    for (const u of s.streams) ok(/^https:\/\//.test(u), `${s.id} stream ${u}`);
    ok(s.freq >= 88 && s.freq <= 108, `${s.id} on the FM band`);
    ok(s.call && s.format, `${s.id} call sign and format`);
  }
});

test('stations: the dial runs 88 to 108', () => {
  eq(dialPos(88), 0);
  eq(dialPos(108), 1);
  eq(dialPos(98), 0.5);
  eq(dialPos(80), 0, 'clamped low');
  eq(dialPos(120), 1, 'clamped high');
});
