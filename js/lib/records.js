/* 体重・歩数の「今日まだ」判定と、保存しない仮のToDo(起床・体重・歩数・就寝)
 * 体重も歩数も schedule-app の日ごとのデータ(day.weight / day.steps)に保存する */
function hasSteps(day) { return !!day && typeof day.steps === 'number'; }
export function weightValue(day) {
  if (!day || day.weight == null || day.weight === '') return null;
  var n = Number(day.weight);
  return isFinite(n) ? n : null;
}
function hasWeight(day) { return weightValue(day) != null; }
// 起床:その日の睡眠に起きた時刻がある(以前の形式は day.wake)
function hasWake(day) { return !!day && ((day.sleeps || []).some(function (g) { return g && g.wake; }) || !!day.wake); }
// 就寝:寝るを押すと18時以降は翌日の睡眠として保存されるので、翌日の睡眠に寝た時刻があるか(以前の形式は day.bed)
function hasBed(day, nextDay) { return (!!nextDay && (nextDay.sleeps || []).some(function (g) { return g && g.bed; })) || (!!day && !!day.bed); }

export function missingRecords(o) {
  var out = [];
  if (!hasWeight(o.day)) out.push('体重');
  if (!hasSteps(o.day)) out.push('歩数');
  return out;
}

export function autoTodos(settings, o) {
  var at = (settings && settings.autoTodos) || {}, out = [];
  if (at.wake) out.push({ id: 'auto:wake', title: '起床を記録する', done: hasWake(o.day), auto: true });
  if (at.weight) out.push({ id: 'auto:weight', title: '体重をはかる', done: hasWeight(o.day), auto: true });
  if (at.steps) out.push({ id: 'auto:steps', title: '歩数を入れる', done: hasSteps(o.day), auto: true });
  if (at.bed) out.push({ id: 'auto:bed', title: '就寝を記録する', done: hasBed(o.day, o.nextDay), auto: true });
  return out;
}

/* 22時を過ぎても残っている記録(起床・体重・歩数)。毎日のToDoで出す設定のものだけ。就寝はこの時刻ではまだなので対象外 */
export var LATE_FROM = 22 * 60;
export function lateReminder(settings, o) {
  var at = (settings && settings.autoTodos) || {}, out = [];
  if (o.now < LATE_FROM) return out;
  if (at.wake && !hasWake(o.day)) out.push('起床');
  if (at.weight && !hasWeight(o.day)) out.push('体重');
  if (at.steps && !hasSteps(o.day)) out.push('歩数');
  return out;
}

/* 記録したら、同じ名前の入った今日の家事・ToDo(例:「体重をはかる」)に完了の印をつける。実績は入れない。元の day は変えない */
export var RECORD_WORDS = { weight: ['体重'], steps: ['歩数', '歩く'], sleep: ['睡眠'], wake: ['起床', '起きる', '睡眠'], bed: ['就寝', '寝る'] };
export function checkRecordTasks(day, kind, nowMs) {
  var words = RECORD_WORDS[kind] || [];
  var d = Object.assign({}, day, { tasks: (day.tasks || []).map(function (t) { return Object.assign({}, t); }) });
  d.tasks.forEach(function (t) {
    if (t.done || !t.title) return;
    if (words.some(function (w) { return t.title.indexOf(w) !== -1; })) { t.done = true; t.doneAt = nowMs; }
  });
  return d;
}
