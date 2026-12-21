/* ホームの「今日やること」:休日の判定、午前・午後・いつでもの枠、期限が今日のもの、進み具合 */
import { isHoliday, toMin } from './date.js';

/* 休日か。日ごとの手動の切り替え(day.dayType = 'holiday' | 'weekday')があればそれ、なければ土日・祝日 */
export function isOffDay(date, day) {
  var t = day && day.dayType;
  if (t === 'holiday') return true;
  if (t === 'weekday') return false;
  return isHoliday(date);
}

/* 手動で切り替えたあとの day。休日にしたら仕事の定例予定も外し、平日に戻したら外したぶんを戻す。元の day は変えない */
export function setDayType(day, wantOff, autoOff) {
  var d = Object.assign({}, day);
  d.dayType = wantOff === autoOff ? null : wantOff ? 'holiday' : 'weekday';
  if (wantOff && d.workOff == null) { d.workOff = true; d.workOffByType = true; }
  if (!wantOff && d.workOffByType) { d.workOff = null; delete d.workOffByType; }
  return d;
}

export var SLOTS = [['am', '午前'], ['pm', '午後'], ['any', 'いつでも']];
/* 時間の入ったものは開始時刻で、時間なしのものは task.slot(なければ「いつでも」)で */
export function slotOf(task) {
  if (task && task.start) return toMin(task.start) < 12 * 60 ? 'am' : 'pm';
  return task && (task.slot === 'am' || task.slot === 'pm') ? task.slot : 'any';
}

/* 「いつかやる」のうち、期限が今日まで(過ぎたものも)。完了したものは今日完了した分だけ */
export function dueInbox(inbox, today, isToday) {
  return (inbox || []).filter(function (x) {
    if (!x || !x.due || x.due > today) return false;
    if (!x.done) return true;
    return !!x.doneAt && isToday(x.doneAt);
  });
}

export function progress(tasks, due) {
  var all = (tasks || []).concat(due || []);
  return { done: all.filter(function (x) { return x.done; }).length, total: all.length };
}
