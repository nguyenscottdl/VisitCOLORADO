// The slips drawn at the shrine: what each says, and what that means
export const FORTUNES = [
  ['大吉　春は必ず来る', 'Great blessing. Spring will come after all'],
  ['中吉　道は雪の下にある', 'Good blessing. The road is there, under the snow'],
  ['小吉　火を絶やすな', 'Small blessing. Do not let the fire die'],
  ['吉　待ち人は遅れて来る', 'Blessing. The one you wait for comes late'],
  ['末吉　今夜は早く休め', 'Blessing in time. Rest early tonight'],
  ['凶　鴉について行くな', 'Bad luck. Do not follow the ravens'],
  ['大凶　塔の声を聞くな', 'Very bad luck. Do not listen to the monolith'],
];
// each half of a slip by its English
export const HALVES = Object.fromEntries(FORTUNES.flatMap(([ja, en]) => { const [a, b] = [ja.split('　'), en.split('. ')]; return a.map((q, i) => [b[i].toLowerCase(), q]); }));
