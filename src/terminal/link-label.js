// Gold text in the game's top right corner: offline, or connected to the server

export function labelText(s) {
  if (s.status === 'connected' && s.server) return `connected to ${s.server.name}`;
  if (s.status === 'connecting') return 'connecting…';
  return 'offline';
}

// Puts the label into parent and keeps it current
export function mountLinkLabel(parent, link) {
  const el = document.createElement('p');
  el.className = 'term-game__link mono';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  parent.append(el);
  const off = link.subscribe((s) => {
    el.textContent = labelText(s);
    el.dataset.state = s.status;
  });
  return {
    el,
    dispose() {
      off();
      el.remove();
    },
  };
}
