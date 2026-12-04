/* 予定をまとめて追加:貼り付けた文面(JSON)を読んで、日ごとの予定に「足す」。今ある予定・日記などは変えない。
 * 文面の形:{ "app": "schedule-book-events", "workOff": ["YYYY-MM-DD"], "events": [{ "date", "title", "start", "end", "memo", "cat" }] }
 * 同じ日・同じタイトル・同じ開始時刻の予定がもうあれば足さない(2回貼っても二重にならない)。
 * "monthly": false の予定はマンスリーに出さず時間割だけに出す(hideInMonth)。
 * "was" に元の名前を書くと、同じ日・同じ開始時刻のその予定を新しい名前・メモに置き換える */
import { uid } from './date.js';

var DATE = /^\d{4}-\d{2}-\d{2}$/, TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export function parseBulk(text) {
  var data, out = { events: [], workOff: [], errors: [] };
  try { data = JSON.parse(String(text || '').trim()); } catch (e) { out.errors.push('文面を読めませんでした(用意された文面をそのまま貼ってください)'); return out; }
  if (!data || data.app !== 'schedule-book-events' || !Array.isArray(data.events)) { out.errors.push('予定をまとめて追加する文面ではありません'); return out; }
  (data.workOff || []).forEach(function (d) { if (DATE.test(d)) out.workOff.push(d); else out.errors.push('仕事なしの日付が読めません:' + d); });
  data.events.forEach(function (e, i) {
    var n = (i + 1) + '件目';
    if (!e || !DATE.test(e.date)) { out.errors.push(n + ':日付が読めません'); return; }
    if (!e.title || !String(e.title).trim()) { out.errors.push(n + ':タイトルがありません'); return; }
    if (!TIME.test(e.start) || !TIME.test(e.end)) { out.errors.push(n + '(' + e.title + '):時刻が読めません'); return; }
    out.events.push({ date: e.date, title: String(e.title).trim(), start: e.start, end: e.end, memo: String(e.memo || '').trim(), cat: e.cat || 'other', hideInMonth: e.monthly === false, was: e.was ? String(e.was).trim() : '' });
  });
  return out;
}

export function applyBulk(day, events, workOff) {
  var d = JSON.parse(JSON.stringify(day));
  d.events = d.events || [];
  events.forEach(function (e) {
    var same = d.events.filter(function (x) { return x.title === e.title && x.start === e.start; })[0];
    if (same && e.was) {
      /* 新しい名前の予定がもうあり、元の名前の予定も残っていたら(ダブり)、元のほうを消して1つにまとめる */
      d.events = d.events.filter(function (x) { return !(x !== same && x.title === e.was && x.start === e.start); });
      same.end = e.end; same.memo = e.memo; same.cat = e.cat; same.hideInMonth = !!e.hideInMonth;
      return;
    }
    if (same) { same.hideInMonth = !!e.hideInMonth; return; } /* もうあれば、マンスリーに出すかどうかだけ合わせる */
    var old = e.was && d.events.filter(function (x) { return x.title === e.was && x.start === e.start; })[0];
    if (old) { old.title = e.title; old.end = e.end; old.memo = e.memo; old.cat = e.cat; old.hideInMonth = !!e.hideInMonth; return; } /* "was" の名前の予定を新しい名前に置き換える */
    d.events.push({ id: uid(), title: e.title, cat: e.cat, allDay: false, start: e.start, end: e.end, memo: e.memo, tags: [], hideInMonth: !!e.hideInMonth });
  });
  if (workOff) d.workOff = true;
  return d;
}
