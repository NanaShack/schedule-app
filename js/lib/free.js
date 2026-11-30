/* 空き時間(分)の計算と、家事の仮置き。純粋関数 */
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
  return out.map(function (s) { return from != null && s.start < from ? { start: from, end: s.end } : s; })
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
