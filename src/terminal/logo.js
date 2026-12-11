// JC Jenson logo: big half-block lettering and a compact version

const FONT = {
  J: ['####', '...#', '...#', '...#', '#..#', '#..#', '.##.'],
  C: ['.###', '#...', '#...', '#...', '#...', '#...', '.###'],
  e: ['....', '....', '.##.', '#..#', '####', '#...', '.###'],
  n: ['....', '....', '###.', '#..#', '#..#', '#..#', '#..#'],
  s: ['....', '....', '.###', '#...', '.##.', '...#', '###.'],
  o: ['....', '....', '.##.', '#..#', '#..#', '#..#', '.##.'],
};

const HALF = { '##': '█', '#.': '▀', '.#': '▄', '..': ' ' };

// Renders a word in half-blocks
function word(letters) {
  const px = FONT[letters[0]].map((_, y) => letters.split('').map((l) => FONT[l][y]).join('.'));
  px.unshift('.'.repeat(px[0].length)); // blank pixel row on top
  const out = [];
  for (let y = 0; y < px.length; y += 2) {
    out.push(px[y].split('').map((c, x) => HALF[c + px[y + 1][x]]).join(''));
  }
  return out;
}

const SPACE = 'IN SPAAAACE!!!!';

const jc = word('JC');
const jenson = word('Jenson');
const big = jc.map((row, i) => [
  [row, 'red'],
  ['  ', 'green'],
  [jenson[i], 'green'],
]);
const wide = jc[0].length + 2 + jenson[0].length;
big.push([
  [' '.repeat(wide - SPACE.length), 'grey'],
  [SPACE, 'grey'],
]);

export const LOGO_BIG = big;

export const LOGO_SMALL = [
  [
    ['JC', 'red'],
    [' Jenson', 'green'],
  ],
  [[SPACE, 'grey']],
];

// Big logo from 70 columns, compact below
export const pickLogo = (cols) => (cols >= 70 ? LOGO_BIG : LOGO_SMALL);
