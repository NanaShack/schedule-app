import test from 'node:test';
import assert from 'node:assert/strict';
import { missingRecords, autoTodos } from '../js/lib/records.js';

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
