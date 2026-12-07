import { parse, toMin, isHoliday, isNatHoliday, addDays } from './date.js';
import { emptyDay } from './settings.js';
import { canOverlap } from './cats.js';

/* ---------- 計算 ---------- */
export function getDay(days, date) { return days[date] || emptyDay(date); }
export function workApplies(settings, day) {
  if (day.workOff === true) return false;
  if (day.workOff === false) return true;
  var d = parse(day.date).getDay();
  if (settings.work.days.indexOf(d) === -1) return false;
  if (settings.work.skipHoliday && isNatHoliday(day.date)) return false;
  return true;
}
export function commuteMode(settings, day) {
  if (day.commute === 'car' || day.commute === 'train') return day.commute;
  return settings.commute && settings.commute.default === 'train' ? 'train' : 'car';
}
function validMin(t) { return typeof t === 'string' && /^\d{1,2}:\d{2}$/.test(t); }
// 通勤の2通り:車で往復/行きは電車・帰りは徒歩(保存のキーは car / train のまま)
export var COMMUTE_LABELS = {
  car: { name: '車', go: '車', back: '車' },
  train: { name: '電車・徒歩', go: '電車', back: '徒歩' }
};
export function planItems(settings, day) {
  var items = [];
  var works = workApplies(settings, day);
  if (works) {
    var ws = toMin(settings.work.start), we = toMin(settings.work.end);
    items.push({ key: 'work', src: 'work', title: '仕事', cat: 'work', start: ws, end: we });
    var mode = commuteMode(settings, day), lb = COMMUTE_LABELS[mode];
    var cm = (settings.commute && settings.commute[mode]) || {};
    var go = +cm.go || 0, back = +cm.back || 0;
    if (go > 0) items.push({ key: 'c:go', src: 'commute', title: '通勤(行き・' + lb.go + ')', cat: 'commute', start: ws - go, end: ws });
    if (back > 0) items.push({ key: 'c:back', src: 'commute', title: '通勤(帰り・' + lb.back + ')', cat: 'commute', start: we, end: we + back });
  }
  var rt = settings.routines || {};
  var ov = day.routine || {};
  ((works ? rt.weekday : rt.holiday) || []).forEach(function (r) {
    if (!r || !r.id) return;
    var o = ov[r.id] || {};
    if (o.off) return;
    var st = o.start || r.start;
    if (!validMin(st)) return;
    var mn = +(o.min || r.min) || 30;
    items.push({ key: 'r:' + r.id, src: 'routine', id: r.id, title: r.title || '', cat: r.cat || 'life', start: toMin(st), end: toMin(st) + mn });
  });
  day.events.forEach(function (e) {
    if (e.allDay || !e.start) return;
    var s = toMin(e.start), en = e.end ? toMin(e.end) : s;
    if (e.end && en < s) en += 1440; // 日付をまたぐ
    items.push({ key: 'e:' + e.id, src: 'event', id: e.id, title: e.title, cat: e.cat, start: s, end: Math.max(en, s + 15), ky: e.ky, maybe: e.maybe, faint: !!e.hideInMonth }); /* 時間割だけの予定は薄く */
  });
  day.tasks.forEach(function (t) { if (t.start) items.push({ key: 't:' + t.id, src: 'task', id: t.id, title: t.title, cat: t.cat, start: toMin(t.start), end: toMin(t.end) || toMin(t.start) + (t.min || 30), done: t.done }); });
  items.forEach(function (it) { if (it.end <= it.start) it.end += 1440; });
  return items.sort(function (a, b) { return a.start - b.start; });
}
export function actualItems(day) {
  return day.actuals.map(function (a) { var s = toMin(a.start), e = toMin(a.end); if (e <= s) e += 1440; return { key: 'a:' + a.id, src: 'actual', id: a.id, link: a.link, title: a.title, cat: a.cat, start: s, end: e }; }).sort(function (a, b) { return a.start - b.start; });
}
export function findConflicts(cm, cand, others) {
  return others.filter(function (o) { return o.key !== cand.key && o.start < cand.end && cand.start < o.end && !canOverlap(cm, cand.cat, o.cat); });
}
/* 睡眠の目標。days を渡すと、その日だけの睡眠の予定(day.sleepPlan = { wake, bed })があればそちらを使う。
 * wake はその日の朝、bed はその日の夜(0時を過ぎてもよい)。min はその日の朝に終わる睡眠の長さ(前の夜の bed → この朝の wake) */
export function goalFor(settings, date, days) {
  var g = isHoliday(date) ? settings.goal.holiday : settings.goal.weekday;
  var sp = (days && days[date] && days[date].sleepPlan) || {};
  var prev = (days && days[addDays(date, -1)] && days[addDays(date, -1)].sleepPlan) || {};
  var wake = sp.wake || g.wake, bed = sp.bed || g.bed;
  var m = toMin(wake) - toMin(prev.bed || g.bed); if (m <= 0) m += 1440;
  return { bed: bed, wake: wake, min: m, holiday: isHoliday(date), planned: !!(sp.wake || sp.bed) };
}
export function taskStats(day) {
  var c = day.tasks.filter(function (t) { return t.kind === 'chore'; }), t = day.tasks.filter(function (x) { return x.kind !== 'chore'; });
  var cd = c.filter(function (x) { return x.done; }).length, td = t.filter(function (x) { return x.done; }).length;
  return { total: day.tasks.length, done: cd + td, choreTotal: c.length, choreDone: cd, todoTotal: t.length, todoDone: td };
}
