/* Shared helpers. Data paths are relative to the page so the site also
   works under a sub-path (e.g. WebStorm's built-in server). */

export async function fetchJSON(path) {
  const res = await fetch(path, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
}

export function esc(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
}

/** Only allow http(s) and relative links from data files. */
export function safeUrl(url) {
  const s = String(url ?? '').trim();
  if (/^(https?:)?\/\//i.test(s) || /^[\w./#?=-]+$/.test(s)) return esc(s);
  return '#';
}

export const pad2 = (n) => String(n).padStart(2, '0');

export const isExternal = (url) => /^https?:\/\//i.test(String(url));
