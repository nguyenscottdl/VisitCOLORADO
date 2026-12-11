// Flat screen: the text canvas shown as is (no WebGL or no Three.js)

// Shows the text canvas in place of the GL canvas
export function showFlat(canvas, source) {
  canvas.hidden = true;
  source.classList.add('term__flat');
  if (!source.isConnected) canvas.after(source);
  canvas.parentElement?.classList.add('is-flat');
}

// Undoes showFlat
export function hideFlat(canvas, source) {
  if (!source.classList.contains('term__flat')) return;
  source.classList.remove('term__flat');
  source.remove();
  canvas.hidden = false;
  canvas.parentElement?.classList.remove('is-flat');
}

// Flat screen with the same API as createCrt
export function createFlat(canvas, source) {
  showFlat(canvas, source);
  return {
    mode: 'flat',
    power: 1,
    update() {},
    resize() {},
    draw() {},
    destroy() {
      hideFlat(canvas, source);
    },
  };
}
