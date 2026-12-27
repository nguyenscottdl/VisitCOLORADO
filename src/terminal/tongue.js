// What the game tells you comes in Japanese the first time and turns into English; or it stays in Japanese, as you like it

import { inJapanese, PLACES, RUNES } from './placenames.js';
import { scrambled, settledBy } from './dots.js';
import { HALVES } from '../world/fortunes.js';

// whole phrases, as the game says them
const SAID = {
  'go outside': '外に出る',
  'open the door': '戸を開ける',
  'close the door': '戸を閉める',
  'go through to the lift': '昇降機へ進む',
  'fill the lamp': 'ランプに油を足す',
  'light the map': '地図を映す',
  'look at the map of the manor': '館の地図を見る',
  'look at the cave map': '洞窟の地図を見る',
  'load the map of the manor': '館の地図を読み込む',
  'load the cave map': '洞窟の地図を読み込む',
  'press the button': 'ボタンを押す',
  'pull the lever': 'レバーを引く',
  'the old mine lift': '坑道の古い昇降機',
  'the old lift': '古い昇降機',
  'its lever will not move yet': 'レバーはまだ動かない',
  'its chain is still winding': '鎖を巻き上げている',
  'step in': '乗り込む',
  'call the lift': 'エレベーターを呼ぶ',
  'ride up to the roof': '屋上へ上がる',
  'ride down to the hall': '玄関まで降りる',
  'press the button for the roof': '屋上のボタンを押す',
  'press the button for the hall': '一階のボタンを押す',
  'ride down the mine': '坑道へ降りる',
  'ride up to the manor': '館へ上がる',
  'ride down to the tunnel': '坑道へ降りる',
  'open the small door': 'くぐり戸を開ける',
  'go back out through the gate': '門の外へ戻る',
  'go back up to the hall': '大広間へ戻る',
  'open the iron door': '鉄の扉を開ける',
  'a trapdoor': '床の扉',
  'step off it': '扉の上からどく',
  'lift the trapdoor': '床の扉を上げる',
  'let the trapdoor down': '床の扉を下ろす',
  'the doors swing open': '扉が開いた',
  'the doors swing shut': '扉が閉じた',
  'the stove is shut': 'ストーブの扉は閉まっている',
  'add wood': '薪をくべる',
  catching: '火がつきはじめた',
  'burning low': '火が弱い',
  'too windy to light the fire': '風が強くて火がつかない',
  'light it again': 'もう一度火をつける',
  'add wood to the embers': '残り火に薪をくべる',
  'light the fire': '火をつける',
  'too windy here': 'ここは風が強すぎる',
  'windy, it may blow out': '風で消えるかもしれない',
  breezy: '少し風がある',
  sheltered: '風は当たらない',
  'only embers': '残り火だけ',
  '1 stick would wake them': '枝一本で燃えだす',
  'the fire is out': '火は消えている',
  'too windy for a fire': '焚き火には風が強すぎる',
  'find cover': '風よけを探そう',
  'build a fire': '焚き火をおこす',
  'rest until dusk': '日暮れまで休む',
  'rest until dawn': '夜明けまで休む',
  // lines across the view
  'the wind takes the candle': '風がろうそくを消した',
  'the lamp is dry': 'ランプの油が切れた',
  'no fire of yours here': 'ここでは火をおこせない',
  'no fire down here': '地下では火をおこせない',
  'cave map loaded': '洞窟の地図を読み込んだ',
  'manor map loaded': '館の地図を読み込んだ',
  'm opens it': 'Mキーで開く',
  'a meteor shower': '流星群',
  'the whole sky is falling': '空一面に星が降る',
  'the manor is being laid out': '館を準備しています',
  'you wake at dusk': '日暮れに目を覚ました',
  'you wake at dawn': '夜明けに目を覚ました',
  'you wake by a fire': '火のそばで目を覚ました',
  'it is too windy for a fire here. find a wall, a bank or trees': '風が強すぎる。壁か土手か木立の陰を探そう',
  'there is no room for a fire here': 'ここには火をおこす場所がない',
  'you are freezing. find a fire': '凍えている。火を探せ',
  'you are getting cold': '体が冷えてきた',
  'the wind blew it out': '風で火が消えた',
  copied: '写しました',
  // at the shrine, the bell and the drum
  'ring the bell': '鈴を鳴らす',
  'draw a fortune': 'おみくじを引く',
  'strike the temple bell': '鐘をつく',
  'beat the drum': '太鼓を打つ',
  ...HALVES,
  // the day's weather
  'clear skies': '快晴',
  'no wind': '無風',
  'broken cloud': '晴れ時々曇り',
  'covered skies': '曇り',
  'a storm building': '嵐が近い',
  'mist at dawn and dusk': '朝夕は霧',
  // the wheel from your wrist
  lights: '灯り',
  survival: '生存',
  map: '地図',
  lamp: 'ランプ',
  candle: 'ろうそく',
  fire: '焚き火',
  sticks: '枝',
  'light it here': 'ここでおこす',
  'put away': 'しまう',
  dry: '油切れ',
  // the compass
  n: '北', ne: '北東', e: '東', se: '南東', s: '南', sw: '南西', w: '西', nw: '北西',
  // the maps
  'valley survey': '谷の測量図',
  'cave survey': '洞窟の測量図',
  'manor survey': '館の測量図',
  you: '現在地',
  pod: '降下艇',
  'clock tower': '時計塔',
  lift: '昇降機',
  'lake house': '湖の家',
  lab: '研究所',
  'the stable': '厩',
  'great hall': '大広間',
  'throne room': '玉座の間',
  ballroom: '舞踏室',
  theatre: '劇場',
  'banquet hall': '宴の間',
  'ceremony room': '儀式の間',
  'long gallery': '長廊下',
  'trophy room': '狩りの間',
  cellar: '地下室',
  computers: '電算機',
  'hedge maze': '生垣の迷路',
  graveyard: '墓地',
  'rose garden': 'ばら園',
  'kitchen garden': '菜園',
  'palm house': '温室',
  lodge: '門番小屋',
  stable: '厩',
  'lift to the gate': '門への昇降機',
  'lift to the mine': '坑道への昇降機',
  // the menu while it waits
  paused: '一時停止',
  resume: '再開',
  mixer: '音量と画面',
  'back to orbit': '軌道へ戻る',
  'leave the singularity': '特異点を出る',
  'words: japanese, then english': '言葉：日本語のあと英語',
  'words: japanese': '言葉：日本語',
};
// a thing by its name
const THINGS = { 'oil lamp': 'ランプ', lamp: 'ランプ', candle: 'ろうそく', stove: 'ストーブの扉', radio: 'ラジオ', 'radio sets': '無線機', television: 'テレビ', lights: '明かり', light: '明かり', computer: '電算機', 'electric heater': '電気ストーブ', piano: 'ピアノ', organ: 'オルガン', kettle: 'やかん', shower: 'シャワー', tap: '蛇口', bath: '風呂の湯' };
const place = (name) => inJapanese(name) || inJapanese(`the ${name}`);
const ONE = '一二三四五六七八九十';
// phrases with a place, a thing or a number in them
const FORMS = [
  [/^press the button for floor (\d+)$/, (n) => `${n}階のボタンを押す`],
  [/^go into (.+)$/, (q) => place(q) && `${place(q)}に入る`],
  [/^go back into (.+)$/, (q) => place(q) && `${place(q)}に戻る`],
  [/^ride up to (.+)$/, (q) => (ENDS[q] ? `${ENDS[q]}へ上がる` : '')],
  [/^put out the (.+)$/, (q) => THINGS[q] && `${THINGS[q]}を消す`],
  [/^light the (.+)$/, (q) => THINGS[q] && `${THINGS[q]}をともす`],
  [/^turn off the (.+)$/, (q) => THINGS[q] && `${THINGS[q]}を消す`],
  [/^turn on the (.+)$/, (q) => THINGS[q] && `${THINGS[q]}をつける`],
  [/^open the (.+)$/, (q) => THINGS[q] && `${THINGS[q]}を開ける`],
  [/^close the (.+)$/, (q) => THINGS[q] && `${THINGS[q]}を閉める`],
  [/^play the (piano|organ)$/, (q) => `${THINGS[q]}を弾く`],
  [/^burns (\d+) min$/, (n) => `あと${n}分燃える`],
  [/^take (\d+) sticks?$/, (n) => `枝を${ONE[n - 1] ?? n}本拾う`],
  [/^(\d+) sticks? would light it$/, (n) => `枝が${ONE[n - 1] ?? n}本あれば火がつく`],
  [/^a fire takes (\d+) sticks?\. you have (\d+)$/, (n, m) => `焚き火には枝が${n}本いる。今は${m}本`],
  [/^you wake by the fire at (.+)$/, (q) => place(q) && `${place(q)}の火のそばで目を覚ました`],
  [/^needs (\d+) sticks?$/, (n) => `枝が${n}本いる`],
  [/^(\d+) of (\d+)$/, (n, m) => `${m}本中${n}本`],
  [/^(\d+) carried$/, (n) => `${n}本所持`],
  [/^oil (\d+)%$/, (n) => `油${n}%`],
  [/^day (\d+)$/, (n) => `${n}日目`],
  [/^room (.+)$/, (q) => place(`room ${q}`)],
];
const ENDS = { 'the lake house': '湖の家', 'the lab': '研究所', 'the manor’s stable': '館の厩', 'the stacks': '塔ヶ原' };

const one = (text) => {
  const q = text.toLowerCase().trim();
  if (SAID[q]) return SAID[q];
  for (const [form, say] of FORMS) {
    const m = q.match(form);
    if (m) return say(...m.slice(1)) || '';
  }
  return place(q);
};
// the Japanese for a line, its parts between dots, commas or slashes one by one; '' when any of them has none
export function translate(text) {
  const line = String(text);
  const whole = one(line);
  if (whole) return whole;
  for (const [cut, join] of [[' // ', ' // '], [' · ', '・'], [', ', '、']]) {
    if (!line.includes(cut)) continue;
    const parts = line.split(cut).map((q) => (/^copper 9$/i.test(q) ? q : translate(q)));
    return parts.every(Boolean) ? parts.join(join) : '';
  }
  return '';
}
// every character it can come to
export const WRITTEN = [...new Set([...Object.values(SAID), ...Object.values(THINGS), ...Object.values(ENDS), ...Object.values(PLACES), RUNES, ONE, 'に入る戻るへ上がるを消すともすつける開閉める弾くあと分燃える枝を本拾うあれば火がつく焚き火にはいる。今はの火のそばで目を覚ました中所持油日目が、・号室'].join(''))].filter((c) => c > '⺀').sort().join('');

// ms it stands in Japanese, and ms it takes to change over
export const TURN = { stands: 1500, swap: 200 };
const TICK = 45;
// the line ms after it first came: Japanese, odd characters, then English letter by letter
export function turning(japanese, english, ms, still = false) {
  if (still) return ms < TURN.stands ? japanese : english;
  if (ms < TURN.stands + TURN.swap) {
    const tick = Math.floor(ms / TICK);
    return [...japanese].map((c, i) => (c === ' ' || ms - TURN.stands < (0.7 * TURN.swap * i) / japanese.length ? c : RUNES[((tick + 5) * 31 + i * 17) % RUNES.length])).join('');
  }
  const t = ms - TURN.stands - TURN.swap;
  return t >= settledBy(english) ? english : scrambled(english, t, false, true);
}
export const turnedBy = (english) => TURN.stands + TURN.swap + settledBy(english);

// stays: 'english' or 'japanese' after the first time; told: the lines that have turned already; keep(line): one more has
export function createTongue({ stays = 'english', told = [], keep = () => {}, clock = () => performance.now(), still = false } = {}) {
  // numbers in a line do not make it a new one
  const key = (text) => String(text).toLowerCase().replace(/\d+/g, '#');
  let known = new Set([...told].map(key));
  const since = new Map();
  const tongue = {
    stays,
    // what stands on the page for an English line now
    text(english) {
      const japanese = translate(english);
      if (!japanese) return english;
      if (tongue.stays === 'japanese') return japanese;
      const k = key(english);
      if (known.has(k)) return english;
      const now = clock();
      if (!since.has(k)) since.set(k, now);
      const ms = now - since.get(k);
      if (ms >= turnedBy(english)) {
        since.delete(k);
        tongue.learn(english);
        return english;
      }
      return turning(japanese, english, ms, still);
    },
    // whether a line has turned already, and marking that it has
    knows: (english) => known.has(key(english)),
    learn(english) {
      const k = key(english);
      if (known.has(k)) return;
      known.add(k);
      keep(k);
    },
    // another player's lines
    know(lines) {
      known = new Set([...lines].map(key));
      since.clear();
    },
  };
  return tongue;
}
