/* 家事・ToDo のチェックを実績に残す。day を受け取り新しい day を返す(元は変えない) */
import { toMin, hm2, uid, ymd } from './date.js';

export function taskMinutes(task) {
  if (task.kind === 'chore') return task.min || 30;
  if (task.start && task.end) { var m = toMin(task.end) - toMin(task.start); if (m <= 0) m += 1440; return m; }
  return null;
}

function copyDay(day) {
  return Object.assign({}, day, { tasks: day.tasks.map(function (t) { return Object.assign({}, t); }), actuals: day.actuals.map(function (a) { return Object.assign({}, a); }) });
}

function finish(day, taskId, range, nowMs) {
  var d = copyDay(day);
  var t = d.tasks.filter(function (x) { return x.id === taskId; })[0];
  if (!t) return d;
  t.done = true; t.doneAt = nowMs;
  var link = 't:' + taskId;
  var mins = taskMinutes(t);
  if (mins == null && !range.start) return d;
  if (d.actuals.some(function (a) { return a.link === link; })) return d;
  var end = toMin(range.end), start;
  if (range.start) start = toMin(range.start); else start = Math.max(0, end - mins);
  d.actuals.push({ id: uid(), link: link, title: t.title, cat: t.cat, start: hm2(start), end: hm2(end) });
  return d;
}

export function checkTask(day, taskId, nowMs) {
  var n = new Date(nowMs);
  if (day.date && day.date !== ymd(n)) {
    var d = copyDay(day);
    d.tasks.forEach(function (t) { if (t.id === taskId) { t.done = true; t.doneAt = nowMs; } });
    return d;
  }
  return finish(day, taskId, { end: hm2(n.getHours() * 60 + n.getMinutes()) }, nowMs);
}

export function completeTaskAt(day, taskId, range, nowMs) {
  return finish(day, taskId, range, nowMs);
}

export function uncheckTask(day, taskId) {
  var d = copyDay(day);
  d.tasks.forEach(function (t) { if (t.id === taskId) { t.done = false; t.doneAt = null; } });
  d.actuals = d.actuals.filter(function (a) { return a.link !== 't:' + taskId; });
  return d;
}

/* ホームの「やること」の並び:まだのもの(時間のあるものを開始順 → 時間なし)、終わったものは最後(終えた順) */
export function todayTaskList(tasks) {
  var list = (tasks || []).slice();
  function rank(t) { return t.done ? 2 : t.start ? 0 : 1; }
  return list.sort(function (a, b) {
    var r = rank(a) - rank(b); if (r) return r;
    if (!a.done && a.start && b.start) return a.start < b.start ? -1 : a.start > b.start ? 1 : 0;
    if (a.done) return (a.doneAt || 0) - (b.doneAt || 0);
    return 0;
  });
}
