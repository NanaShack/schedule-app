import test from 'node:test';
import assert from 'node:assert/strict';
import { missingRecords, autoTodos, weightValue, lateReminder } from '../js/lib/records.js';

test('missingRecords lists unrecorded weight and steps', function () {
  assert.deepEqual(missingRecords({ day: { steps: null, weight: null } }), ['体重', '歩数']);
  assert.deepEqual(missingRecords({ day: null }), ['体重', '歩数']);
});
test('missingRecords treats 0 steps as recorded, and a weight as recorded', function () {
  assert.deepEqual(missingRecords({ day: { steps: 0, weight: 60.4 } }), []);
  assert.deepEqual(missingRecords({ day: { steps: 3000 } }), ['体重']);
});
test('weightValue reads numbers and numeric strings only', function () {
  assert.equal(weightValue({ weight: 61.2 }), 61.2);
  assert.equal(weightValue({ weight: '60.5' }), 60.5);
  assert.equal(weightValue({ weight: '' }), null);
  assert.equal(weightValue({ weight: null }), null);
  assert.equal(weightValue({ weight: 'abc' }), null);
  assert.equal(weightValue(null), null);
});
test('autoTodos marks recorded items done', function () {
  var r = autoTodos({ autoTodos: { weight: true, steps: true } }, { day: { steps: null, weight: 61.2 } });
  assert.deepEqual(r, [
    { id: 'auto:weight', title: '体重をはかる', done: true, auto: true },
    { id: 'auto:steps', title: '歩数を入れる', done: false, auto: true }
  ]);
});
test('autoTodos respects settings', function () {
  var r = autoTodos({ autoTodos: { weight: false, steps: false } }, { day: { steps: 5 } });
  assert.deepEqual(r, []);
  r = autoTodos({ autoTodos: { weight: true, steps: true } }, { day: {} });
  assert.deepEqual(r.map(function (x) { return [x.id, x.done]; }), [['auto:weight', false], ['auto:steps', false]]);
});

test('autoTodos: 起床・就寝 are checked from sleep records', function () {
  var on = { autoTodos: { weight: false, steps: false, wake: true, bed: true } };
  var r = autoTodos(on, { day: { sleeps: [] }, nextDay: null });
  assert.deepEqual(r.map(function (x) { return [x.id, x.title, x.done]; }), [
    ['auto:wake', '起床を記録する', false],
    ['auto:bed', '就寝を記録する', false]
  ]);
  r = autoTodos(on, { day: { sleeps: [{ id: 'a', bed: 1, wake: 2 }] }, nextDay: { sleeps: [{ id: 'b', bed: 3, wake: null }] } });
  assert.deepEqual(r.map(function (x) { return x.done; }), [true, true]);
  r = autoTodos(on, { day: { sleeps: [{ id: 'a', bed: 1, wake: null }] } });
  assert.equal(r[0].done, false);
  r = autoTodos(on, { day: { wake: 5, bed: 6 } });
  assert.deepEqual(r.map(function (x) { return x.done; }), [true, true]);
});

test('autoTodos order: 起床 → 体重 → 歩数 → 就寝', function () {
  var all = { autoTodos: { weight: true, steps: true, wake: true, bed: true } };
  var r = autoTodos(all, { day: {} });
  assert.deepEqual(r.map(function (x) { return x.id; }), ['auto:wake', 'auto:weight', 'auto:steps', 'auto:bed']);
});

test('lateReminder: from 22:00, lists unrecorded 起床・体重・歩数 that are turned on', function () {
  var on = { autoTodos: { weight: true, steps: true, wake: true, bed: true } };
  assert.deepEqual(lateReminder(on, { day: {}, now: 21 * 60 + 59 }), []);
  assert.deepEqual(lateReminder(on, { day: {}, now: 22 * 60 }), ['起床', '体重', '歩数']);
  assert.deepEqual(lateReminder(on, { day: { weight: 60.1, steps: 0, sleeps: [{ id: 'a', bed: 1, wake: 2 }] }, now: 23 * 60 }), []);
  assert.deepEqual(lateReminder(on, { day: { weight: 60.1 }, now: 23 * 60 + 30 }), ['起床', '歩数']);
  // 毎日のToDoで出さない設定にしたものは知らせない(就寝は対象外)
  assert.deepEqual(lateReminder({ autoTodos: { weight: false, steps: true, wake: false, bed: true } }, { day: {}, now: 22 * 60 }), ['歩数']);
  assert.deepEqual(lateReminder(null, { day: {}, now: 22 * 60 }), []);
});
