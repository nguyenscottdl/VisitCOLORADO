// The Japanese the valley is written in: what its signs say, and the sheet of characters they are printed from

// what each place is called on its signs
export const NAMES = { camp: '高霜野営場', row: '灯籠横丁', hall: '寄合所', 'to-lake': '静水湖', 'to-lab': '第九研究所', 'to-gate': '鴉館', 'to-stacks': '塔ヶ原', town: '黒野町', chapel: '嶺雪寺', lab: '第九研究所', store: '北線ストア', fuel: '半道給油所', motel: '雪見旅館', radio: '半道放送局', mine: '坑口', shrine: '山神社' };
// everything else that is written somewhere
export const WORDS = [
  // shops and houses
  '黒野製パン', '黒野郵便局', '黒野診療所', '黒野公民館', '黒野警察', '警察', '北線', '酒', '米', '塩', '薬', '食堂', '定食', '喫茶', '理容', '湯', '湯治', '旅館', '民宿', '雪見', '営業中', '準備中', '本日休業', '商い中', '寄合所', '工房', '鉄工所', '自動車整備', '燃料店', '車庫', '倉', '空室', '満室', '受付', '御休処', '売店', '電話', '公衆電話', '郵便', '〒', '♨', '消防', '消防団', '先に行く', '次の列車は春', '灯籠横丁で待つ', '積雪のため', '全列車運休', '当分の間 運休', '鴉印石鹸', '黒野味噌', '霜露サイダー', '火の用心', '消火栓', '回覧板', '掲示板', '配給所', '配給', '名簿',
  // what a petrol station and a konbini put on their walls
  'レギュラー', 'ハイオク', '軽油', '灯油', '火気厳禁', '洗車', '給油所', '石油', '満タン', '二十四時間', '弁当', 'おでん', '中華まん', '雑誌', '新聞', '氷', 'たばこ', 'お酒', '自動', '押', '引', '入口', '出口', '冷たい', 'つめたい', 'あたたかい',
  // the road
  '展望台', '病棟', '第一', '第二', '霊山', '山門', '本堂', '鐘楼', '止まれ', '徐行', '落石注意', '除雪車', '凍結注意', 'すべりやすい', '冬期通行止', '通行止', '工事中', '熊出没注意', '注意', '危険', '立入禁止', '停留所', 'バス', '黒野', '黒野町', '峠', '橋', '半道橋', '国道', '道道', '左', '右', '方面', '町役場', '避難所',
  // the shrine and the temple
  '奉納', '御神灯', '献灯', '嶺雪寺', '南無', '雪', '鎮魂', '祭', '福', '大吉', '吉', '凶', '御札', '家内安全', '無', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '百', '千', '円', '月', '日', '年', '昭和', '平成',
  // the town round the park
  '塔ヶ原中央公園', '塔ヶ原銀座', '商店街', '歳末大売出し', '北星電機', '黒野麦酒', '塔ヶ原ホテル', '交番', '地下鉄', '駅', '公園案内図', '遊泳禁止', '雪像', '第三十八回', '雪まつり', '大売出し', '封鎖中', '自衛', '検問所', '立入制限区域', '臨時休業', '歩行者専用', '横断歩道', '押ボタン式', '夜間点滅', '管理人室', '掲示', '集会所', '郵便受', '屋上', '階', '号室', '空き室', '非常階段', '粗大ごみ', '資源ごみ', '自転車置場', '開拓記念', '冬期閉鎖', '地下鉄 塔ヶ原駅', '歳末', '銀座',
  // the apartment house
  '塔ヶ原ハイツ', '佐藤', '高橋', '工藤', '鈴木', '伊藤', '田中', '吉田', '渡辺', '小林', '中村', '加藤', '山本', '阿部', '三浦', '木村', '佐々木', 'お知らせ', '断水', '回覧', '雪かき', '避難', '巡回中', '駐輪場', '機械室', '電気室', '物置', '発電機', '北の空', '荷物', '故障',
  // the lab, the mine and the lifts
  '第九研究所', '研究所', '標本室', '冷凍室', '培養室', '除染室', '除染中', '汚染区域', '清浄区域', '隔離扉', '非常口', '非常停止', '昇降機', '定員', '名', '高圧電気', '放射線', '防護服着用', '関係者以外立入禁止', '坑口', '立坑', '坑内', '安全第一', '上', '下', '開', '閉', '電源', '病院', '救急', '放送局', '放送中', '録音中', '発電機室',
  // towers and their neon
  '塔ヶ原', '団地', '号棟', '市場', '酒場', '麺', 'ラーメン', 'そば', 'うどん', '電気', '質', '歯科', '不動産', '麻雀', '貸間', '横丁', '灯籠', '提灯',
  '黒野銀行', '時計店', '靴', '洗濯', '青果', 'パン', '茶', '書店', '地図', '精肉', '薬局', '玩具', '塔ヶ原荘', '図書館', '楽器', 'レコード', '自転車', '生花', '医院', '会計', '塾', '居酒屋', '寿司', '二階', '三階', '貸室',
  // inside the houses
  '番茶', '醤油', '味噌', '缶詰', '野菜', '石鹸', '歯磨', '御用', '日本酒', '牛乳', '珈琲', '時刻表', '料金', '客室', '湯沸', '禁煙', '静粛', '土足厳禁', '忘れ物', '予報', '周波数', '診察', '処方', '休診', '工具', '部品', '在庫', '帳', '記録', '極秘', '観測',
  // the village shrine, the stones by the road, the snow huts and the ice
  '黒野神社', '稲荷', '祈', '春', '光', '清水', 'おみくじ', '神', '道祖神', '庚申', '馬頭観世音', '水神様', 'わかさぎ', '氷上釣', '貸竿', '氷厚', '梵鐘', '迎春', '賀正', '謹賀新年', '大太鼓', '蔵',
  // the fire tower, the railway, and what is painted on old tin
  '火の用心', '黒野消防団', '火の見櫓', '防災', '防火水槽', '消火', '砂箱', '無人市', '大根', '人参', '馬鈴薯', '黒野駅', 'くろの', 'しずみ', 'とうがはら', 'KURONO SHIZUMI TOGAHARA', '静水', '待合室', '出札', '改札口', '運賃表', '駅長室', '上り', '下り', '発車', '行', 'のりば', '踏切注意', 'とまれ', '普通', 'ワンマン', '運休', '積雪のため', '当分の間', '列車', '黒野線', '伝言板', '鴉印石鹸', '霜露サイダー', '黒野味噌', '小児', '通票', '閉塞', '分', '時',
  // the bath house
  'ゆ', '雪見湯', '男', '女', '大人', '子供', '四百円', '百円', '番台',
  // the map of the island, and what hangs on the walls of the houses
  '北海道', '札幌', '函館', '旭川', '釧路', '網走', '稚内', '帯広', '根室', '十二月', '避難経路', '本日のおすすめ', 'あんぱん', '焼きたて', '雪まつり', '冬まつり', '年賀状', '貯金の日', '貯金', '現金自動支払機', '保険', '荷物', '手洗い', '福祉課', '水道課', '観光課', '住民課', '税務課', '建設課', '読書', '福寿', '山水', '星の列車', '冬の湖', '和敬清寂', '無一物', '湖の宿', '深夜放送', '灯油あり', '事務所', '寒灯', '冬服', '雪月花',
  // on the road and what drives there
  '最高速度', '駐車', '軽', '貨物', '運送', '黒野運送', '除雪', '救急車', '霊柩', '黒野観光', '回送', '本線', '半道', '塔ヶ原行',
  '0123456789', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'km．，・ー－（）％：→←↑',
];
// each character once, in the order they stand on the sheet
export const CHARS = [...new Set([...Object.values(NAMES), ...WORDS].join(''))].sort();
export const CELL = 96;
export const COLS = Math.ceil(Math.sqrt(CHARS.length));
export const ROWS = Math.ceil(CHARS.length / COLS);
const AT = new Map(CHARS.map((c, i) => [c, i]));
export const written = (text) => [...text].every((c) => c === ' ' || AT.has(c));

// how much room a character takes along a line, of its own height; standing in a column all take one
const wide = (c) => (c === ' ' ? 0.4 : /[0-9A-Zkm．，・：]/.test(c) ? 0.6 : 1);
export const lengthOf = (text, down = false) => [...text].reduce((s, c) => s + (down ? 1 : wide(c)), 0);
// where a character is on the sheet, [u0, v0, u1, v1] from its lower left
export function cellOf(c) {
  const i = AT.get(c);
  if (i === undefined) throw new Error(`no ${c} on the sheet`);
  const [x, y] = [i % COLS, Math.floor(i / COLS)];
  const e = 0.5 / CELL;
  return [(x + e) / COLS, 1 - (y + 1 - e) / ROWS, (x + 1 - e) / COLS, 1 - (y + e) / ROWS];
}

// writes text on the face z = 0 of the frame, centred at [x, y], each character size metres high; down: in a column; brush: in the old hand; room: the longest it may be
export function write(f, text, [x, y, z = 0.004], size, { down = false, brush = false, tone = 0.08, gap = 1.04, room = Infinity, lit = false } = {}) {
  const long = lengthOf(text, down) * gap * size;
  const k = Math.min(1, room / long);
  const s = size * k;
  let at = (-long * k) / 2;
  for (const c of text) {
    const w = (down ? 1 : wide(c)) * gap * s;
    if (c !== ' ') {
      const [px, py] = down ? [x, y - at - w / 2] : [x + at + w / 2, y];
      // a long vowel stands up in a column
      f.stamp(`glow:${lit ? 'lit' : ''}${brush ? 'brush' : 'ink'}`, [px - s / 2, py - s / 2, px + s / 2, py + s / 2], z, cellOf(c), tone, down && /[ー－→]/.test(c));
    }
    at += w;
  }
  return long * k;
}
