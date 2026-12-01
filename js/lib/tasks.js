/* 家事・ToDo のチェックを実績に残す。day を受け取り新しい day を返す(元は変えない) */
import { toMin, hm2, uid, ymd } from './date.js';

export function taskMinutes(task) {
  if (task.kind === 'chore') return task.min || 30;
  if (task.start && task.end) { var m = toMin(task.end) - toMin(task.start); if (m <= 0) m += 1440; return m; }
  if (+task.min > 0) return +task.min; /* 時間なしでも目安の分があるもの(毎日のやること・おすすめ) */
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

/* チェックした時刻を終了として、所要時間ぶんさかのぼって実績に入れる。
 * 別の日の分をチェックしたとき:
 *  - 前の日の分を夜中(朝5時まで)にチェック → 前の日の 23:59 に終わったものとして入れる(寝る前にまとめてチェックする日)
 *  - それ以外の過去の日 → 時間を決めてあったものは予定どおりの時間で入れる。時間なしのものは完了の印だけ
 *  - 先の日 → 完了の印だけ */
export var LATE_NIGHT_UNTIL = 5 * 60;
export function checkTask(day, taskId, nowMs) {
  var n = new Date(nowMs), today = ymd(n), nowM = n.getHours() * 60 + n.getMinutes();
  if (!day.date || day.date === today) return finish(day, taskId, { end: hm2(nowM) }, nowMs);
  var t = (day.tasks || []).filter(function (x) { return x.id === taskId; })[0];
  if (day.date < today) {
    var yesterday = ymd(new Date(n.getFullYear(), n.getMonth(), n.getDate() - 1));
    if (day.date === yesterday && nowM < LATE_NIGHT_UNTIL) return finish(day, taskId, { end: '23:59' }, nowMs);
    if (t && t.start) {
      var mins = taskMinutes(t) || 30, st = toMin(t.start);
      return finish(day, taskId, { start: t.start, end: hm2(Math.min(st + mins, 1439)) }, nowMs);
    }
  }
  var d = copyDay(day);
  d.tasks.forEach(function (x) { if (x.id === taskId) { x.done = true; x.doneAt = nowMs; } });
  return d;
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

/* 毎日のやること(設定の dailyTasks。最初は夕飯)を、その日のやることに1回だけ入れる。
 * id は daily-<id> と決まっているので2台で入れても重ならない。その日だけ消したものは day.dailyOff に覚えて入れ直さない */
export function applyDailyTasks(settings, day) {
  var d = copyDay(day);
  var off = Array.isArray(d.dailyOff) ? d.dailyOff : [];
  ((settings && settings.dailyTasks) || []).forEach(function (x) {
    if (!x || !x.id || !x.title || off.indexOf(x.id) !== -1) return;
    var id = 'daily-' + x.id;
    if (d.tasks.some(function (t) { return t.id === id; })) return;
    d.tasks.push({ id: id, kind: 'todo', daily: x.id, title: x.title, cat: x.cat || 'life', min: +x.min || 30, start: null, end: null, done: false, doneAt: null });
  });
  return d;
}
