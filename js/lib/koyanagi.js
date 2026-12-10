import { toMin, hm2, parse, DOW } from './date.js';

/* 小柳イベント帳:イベントの日時を、その日の「配信予定」の予定(保存しない仮の予定)に変える */
export var SLOT_TYPES = [['tournament', '大会'], ['live', 'ライブ'], ['main', '本番'], ['serverjoin', '鯖参加'], ['server', '鯖オープン'], ['scrim', 'スクリム'], ['announce', '告知']];
/* 大型鯖:鯖オープン(鯖が開いている日。期間で入れる)と鯖参加(実際に参加する日)。終わりの時刻がなければ3時間。
 * マンスリーには出さず(イベント一覧にまとめる)、時間割とホームの今日の流れにだけ出す */
var SERVER_TYPES = ['server', 'serverjoin'];
/* 時間を決めない種類(時間割では時間なしの予定として出す) */
export var NO_TIME_TYPES = ['scrim'];
/* 本番にあたる種類。出場決定のものはマンスリーのカレンダーにも出す */
export var MAIN_TYPES = ['tournament', 'live', 'main'];
export function slotTypeName(t) { var x = SLOT_TYPES.filter(function (o) { return o[0] === t; })[0]; return x ? x[1] : ''; }

/* 日付の幅:endDate があり、開始日より後ならその期間の毎日。なければ1日だけ */
export function slotEnd(sl) { return sl.endDate && sl.endDate > sl.date ? sl.endDate : sl.date; }
export function slotOn(sl, date) { return !!sl && !!sl.date && sl.date <= date && date <= slotEnd(sl); }
export function koyanagiEventsFor(date, items) {
  var out = [];
  (Array.isArray(items) ? items : []).forEach(function (ev) {
    if (!ev) return;
    (ev.slots || []).forEach(function (sl) {
      if (!slotOn(sl, date)) return;
      var ranged = slotEnd(sl) !== sl.date;
      var name = ev.name || '(名前なし)';
      var note = String(sl.note || '').trim(); /* 内容(例:LOLチーム発表) */
      var title = name + '(' + slotTypeName(sl.type) + (note ? '・' + note : '') + (sl.type === 'announce' && sl.channel ? '・' + sl.channel : '') + ')';
      var start = NO_TIME_TYPES.indexOf(sl.type) !== -1 ? null : sl.start || null; /* スクリムは時間なし */
      var end = start ? sl.end || null : null;
      var isMain = MAIN_TYPES.indexOf(sl.type) !== -1;
      if (start && !end) end = hm2(toMin(start) + (SERVER_TYPES.indexOf(sl.type) !== -1 ? 180 : isMain ? 120 : 60));
      out.push({ id: 'ky:' + ev.id + ':' + sl.id + (ranged ? ':' + date : ''), title: title, cat: 'stream', tags: ['tag-koyanagi'], allDay: !start,
        start: start, end: end, maybe: ev.status === 'maybe', kyMain: isMain && ev.status === 'confirmed', kyServer: SERVER_TYPES.indexOf(sl.type) !== -1, ky: { eventId: ev.id } });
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
  var md = function (x) { var d = parse(x); return (d.getMonth() + 1) + '/' + d.getDate() + '(' + DOW[d.getDay()] + ')'; };
  return md(sl.date) + (slotEnd(sl) !== sl.date ? '〜' + md(slotEnd(sl)) : '') + (sl.start && NO_TIME_TYPES.indexOf(sl.type) === -1 ? ' ' + sl.start + (sl.end ? '〜' + sl.end : '〜') : '') + (String(sl.note || '').trim() ? ' ' + String(sl.note).trim() : '') + (sl.type === 'announce' && sl.channel ? ' ' + sl.channel : '');
}

/* マンスリーのカレンダーのマス用:出場決定の本番を先頭に。小柳のそれ以外(スクリム・告知・出場しそう)はマスには出さない(日付の一覧には出る) */
export function calendarEvents(evs) {
  var key = function (e) { return e.allDay ? -1 : toMin(e.start) || 0; };
  var main = evs.filter(function (e) { return e.ky && e.kyMain; }).sort(function (a, b) { return key(a) - key(b); });
  var rest = evs.filter(function (e) { return !e.ky; }).sort(function (a, b) { return key(a) - key(b); });
  return main.concat(rest);
}
