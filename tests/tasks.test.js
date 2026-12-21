import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyDay } from '../js/lib/settings.js';
import { taskMinutes, checkTask, uncheckTask, completeTaskAt, todayTaskList, actualDiff } from '../js/lib/tasks.js';

function dayWith(tasks) { var d = emptyDay('2026-11-30'); d.tasks = tasks; return d; }
var chore = { id: 'c1', kind: 'chore', title: '洗濯', cat: 'house', min: 30, start: null, end: null, done: false, doneAt: null };
var todoNoTime = { id: 't1', kind: 'todo', title: '電話', cat: 'other', start: null, end: null, done: false, doneAt: null };
function at(h, m) { return new Date(2026, 10, 30, h, m).getTime(); }

test('taskMinutes', function () {
  assert.equal(taskMinutes(chore), 30);
  assert.equal(taskMinutes({ kind: 'chore' }), 30);
  assert.equal(taskMinutes({ kind: 'todo', start: '10:00', end: '10:45' }), 45);
  assert.equal(taskMinutes(todoNoTime), null);
});
test('checkTask adds an actual ending at check time, once', function () {
  var d0 = dayWith([chore]);
  var d1 = checkTask(d0, 'c1', at(20, 46));
  assert.equal(d1.tasks[0].done, true);
  assert.equal(d1.tasks[0].doneAt, at(20, 46));
  assert.equal(d1.actuals.length, 1);
  assert.equal(d1.actuals[0].link, 't:c1');
  assert.equal(d1.actuals[0].start, '20:16');
  assert.equal(d1.actuals[0].end, '20:46');
  assert.equal(d0.actuals.length, 0); // input not mutated
  assert.equal(d0.tasks[0].done, false);
  assert.equal(checkTask(d1, 'c1', at(21, 0)).actuals.length, 1);
  var d2 = uncheckTask(d1, 'c1');
  assert.equal(d2.actuals.length, 0);
  assert.equal(d2.tasks[0].done, false);
  assert.equal(d2.tasks[0].doneAt, null);
});
test('checkTask clamps start at 00:00', function () {
  var d = checkTask(dayWith([chore]), 'c1', at(0, 10));
  assert.equal(d.actuals[0].start, '00:00');
  assert.equal(d.actuals[0].end, '00:10');
});
test('checkTask on untimed todo: ends at check time, 15 minutes long (can be fixed later)', function () {
  var d = checkTask(dayWith([todoNoTime]), 't1', at(12, 0));
  assert.equal(d.tasks[0].done, true);
  assert.deepEqual([d.actuals[0].start, d.actuals[0].end, d.actuals[0].planStart], ['11:45', '12:00', undefined]);
});
test('checkTask on a timed task today copies the planned time into the actual', function () {
  var timed = Object.assign({}, chore, { start: '19:00', end: '19:30' });
  var d = checkTask(dayWith([timed]), 'c1', at(20, 46));
  assert.deepEqual([d.actuals[0].start, d.actuals[0].end, d.actuals[0].planStart, d.actuals[0].planEnd], ['19:00', '19:30', '19:00', '19:30']);
  assert.deepEqual(actualDiff(d.actuals[0]), { start: 0, end: 0, dur: 0 });
  var fixed = Object.assign({}, d.actuals[0], { start: '19:10', end: '19:55' });
  assert.deepEqual(actualDiff(fixed), { start: 10, end: 25, dur: 15 });
  assert.equal(actualDiff({ start: '10:00', end: '11:00' }), null);
  assert.equal(uncheckTask(d, 'c1').actuals.length, 0);
});
test('completeTaskAt', function () {
  var d = completeTaskAt(dayWith([chore]), 'c1', { end: '22:00' }, at(22, 5));
  assert.equal(d.actuals[0].start, '21:30');
  assert.equal(d.actuals[0].end, '22:00');
  assert.equal(d.tasks[0].done, true);
  var e = completeTaskAt(dayWith([chore]), 'c1', { start: '19:00', end: '19:40' }, at(22, 5));
  assert.equal(e.actuals[0].start, '19:00');
  assert.equal(e.actuals[0].end, '19:40');
});
function atDay(y, mo, dd, h, m) { return new Date(y, mo - 1, dd, h, m).getTime(); }
test('checkTask after midnight (before 5:00) on the previous day: ends at 23:59, minutes counted back', function () {
  var r = checkTask(dayWith([chore]), 'c1', atDay(2026, 12, 1, 0, 40));
  assert.equal(r.tasks[0].done, true);
  assert.deepEqual([r.actuals[0].start, r.actuals[0].end], ['23:29', '23:59']);
});
test('checkTask on a past day later on: timed tasks use the planned time', function () {
  var timed = Object.assign({}, chore, { start: '20:00', end: '20:30' });
  var r = checkTask(dayWith([timed]), 'c1', atDay(2026, 12, 1, 14, 0));
  assert.deepEqual([r.actuals[0].start, r.actuals[0].end], ['20:00', '20:30']);
  var todo = { id: 't1', kind: 'todo', title: '書類', cat: 'other', start: '19:00', end: '20:00', done: false };
  r = checkTask(dayWith([todo]), 't1', atDay(2026, 12, 3, 3, 0)); // 2日以上あと(朝5時前でも前日ではない)
  assert.deepEqual([r.actuals[0].start, r.actuals[0].end], ['19:00', '20:00']);
});
test('checkTask on a past day later on: untimed tasks are marked done without an actual', function () {
  var r = checkTask(dayWith([chore]), 'c1', atDay(2026, 12, 1, 14, 0));
  assert.equal(r.tasks[0].done, true);
  assert.equal(r.actuals.length, 0);
});
test('checkTask on a future day writes no actual', function () {
  var d = dayWith([Object.assign({}, chore, { start: '20:00', end: '20:30' })]); d.date = '2026-12-02';
  var r = checkTask(d, 'c1', at(20, 46));
  assert.equal(r.tasks[0].done, true);
  assert.equal(r.actuals.length, 0);
});
test('completeTaskAt does not duplicate an existing actual', function () {
  var d1 = checkTask(dayWith([chore]), 'c1', at(20, 46));
  var d2 = completeTaskAt(d1, 'c1', { end: '22:00' }, at(22, 5));
  assert.equal(d2.actuals.length, 1);
  assert.equal(d2.actuals[0].end, '20:46');
});
test('completeTaskAt on untimed todo with start+end writes an actual', function () {
  var d = completeTaskAt(dayWith([todoNoTime]), 't1', { start: '10:00', end: '10:30' }, at(12, 0));
  assert.equal(d.tasks[0].done, true);
  assert.equal(d.actuals.length, 1);
  assert.equal(d.actuals[0].start, '10:00');
  assert.equal(d.actuals[0].end, '10:30');
});

test('todayTaskList: undone first (timed by start, then untimed), done last', function () {
  var tasks = [
    { id: 'a', kind: 'todo', title: '書類', start: null, done: false },
    { id: 'b', kind: 'chore', title: '洗濯', start: '19:00', end: '19:45', done: false },
    { id: 'c', kind: 'chore', title: '皿洗い', start: '07:30', end: '07:45', done: true, doneAt: 2 },
    { id: 'd', kind: 'todo', title: '電話', start: '12:00', end: '12:15', done: false },
    { id: 'e', kind: 'chore', title: 'ゴミ出し', start: null, done: true, doneAt: 1 }
  ];
  assert.deepEqual(todayTaskList(tasks).map(function (t) { return t.id; }), ['d', 'b', 'a', 'e', 'c']);
  assert.deepEqual(todayTaskList([]), []);
  assert.deepEqual(todayTaskList(undefined), []);
});
