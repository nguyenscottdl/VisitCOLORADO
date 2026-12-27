// The small music note at the top right of the Tab view while an event song plays; O unfolds it into the song's name and who made it

export function createSongNote(doc) {
  const el = doc.createElement('div');
  el.className = 'term-song mono';
  el.hidden = true;
  el.innerHTML = '<div class="term-song__what"><b></b><small></small></div><svg viewBox="0 0 24 24"><path class="term-song__stem" d="M9 17.5V5.6l10-2.1v11.9M9 8.9l10-2.1"/><path d="M9 17.6a2.9 2.3 -18 1 1-5.8.6 2.9 2.3 -18 0 1 5.8-.6zM19 15.5a2.9 2.3 -18 1 1-5.8.6 2.9 2.3 -18 0 1 5.8-.6z"/></svg>';
  const [name, by] = [el.querySelector('b'), el.querySelector('small')];
  let shown = null;
  return {
    el,
    // the song to tell of, or null
    update(song) {
      if (song === shown) return;
      shown = song;
      el.hidden = !song;
      el.classList.remove('is-open');
      if (song) ((name.textContent = song.name), (by.textContent = song.by));
    },
    // unfolds or folds it; what it says, or '' when there is nothing to tell
    tell() {
      if (!shown) return '';
      return el.classList.toggle('is-open') ? `${shown.name} by ${shown.by}` : '';
    },
  };
}
