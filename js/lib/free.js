/* 空き時間(分)の計算と、家事の仮置き。純粋関数 */
import { toMin } from './date.js';
import { catMap, isBand } from './cats.js';
import { getDay, planItems, actualItems, goalFor } from './plan.js';
import { sleepFor, clockOf } from './sleep.js';

export function freeSlots(items, dayStart, dayEnd, opt) {
  opt = opt || {};
  var minLen = opt.minLen == null ? 15 : opt.minLen;
  var from = opt.from == null ? null : opt.from;
  var sorted = items.map(function (i) { return { start: i.start, end: i.end }; })
    .filter(function (i) { return i.end > i.start; })
    .sort(function (a, b) { return a.start - b.start; });
  var merged = [];
  sorted.forEach(function (i) {
    var last = merged[merged.length - 1];
    if (last && i.start <= last.end) last.end = Math.max(last.end, i.end); else merged.push(i);
  });
  var out = [], cur = dayStart;
  merged.forEach(function (i) {
    if (i.start > cur) out.push({ start: cur, end: Math.min(i.start, dayEnd) });
    cur = Math.max(cur, i.end);
  });
  if (cur < dayEnd) out.push({ start: cur, end: dayEnd });
  return out.map(function (s) { return from != null && s.start < from ? { start: from, end: s.end, origStart: s.start } : s; })
    .filter(function (s) { return s.end - s.start >= minLen && s.end > s.start; });
}

export function placeChores(chores, slots) {
  var rest = slots.map(function (s) { return { start: s.start, end: s.end }; });
  return chores.map(function (c) {
    for (var i = 0; i < rest.length; i++) {
      if (rest[i].end - rest[i].start >= c.min) {
        var r = { start: rest[i].start, end: rest[i].start + c.min };
        rest[i].start = r.end;
        return r;
      }
    }
    return null;
  });
}

// 今日の空き時間。起床は記録があればその時刻、無ければ目標。帯(always)の予定では切らない
export function todayFreeSlots(o) {
  var cm = catMap(o.settings), day = getDay(o.days, o.date), g = goalFor(o.settings, o.date, o.days);
  var sl = sleepFor(o.days, o.date);
  var dayStart = sl && sl.wake ? clockOf(sl.wake) : toMin(g.wake);
  var dayEnd = toMin(g.bed);
  if (dayEnd <= dayStart || dayEnd < 720) dayEnd += 1440;
  /* 完了した家事の仮置きは、実績が実際の時間を持っているので埋まり扱いにしない */
  var busy = planItems(o.settings, day).filter(function (i) { return !(i.src === 'task' && i.done); }).concat(actualItems(day)).filter(function (i) { return !isBand(cm, i.cat); });
  return freeSlots(busy, dayStart, dayEnd, { from: o.now == null ? null : o.now });
}
