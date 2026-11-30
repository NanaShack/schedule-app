import { ymd, parse, addDays, todayStr } from './date.js';

// 寝た時刻が18時より前ならその日、18時以降なら翌日の睡眠として数える
export function sleepDayFor(ms) { var d = new Date(ms); return d.getHours() < 18 ? ymd(d) : addDays(ymd(d), 1); }
export function segsOf(day) { return (day && day.sleeps) || []; }
export function findOpenSleep(days) {
  var t = todayStr(), best = null;
  [addDays(t, 1), t, addDays(t, -1)].forEach(function (sd) {
    segsOf(days[sd]).forEach(function (g) { if (g.bed && !g.wake && (!best || g.bed > best.seg.bed)) best = { date: sd, seg: g }; });
  });
  return best;
}
export function sleepBlocksFor(days, date) {
  var items = [], base = parse(date).getTime();
  [date, addDays(date, 1)].forEach(function (sd) {
    segsOf(days[sd]).forEach(function (g) {
      if (!g.bed) return;
      var end = g.wake || Date.now();
      var s0 = (g.bed - base) / 60000, e0 = (end - base) / 60000;
      if (e0 <= 0 || s0 >= 1440 || e0 <= s0) return;
      items.push({ key: 's:' + g.id, src: 'sleep', sleepDate: sd, title: g.wake ? '睡眠' : '睡眠中', cat: '__sleep', color: '#5A5FAA', start: Math.max(0, s0), end: Math.min(1440, e0) });
    });
  });
  return items;
}
export function sleepFor(days, date) {
  var segs = segsOf(days[date]).filter(function (g) { return g.bed && g.wake && g.wake > g.bed; }).sort(function (a, b) { return a.bed - b.bed; });
  if (segs.length) {
    var total = segs.reduce(function (a, g) { return a + (g.wake - g.bed) / 60000; }, 0);
    var span = (segs[segs.length - 1].wake - segs[0].bed) / 60000;
    return { min: Math.round(total), bed: segs[0].bed, wake: segs[segs.length - 1].wake, segments: segs, wakeUps: segs.length - 1, awake: Math.round(span - total) };
  }
  // 以前の形式（就寝・起床が1回ずつ）
  var d = days[date], p = days[addDays(date, -1)];
  if (!d || !d.wake || !p || !p.bed) return null;
  var m = (d.wake - p.bed) / 60000;
  if (m <= 0 || m > 20 * 60) return null;
  return { min: Math.round(m), bed: p.bed, wake: d.wake };
}
export function clockOf(ms) { var d = new Date(ms); return d.getHours() * 60 + d.getMinutes(); }
export function avg(arr) { if (!arr.length) return null; return arr.reduce(function (a, b) { return a + b; }, 0) / arr.length; }
