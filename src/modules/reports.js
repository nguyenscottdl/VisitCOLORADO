/* Conditions & my trip log panel. Live conditions nearby and the official
   sources first; then a private log of the visitor's own trips on this
   route, kept only in this browser (hikes.js). */

import { esc, safeUrl, isExternal } from './util.js';
import { CONDITIONS, GEAR, condLabel, gearLabel, canStore, reportsFor, addReport, removeReport, restoreReport } from './hikes.js';

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const fmtDay = (iso) => {
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
};
const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);

function linkPill(l) {
  const ext = isExternal(l.url);
  return `<a class="pill pill--sm" href="${safeUrl(l.url)}"${ext ? ' target="_blank" rel="noopener"' : ''}>${esc(l.label)} <span class="arrow" aria-hidden="true">↗</span></a>`;
}

/**
 * @param {HTMLElement} el panel to fill
 * @param {object} t tours.json entry
 * @param {{nowText: () => string}} o
 */
export function mountReports(el, t, o) {
  const id = t.id;
  const ok = canStore();
  let undo = null; // { rec, timer }

  el.innerHTML = `
    <div class="reports">
      <section class="reports__now" aria-labelledby="repNow">
        <h3 id="repNow">Conditions now</h3>
        <p class="reports__live mono" data-now>${esc(o.nowText())}</p>
        <p class="reports__hint">Snow, closures and fire restrictions change fast. Check the land manager before you go:</p>
        <div class="case__links">${(t.links || []).map(linkPill).join('')}</div>
      </section>

      <section class="reports__log" aria-labelledby="repLog">
        <h3 id="repLog">Log a trip</h3>
        ${
          ok
            ? `<form class="log" novalidate>
          <label class="log__field"><span class="mono">Date</span><input type="date" name="date" value="${today()}" max="${today()}" required></label>
          <fieldset class="log__set"><legend class="mono">Trail conditions</legend>
            ${CONDITIONS.map(([v, l]) => `<label class="tick"><input type="radio" name="cond" value="${v}"><span>${l}</span></label>`).join('')}
          </fieldset>
          <fieldset class="log__set"><legend class="mono">Gear that helped</legend>
            ${GEAR.map(([v, l]) => `<label class="tick"><input type="checkbox" name="gear" value="${v}"><span>${l}</span></label>`).join('')}
          </fieldset>
          <fieldset class="log__set"><legend class="mono">My rating</legend>
            ${[1, 2, 3, 4, 5]
              .map((n) => `<label class="tick"><input type="radio" name="rating" value="${n}"><span>${n} <span aria-hidden="true">★</span><span class="sr-only">of 5</span></span></label>`)
              .join('')}
          </fieldset>
          <label class="log__field"><span class="mono">Notes <span class="log__count" data-count>0 / 1000</span></span>
            <textarea name="notes" rows="3" maxlength="1000" placeholder="Snow line, water crossings, crowds, what you'd do differently…"></textarea></label>
          <div class="log__actions">
            <button class="pill pill--dark" type="submit">Save to this device</button>
            <p class="log__status mono" role="status"></p>
          </div>
        </form>`
            : `<p class="reports__off">This browser is blocking storage for this site, so trip logs can't be saved here.</p>`
        }
      </section>

      <section class="reports__mine" aria-labelledby="repMine">
        <h3 id="repMine" tabindex="-1">My trips here</h3>
        <ol class="trips" data-trips></ol>
        <p class="reports__undo mono" role="status" data-undo></p>
        <p class="reports__private mono">Stored only on this device, never sent anywhere. Clearing this site's data deletes it.</p>
      </section>
    </div>`;

  const list = el.querySelector('[data-trips]');
  const undoEl = el.querySelector('[data-undo]');

  function renderList() {
    const rs = reportsFor(id);
    list.innerHTML = rs.length
      ? rs
          .map(
            (r) => `<li class="trip">
          <p class="trip__head"><span class="trip__date">${esc(fmtDay(r.date))}</span>${
            r.cond ? ` <span class="trip__cond mono">${esc(condLabel(r.cond))}</span>` : ''
          }${r.rating ? ` <span class="trip__stars" aria-label="${r.rating} of 5">${stars(r.rating)}</span>` : ''}</p>
          ${r.gear?.length ? `<p class="trip__gear mono">${r.gear.map((g) => esc(gearLabel(g))).join(' · ')}</p>` : ''}
          ${r.notes ? `<p class="trip__notes">${esc(r.notes)}</p>` : ''}
          <button class="pill pill--sm" type="button" data-del="${esc(r.id)}" aria-label="Delete the trip on ${esc(fmtDay(r.date))}">Delete</button>
        </li>`,
          )
          .join('')
      : `<li class="trips__empty">No trips logged here yet.</li>`;
  }

  const form = el.querySelector('form');
  form?.addEventListener('input', (e) => {
    if (e.target.name === 'notes') el.querySelector('[data-count]').textContent = `${e.target.value.length} / 1000`;
  });
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const status = form.querySelector('.log__status');
    const date = String(fd.get('date') || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today()) {
      status.textContent = 'Pick the date of your trip (today or earlier).';
      form.elements.date.focus();
      return;
    }
    const rec = addReport(id, {
      date,
      cond: fd.get('cond') || '',
      gear: fd.getAll('gear'),
      rating: fd.get('rating') || 0,
      notes: String(fd.get('notes') || '').trim(),
    });
    if (!rec) {
      status.textContent = 'Could not save: this browser refused the storage.';
      return;
    }
    form.reset();
    form.elements.date.value = today();
    el.querySelector('[data-count]').textContent = '0 / 1000';
    status.textContent = `Saved your trip on ${fmtDay(date)}.`;
    renderList();
  });

  list.addEventListener('click', (e) => {
    const b = e.target.closest('[data-del]');
    if (!b) return;
    const rec = removeReport(id, b.dataset.del);
    if (!rec) return;
    clearTimeout(undo?.timer);
    undoEl.innerHTML = `Deleted the trip on ${esc(fmtDay(rec.date))}. <button class="pill pill--sm" type="button" data-restore>Undo</button>`;
    undo = {
      rec,
      timer: setTimeout(() => {
        const had = undoEl.contains(document.activeElement);
        undo = null;
        undoEl.textContent = '';
        if (had) (list.querySelector('[data-del]') || el.querySelector('#repMine'))?.focus();
      }, 10000),
    };
    renderList();
    undoEl.querySelector('[data-restore]').focus();
  });
  undoEl.addEventListener('click', (e) => {
    if (!e.target.closest('[data-restore]') || !undo) return;
    clearTimeout(undo.timer);
    const rid = undo.rec.id;
    restoreReport(id, undo.rec);
    undo = null;
    undoEl.textContent = 'Restored.';
    renderList();
    // the Undo button is gone: focus the trip it brought back
    list.querySelector(`[data-del="${CSS.escape(rid)}"]`)?.focus();
  });

  const onHikes = (e) => (e.detail?.remote || e.detail?.id === id) && renderList();
  document.addEventListener('rm:hikes', onHikes);
  renderList();

  return {
    refreshNow() {
      const p = el.querySelector('[data-now]');
      if (p) p.textContent = o.nowText();
    },
    destroy() {
      clearTimeout(undo?.timer);
      document.removeEventListener('rm:hikes', onHikes);
    },
  };
}
