/* Colorado Springs — random page backdrop from Assets/Background/.
   Reads Assets/Background/manifest.json (a list of file names), else a server
   directory listing; with neither, springs.css falls back to background.jpg.
   The chosen URL is made absolute because the stylesheet that uses
   --bg-image lives in src/styles/, not next to the page. */

const BACKGROUND_DIR = 'Assets/Background/';
const IMAGE_EXT_RE = /\.(jpg|jpeg|png|webp|gif|avif)$/i;

async function loadBackgroundFiles() {
  try {
    const res = await fetch(BACKGROUND_DIR + 'manifest.json');
    if (res.ok) {
      const list = await res.json();
      if (Array.isArray(list) && list.length) return list;
    }
  } catch (e) {
    /* fall through to the directory listing */
  }

  try {
    const res = await fetch(BACKGROUND_DIR);
    if (res.ok) {
      const html = await res.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const names = [...doc.querySelectorAll('a')]
        .map((a) => a.getAttribute('href') || '')
        .filter((href) => IMAGE_EXT_RE.test(href))
        .map((href) => href.split('/').pop());
      if (names.length) return names;
    }
  } catch (e) {
    /* no listing: keep the stylesheet default */
  }

  return [];
}

export async function applyRandomBackground() {
  const files = await loadBackgroundFiles();
  if (files.length === 0) return;
  const chosen = files[Math.floor(Math.random() * files.length)];
  const url = new URL(BACKGROUND_DIR + chosen, document.baseURI).href;
  document.documentElement.style.setProperty('--bg-image', `url("${url}")`);
}
