import { toMin, hm2, parse, DOW } from './date.js';

/* 小柳イベント帳:イベントの日時を、その日の「配信予定」の予定(保存しない仮の予定)に変える */
export var SLOT_TYPES = [['tournament', '大会'], ['scrim', 'スクリム'], ['announce', '告知']];
export function slotTypeName(t) { var x = SLOT_TYPES.filter(function (o) { return o[0] === t; })[0]; return x ? x[1] : ''; }

export function koyanagiEventsFor(date, items) {
  var out = [];
  (Array.isArray(items) ? items : []).forEach(function (ev) {
    if (!ev) return;
    (ev.slots || []).forEach(function (sl) {
      if (!sl || sl.date !== date) return;
      var name = ev.name || '(名前なし)';
      var title = name + '(' + slotTypeName(sl.type) + (sl.type === 'announce' && sl.channel ? '・' + sl.channel : '') + ')';
      var end = sl.end || null;
      if (sl.start && !end) end = hm2(toMin(sl.start) + (sl.type === 'tournament' ? 120 : 60));
      out.push({ id: 'ky:' + ev.id + ':' + sl.id, title: title, cat: 'stream', tags: ['tag-koyanagi'], allDay: !sl.start,
        start: sl.start || null, end: sl.start ? end : null, maybe: ev.status === 'maybe', ky: { eventId: ev.id } });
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
  return (d.getMonth() + 1) + '/' + d.getDate() + '(' + DOW[d.getDay()] + ')' + (sl.start ? ' ' + sl.start + (sl.end ? '〜' + sl.end : '〜') : '') + (sl.type === 'announce' && sl.channel ? ' ' + sl.channel : '');
}
