// Galactic Standard Time: UTC, year + 10000, day of the year

const pad = (n, w = 2) => String(n).padStart(w, '0');

export function gst(date) {
  const y = date.getUTCFullYear();
  const day = Math.floor((Date.UTC(y, date.getUTCMonth(), date.getUTCDate()) - Date.UTC(y, 0, 1)) / 86400000) + 1;
  const time = `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
  return `GST ${y + 10000}.${pad(day, 3)} · ${time}`;
}
