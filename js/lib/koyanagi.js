import { toMin, hm2, parse, DOW } from './date.js';

/* 小柳イベント帳:イベントの日時を、その日の「配信予定」の予定(保存しない仮の予定)に変える */
export var SLOT_TYPES = [['tournament', '大会'], ['live', 'ライブ'], ['main', '本番'], ['scrim', 'スクリム'], ['announce', '告知']];
/* 時間を決めない種類(時間割では時間なしの予定として出す) */
export var NO_TIME_TYPES = ['scrim'];
/* 本番にあたる種類。出場決定のものはマンスリーのカレンダーにも出す */
export var MAIN_TYPES = ['tournament', 'live', 'main'];
export function slotTypeName(t) { var x = SLOT_TYPES.filter(function (o) { return o[0] === t; })[0]; return x ? x[1] : ''; }

export function koyanagiEventsFor(date, items) {
  var out = [];
  (Array.isArray(items) ? items : []).forEach(function (ev) {
    if (!ev) return;
    (ev.slots || []).forEach(function (sl) {
      if (!sl || sl.date !== date) return;
      var name = ev.name || '(名前なし)';
      var note = String(sl.note || '').trim(); /* 内容(例:LOLチーム発表) */
      var title = name + '(' + slotTypeName(sl.type) + (note ? '・' + note : '') + (sl.type === 'announce' && sl.channel ? '・' + sl.channel : '') + ')';
      var start = NO_TIME_TYPES.indexOf(sl.type) !== -1 ? null : sl.start || null; /* スクリムは時間なし */
      var end = start ? sl.end || null : null;
      var isMain = MAIN_TYPES.indexOf(sl.type) !== -1;
      if (start && !end) end = hm2(toMin(start) + (isMain ? 120 : 60));
      out.push({ id: 'ky:' + ev.id + ':' + sl.id, title: title, cat: 'stream', tags: ['tag-koyanagi'], allDay: !start,
        start: start, end: end, maybe: ev.status === 'maybe', kyMain: isMain && ev.status === 'confirmed', ky: { eventId: ev.id } });
    });
  });
  return out;
}

/* 一覧用:日付の早い順に並べる(日付のない/空のものは最後) */
export function sortKoyanagi(items) {
  function first(ev) { var ds = (ev.slots || []).map(function (s) { return s.date; }).filter(Boolean).sort(); return ds[0] || '9999-99-99'; }
  return (items || []).slice().sort(function (a, b) { return first(a) < first(b) ? -1 : first(a) > first(b) ? 1 : 0; });
}
export function slotText(sl) {
  var d = parse(sl.date);
  return (d.getMonth() + 1) + '/' + d.getDate() + '(' + DOW[d.getDay()] + ')' + (sl.start && NO_TIME_TYPES.indexOf(sl.type) === -1 ? ' ' + sl.start + (sl.end ? '〜' + sl.end : '〜') : '') + (String(sl.note || '').trim() ? ' ' + String(sl.note).trim() : '') + (sl.type === 'announce' && sl.channel ? ' ' + sl.channel : '');
}

/* マンスリーのカレンダーのマス用:出場決定の本番を先頭に。小柳のそれ以外(スクリム・告知・出場しそう)はマスには出さない(日付の一覧には出る) */
export function calendarEvents(evs) {
  var key = function (e) { return e.allDay ? -1 : toMin(e.start) || 0; };
  var main = evs.filter(function (e) { return e.ky && e.kyMain; }).sort(function (a, b) { return key(a) - key(b); });
  var rest = evs.filter(function (e) { return !e.ky; }).sort(function (a, b) { return key(a) - key(b); });
  return main.concat(rest);
}
