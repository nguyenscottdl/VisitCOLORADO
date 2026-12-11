// Image to ASCII rows in the CRT's greens

export const RAMP = ' .:-=+*#%@';

// Character grid for an image: at most 120 columns
export function fitSize(imgW, imgH, maxCols, cellAspect) {
  const cols = Math.max(1, Math.min(maxCols, 120));
  const rows = Math.max(1, Math.round(((cols * imgH) / imgW) * cellAspect));
  return { cols, rows };
}

const toneOf = (l) => (l < 1 / 3 ? 'dim' : l < 2 / 3 ? 'green' : 'bright');

// One no-wrap line of [glyph, tone] segments per pixel row
export function asciiRows({ width, height, data }) {
  const rows = [];
  for (let y = 0; y < height; y++) {
    const line = [];
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const l = ((0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255) * (data[i + 3] / 255);
      const c = RAMP[Math.min(9, Math.floor(l * 10))];
      const tone = toneOf(l);
      if (line.length && line.at(-1)[1] === tone) line.at(-1)[0] += c;
      else line.push([c, tone]);
    }
    line.nowrap = true;
    rows.push(line);
  }
  return rows;
}

// Loads an image and samples it into ASCII rows
export function loadPicture(url, maxCols, cellAspect, { timeout = 5000 } = {}) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const timer = setTimeout(() => {
      img.onload = img.onerror = null;
      img.src = '';
      reject(new Error('image timed out'));
    }, timeout);
    img.onload = () => {
      clearTimeout(timer);
      try {
        const { cols, rows } = fitSize(img.naturalWidth || 512, img.naturalHeight || 512, maxCols, cellAspect);
        const c = document.createElement('canvas');
        c.width = cols;
        c.height = rows;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.imageSmoothingEnabled = true;
        g.imageSmoothingQuality = 'high';
        g.drawImage(img, 0, 0, cols, rows);
        resolve(asciiRows(g.getImageData(0, 0, cols, rows)));
      } catch (e) {
        reject(e);
      }
    };
    img.onerror = () => {
      clearTimeout(timer);
      reject(new Error('cannot read image'));
    };
    img.src = url;
  });
}
