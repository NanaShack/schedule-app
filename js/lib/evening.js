/* 仕事のあと〜寝るまでの時間の使い方(次の日に見る)。純粋関数
 * はじまり:帰りの通勤の実績の終わり → なければ仕事の実績の終わり → なければ予定(仕事の終わり+帰りの通勤)
 * おわり:その夜に寝た時刻(翌日の睡眠の記録。以前の形式は day.bed)→ なければ目標の就寝(endKnown: false)
 * 分はその日の0時から数える(0時を過ぎたら 1440 より大きい)。翌日の0時すぎの実績もふくめる */
import { parse, addDays, toMin } from './date.js';
import { getDay, planItems, workApplies, goalFor } from './plan.js';
import { segsOf } from './sleep.js';

function rangeOf(a, shift) { var s = toMin(a.start), e = toMin(a.end); if (e <= s) e += 1440; return { start: s + shift, end: e + shift }; }

export function bedMinFor(days, date) {
  var base = parse(date).getTime(), from = base + 18 * 3600000, to = base + 36 * 3600000;
  var beds = segsOf(days[addDays(date, 1)]).concat(segsOf(days[date])).map(function (g) { return g && g.bed; })
    .filter(function (b) { return b && b >= from && b < to; });
  var d = days[date];
  if (!beds.length && d && d.bed && d.bed >= from && d.bed < to) beds.push(d.bed);
  if (!beds.length) return null;
  return Math.round((Math.min.apply(null, beds) - base) / 60000);
}

export function eveningUse(settings, days, date) {
  var day = getDay(days, date);
  if (!workApplies(settings, day)) return null;
  var acts = (day.actuals || []);
  function actualEnd(link) { var a = acts.filter(function (x) { return x.link === link; })[0]; return a ? rangeOf(a, 0).end : null; }
  var plan = planItems(settings, day);
  var planned = plan.filter(function (p) { return p.key === 'c:back'; })[0] || plan.filter(function (p) { return p.key === 'work'; })[0];
  var start = actualEnd('c:back');
  if (start == null) start = actualEnd('work');
  if (start == null && planned) start = planned.end;
  if (start == null) return null;
  var bed = bedMinFor(days, date), endKnown = bed != null;
  var end = endKnown ? bed : (function () { var b = toMin(goalFor(settings, date, days).bed); return b < 12 * 60 ? b + 1440 : b; })();
  if (end <= start) return { start: start, end: end, endKnown: endKnown, segs: [], byCat: [], gapMin: 0, total: 0 };
  /* 実績(その日 + 翌日の0時すぎの分)を窓で切って、重なりは先のものを優先して並べる */
  var list = acts.map(function (a) { return Object.assign({ title: a.title, cat: a.cat, id: a.id, date: date }, rangeOf(a, 0)); })
    .concat((getDay(days, addDays(date, 1)).actuals || []).map(function (a) { return Object.assign({ title: a.title, cat: a.cat, id: a.id, date: addDays(date, 1) }, rangeOf(a, 1440)); }).filter(function (a) { return a.start < 12 * 60 + 1440; }))
    .filter(function (a) { return a.link !== 'work' && a.end > start && a.start < end; })
    .map(function (a) { return Object.assign({}, a, { start: Math.max(a.start, start), end: Math.min(a.end, end) }); })
    .sort(function (a, b) { return a.start - b.start || b.end - a.end; });
  var segs = [], cur = start;
  list.forEach(function (a) {
    if (a.end <= cur) return;
    var s = Math.max(a.start, cur);
    if (s > cur) segs.push({ gap: true, start: cur, end: s });
    segs.push({ start: s, end: a.end, title: a.title, cat: a.cat, id: a.id, date: a.date });
    cur = a.end;
  });
  if (cur < end) segs.push({ gap: true, start: cur, end: end });
  var by = {};
  segs.forEach(function (g) { if (g.gap) return; by[g.cat] = (by[g.cat] || 0) + (g.end - g.start); });
  var byCat = Object.keys(by).map(function (k) { return { cat: k, min: by[k] }; }).sort(function (a, b) { return b.min - a.min; });
  var gapMin = segs.filter(function (g) { return g.gap; }).reduce(function (n, g) { return n + g.end - g.start; }, 0);
  return { start: start, end: end, endKnown: endKnown, segs: segs, byCat: byCat, gapMin: gapMin, total: end - start };
}
