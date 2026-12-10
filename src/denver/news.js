/* BLK-04 · News: a hand-written list of Denver stories, each with its source
   (Assets/Data/denver-news.json, the same shape as the main site's news.json).
   Same accordion markup and classes as the main page, so its styles apply. */

import { fetchJSON, esc, safeUrl } from '../modules/util.js';
import { observe } from '../modules/reveal.js';

function formatDate(iso) {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return esc(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
}

export async function initNews() {
  const list = document.getElementById('dnNewsList');
  if (!list) return;
  let items;
  try {
    items = await fetchJSON('Assets/Data/denver-news.json');
  } catch (err) {
    list.innerHTML = `<li class="news__item"><p class="dn-muted">The news did not load: ${esc(err.message)}</p></li>`;
    return;
  }
  if (!items.length) {
    list.innerHTML = '<li class="news__item"><p class="dn-muted">No stories yet. Check back soon.</p></li>';
    return;
  }

  items.sort((a, b) => String(b.posted).localeCompare(String(a.posted)));
  list.innerHTML = items
    .map((n, i) => {
      const id = `dn-news-${esc(n.id || i)}`;
      return `
      <li class="news__item" data-reveal style="--d:${i % 5}">
        <h3 class="news__head">
          <button class="news__toggle" type="button" aria-expanded="false" aria-controls="${id}">
            <span class="news__date mono"><time datetime="${esc(n.posted)}">${formatDate(n.posted)}</time></span>
            <span class="news__tag mono">${esc(n.tag)}</span>
            <span class="news__title">${esc(n.title)}</span>
            <span class="news__plus" aria-hidden="true">+</span>
          </button>
        </h3>
        <div class="news__body" id="${id}" role="region" aria-label="${esc(n.title)}" inert>
          <div class="news__inner">
            <div class="news__content">
              ${(n.body || []).map((p) => `<p>${esc(p)}</p>`).join('')}
              ${n.source ? `<a class="pill pill--sm news__source" href="${safeUrl(n.source.url)}" target="_blank" rel="noopener noreferrer">Read it at ${esc(n.source.label)} <span class="arrow" aria-hidden="true">↗</span></a>` : ''}
            </div>
          </div>
        </div>
      </li>`;
    })
    .join('');
  list.querySelectorAll('[data-reveal]').forEach(observe);

  list.addEventListener('click', (e) => {
    const btn = e.target.closest('.news__toggle');
    if (!btn) return;
    const item = btn.closest('.news__item');
    const body = item.querySelector('.news__body');
    const open = !item.classList.contains('is-open');
    item.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
    body.inert = !open;
  });
}
