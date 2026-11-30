import test from 'node:test';
import assert from 'node:assert/strict';
import { missingRecords, autoTodos, okikaeFor } from '../js/lib/records.js';

test('missingRecords lists unrecorded weight and steps', function () {
  assert.deepEqual(missingRecords({ day: { steps: null }, okikae: { weight: null } }), ['体重', '歩数']);
});
test('missingRecords does not claim weight when okikae is unreadable', function () {
  assert.deepEqual(missingRecords({ day: { steps: null }, okikae: null }), ['歩数']);
});
test('missingRecords treats 0 steps as recorded', function () {
  assert.deepEqual(missingRecords({ day: { steps: 0 }, okikae: { weight: 60 } }), []);
});
test('autoTodos marks recorded items done', function () {
  var r = autoTodos({ autoTodos: { weight: true, steps: true } }, { day: { steps: null }, okikae: { weight: 61.2 } });
  assert.deepEqual(r, [
    { id: 'auto:weight', title: '体重をはかる', done: true, auto: true },
    { id: 'auto:steps', title: '歩数を入れる', done: false, auto: true }
  ]);
});
test('autoTodos respects settings and unreadable okikae', function () {
  var r = autoTodos({ autoTodos: { weight: true, steps: false } }, { day: { steps: 5 }, okikae: null });
  assert.deepEqual(r, []);
  r = autoTodos({ autoTodos: { weight: true, steps: true } }, { day: { steps: 5 }, okikae: null });
  assert.deepEqual(r.map(function (x) { return x.id; }), ['auto:steps']);
});
test('okikaeFor ignores another date', function () {
  var o = { date: '2026-11-29', weight: 60 };
  assert.equal(okikaeFor(o, '2026-11-29'), o);
  assert.equal(okikaeFor(o, '2026-11-30'), null);
  assert.equal(okikaeFor(null, '2026-11-30'), null);
});

test('autoTodos: 起床・就寝 are checked from sleep records', function () {
  var on = { autoTodos: { weight: false, steps: false, wake: true, bed: true } };
  var r = autoTodos(on, { day: { sleeps: [] }, nextDay: null, okikae: null });
  assert.deepEqual(r.map(function (x) { return [x.id, x.title, x.done]; }), [
    ['auto:wake', '起床を記録する', false],
    ['auto:bed', '就寝を記録する', false]
  ]);
  // 起きたを押した(今日の睡眠に起床時刻がある)・寝るを押した(翌日扱いの睡眠に就寝時刻がある)
  r = autoTodos(on, { day: { sleeps: [{ id: 'a', bed: 1, wake: 2 }] }, nextDay: { sleeps: [{ id: 'b', bed: 3, wake: null }] }, okikae: null });
  assert.deepEqual(r.map(function (x) { return x.done; }), [true, true]);
  // 寝ているだけでまだ起きていない
  r = autoTodos(on, { day: { sleeps: [{ id: 'a', bed: 1, wake: null }] }, okikae: null });
  assert.equal(r[0].done, false);
  // 以前の形式(day.wake / day.bed)
  r = autoTodos(on, { day: { wake: 5, bed: 6 }, okikae: null });
  assert.deepEqual(r.map(function (x) { return x.done; }), [true, true]);
});

test('autoTodos order: 起床 → 体重 → 歩数 → 就寝, and switches', function () {
  var all = { autoTodos: { weight: true, steps: true, wake: true, bed: true } };
  var r = autoTodos(all, { day: {}, okikae: { weight: null } });
  assert.deepEqual(r.map(function (x) { return x.id; }), ['auto:wake', 'auto:weight', 'auto:steps', 'auto:bed']);
  r = autoTodos({ autoTodos: { weight: true, steps: true, wake: false, bed: false } }, { day: {}, okikae: { weight: null } });
  assert.deepEqual(r.map(function (x) { return x.id; }), ['auto:weight', 'auto:steps']);
});
