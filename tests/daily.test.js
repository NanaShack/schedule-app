import test from 'node:test';
import assert from 'node:assert/strict';
import { fillSettings, emptyDay } from '../js/lib/settings.js';
import { applyDailyTasks, taskMinutes, checkTask } from '../js/lib/tasks.js';

test('fillSettings seeds 夕飯 as a daily task, keeps saved lists', function () {
  assert.deepEqual(fillSettings(null).dailyTasks, [{ id: 'dinner', title: '夕飯', min: 30, cat: 'life' }]);
  assert.deepEqual(fillSettings({ dailyTasks: [] }).dailyTasks, []);
  var mine = [{ id: 'x', title: '弁当づくり', min: 20, cat: 'life' }];
  assert.deepEqual(fillSettings({ dailyTasks: mine }).dailyTasks, mine);
});

test('applyDailyTasks adds each daily task once with a stable id, skips removed ones', function () {
  var s = fillSettings(null);
  var d = applyDailyTasks(s, emptyDay('2026-12-01'));
  assert.deepEqual(d.tasks.map(function (t) { return [t.id, t.title, t.min, t.daily, t.start, t.done]; }), [['daily-dinner', '夕飯', 30, 'dinner', null, false]]);
  assert.deepEqual(applyDailyTasks(s, d), d); // 2回目は何も足さない
  var off = emptyDay('2026-12-01'); off.dailyOff = ['dinner'];
  assert.equal(applyDailyTasks(s, off).tasks.length, 0);
});

test('a daily task (untimed, with min) is recorded back from the check time', function () {
  var d = applyDailyTasks(fillSettings(null), emptyDay('2026-11-30'));
  assert.equal(taskMinutes(d.tasks[0]), 30);
  var r = checkTask(d, 'daily-dinner', new Date(2026, 10, 30, 19, 40).getTime());
  assert.deepEqual([r.actuals[0].title, r.actuals[0].start, r.actuals[0].end], ['夕飯', '19:10', '19:40']);
});
