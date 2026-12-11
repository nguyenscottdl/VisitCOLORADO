import { test, eq } from './run.js';
import { gst } from '../../src/terminal/gst.js';

test('gst: year+10000, UTC day of year, UTC time', () => {
  eq(gst(new Date(Date.UTC(2026, 11, 11, 14, 32, 7))), 'GST 12026.345 · 14:32:07');
  eq(gst(new Date(Date.UTC(2027, 0, 1, 0, 0, 0))), 'GST 12027.001 · 00:00:00');
  eq(gst(new Date(Date.UTC(2028, 11, 31, 23, 59, 59))), 'GST 12028.366 · 23:59:59', 'leap year');
});

test('gst: the same instant reads the same in any time zone', () => {
  const d = new Date('2026-06-30T23:30:00-06:00'); // a Denver evening is the next day in UTC
  eq(gst(d), 'GST 12026.182 · 05:30:00');
});
