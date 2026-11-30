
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
    { id: 'other', name: 'その他', color: '#BDB7B0', rule: 'any', allow: [] }
  ]
};
export var PALETTE = ['#8A93A3', '#B08A6A', '#ACAFD4', '#5A5FAA', '#6DB58A', '#EE9AC0', '#E8C55A', '#E07A7A', '#A48BD6', '#7EC8E8', '#BDB7B0', '#F0A86E'];
export function fillShopping(v) { v = v || {}; return { items: Array.isArray(v.items) ? v.items : [], history: Array.isArray(v.history) ? v.history : [] }; }
export function emptyDay(date) { return { date: date, events: [], tasks: [], actuals: [], wake: null, bed: null, note: '', workOff: null, steps: null }; }
export function fillSettings(s) {
  var d = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
  if (!s) return d;
  return {
    work: Object.assign(d.work, s.work || {}),
    goal: { weekday: Object.assign(d.goal.weekday, (s.goal || {}).weekday || {}), holiday: Object.assign(d.goal.holiday, (s.goal || {}).holiday || {}) },
    chores: Array.isArray(s.chores) ? s.chores : d.chores,
    cats: Array.isArray(s.cats) && s.cats.length ? s.cats : d.cats,
    tags: Array.isArray(s.tags) ? s.tags : d.tags,
    monthNotes: s.monthNotes && typeof s.monthNotes === 'object' ? s.monthNotes : {}
  };
}
