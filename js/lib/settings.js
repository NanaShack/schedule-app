
/* ---------- 初期設定 ---------- */
export var DEFAULT_SETTINGS = {
  work: { days: [1, 2, 3, 4, 5], start: '09:00', end: '18:00', skipHoliday: true },
  goal: { weekday: { bed: '23:00', wake: '06:30' }, holiday: { bed: '00:00', wake: '08:00' } },
  chores: [
    { name: '洗濯', min: 45 }, { name: '掃除機', min: 20 }, { name: '料理', min: 40 }, { name: '皿洗い', min: 15 }, { name: 'ゴミ出し', min: 5 },
    { name: '風呂掃除', min: 20 }, { name: 'トイレ掃除', min: 10 }, { name: '買い物', min: 60 }, { name: '布団干し', min: 10 }, { name: 'アイロン', min: 30 }
  ],
  tags: [{ id: 'tag-koyanagi', name: '小柳', color: '#5A5FAA' }],
  cats: [
    { id: 'work', name: '仕事', color: '#8A93A3', rule: 'pick', allow: ['work'] },
    { id: 'house', name: '家事', color: '#B08A6A', rule: 'pick', allow: ['house'] },
    { id: 'stream', name: '配信予定', color: '#ACAFD4', rule: 'always', allow: [] },
    { id: 'outing', name: 'お出かけ', color: '#E8C55A', rule: 'none', allow: [] },
    { id: 'koyanagi', name: '小柳ロウ関係', color: '#5A5FAA', parent: 'outing' },
    { id: 'yamaga', name: '松本山雅関係', color: '#6DB58A', parent: 'outing' },
    { id: 'idol', name: 'アイドル関係', color: '#EE9AC0', parent: 'outing' },
    { id: 'outing-other', name: 'その他のお出かけ', color: '#E8C55A', parent: 'outing' },
    { id: 'errand', name: '用事', color: '#E07A7A', rule: 'none', allow: [] },
    { id: 'study', name: '勉強', color: '#A48BD6', rule: 'none', allow: [] },
    { id: 'other', name: 'その他', color: '#BDB7B0', rule: 'any', allow: [] },
    { id: 'commute', name: '通勤', color: '#7EC8E8', rule: 'none', allow: [] },
    { id: 'life', name: '生活', color: '#F0A86E', rule: 'any', allow: [] }
  ],
  commute: { car: { go: 40, back: 40 }, train: { go: 60, back: 60 }, default: 'car' },
  routines: { weekday: [], holiday: [] },
  links: [
    { name: 'boki3', url: 'https://nanashack.github.io/boki3/' },
    { name: 'hondana', url: 'https://nanashack.github.io/hondana/' },
    { name: 'study-notes', url: 'https://nanashack.github.io/study-notes/' }
  ],
  autoTodos: { weight: true, steps: true, wake: true, bed: true },
  suggestLast: {},
  bookIncludeDone: false,
  dailyTasks: [{ id: 'dinner', title: '夕飯', min: 30, cat: 'life' }],
  commuteAnalysis: { arriveBy: '08:30', ratio: 0.9 },
  wishes: [
    { id: 'w-walk', name: '散歩', min: 20, kind: 'move', phoneFree: true, prompt: '20分散歩に行きませんか' },
    { id: 'w-stretch', name: 'ストレッチ', min: 10, kind: 'move', phoneFree: true, prompt: 'ストレッチしませんか' }
  ]
};
export var PALETTE = ['#8A93A3', '#B08A6A', '#ACAFD4', '#5A5FAA', '#6DB58A', '#EE9AC0', '#E8C55A', '#E07A7A', '#A48BD6', '#7EC8E8', '#BDB7B0', '#F0A86E'];
export function fillShopping(v) { v = v || {}; return { items: Array.isArray(v.items) ? v.items : [], history: Array.isArray(v.history) ? v.history : [] }; }
export function emptyDay(date) { return { date: date, events: [], tasks: [], actuals: [], wake: null, bed: null, note: '', workOff: null, steps: null }; }
function ensureById(list, defs) {
  var out = list.slice();
  defs.forEach(function (def) { if (!out.some(function (x) { return x && x.id === def.id; })) out.push(JSON.parse(JSON.stringify(def))); });
  return out;
}
function obj(v) { return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }
export function fillSettings(s) {
  var d = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
  var req = function (id) { return DEFAULT_SETTINGS.cats.filter(function (c) { return c.id === id; })[0]; };
  var reqCats = [req('commute'), req('life')];
  var reqTags = DEFAULT_SETTINGS.tags;
  if (!s) return d;
  var cm = obj(s.commute), rt = obj(s.routines), at = obj(s.autoTodos);
  return {
    work: Object.assign(d.work, s.work || {}),
    goal: { weekday: Object.assign(d.goal.weekday, (s.goal || {}).weekday || {}), holiday: Object.assign(d.goal.holiday, (s.goal || {}).holiday || {}) },
    chores: Array.isArray(s.chores) ? s.chores : d.chores,
    cats: ensureById(Array.isArray(s.cats) && s.cats.length ? s.cats : d.cats, reqCats),
    tags: ensureById(Array.isArray(s.tags) ? s.tags : d.tags, reqTags),
    monthNotes: s.monthNotes && typeof s.monthNotes === 'object' ? s.monthNotes : {},
    commute: {
      car: Object.assign(d.commute.car, obj(cm.car)),
      train: Object.assign(d.commute.train, obj(cm.train)),
      default: cm.default === 'train' || cm.default === 'car' ? cm.default : d.commute.default
    },
    routines: { weekday: Array.isArray(rt.weekday) ? rt.weekday : [], holiday: Array.isArray(rt.holiday) ? rt.holiday : [] },
    links: Array.isArray(s.links) ? s.links : d.links,
    autoTodos: Object.assign(d.autoTodos, at),
    suggestLast: obj(s.suggestLast),
    bookIncludeDone: typeof s.bookIncludeDone === 'boolean' ? s.bookIncludeDone : false,
    dailyTasks: Array.isArray(s.dailyTasks) ? s.dailyTasks : d.dailyTasks,
    commuteAnalysis: Object.assign(d.commuteAnalysis, obj(s.commuteAnalysis)),
    wishes: Array.isArray(s.wishes) ? s.wishes : d.wishes
  };
}
