import test from 'node:test';
import assert from 'node:assert/strict';
import { fillSettings, emptyDay } from '../js/lib/settings.js';
import { planItems, commuteMode, goalFor } from '../js/lib/plan.js';

function mk(routines) {
  return fillSettings({
    work: { days: [1, 2, 3, 4, 5], start: '09:00', end: '18:00', skipHoliday: true },
    commute: { car: { go: 40, back: 40 }, train: { go: 60, back: 60 }, default: 'car' },
    routines: { weekday: routines || [{ id: 'a', title: '起きる・支度', start: '07:00', min: 50, cat: 'life' }], holiday: [{ id: 'h', title: '朝の散歩', start: '08:00', min: 30, cat: 'life' }] }
  });
}
function find(items, key) { return items.filter(function (i) { return i.key === key; })[0]; }
var MON = '2026-11-30', SUN = '2026-11-29';

test('commute: default car on a work day', function () {
  var items = planItems(mk(), emptyDay(MON));
  var go = find(items, 'c:go'), back = find(items, 'c:back');
  assert.equal(go.start, 500); assert.equal(go.end, 540);
  assert.equal(go.title, '通勤(行き・車)'); assert.equal(go.src, 'commute'); assert.equal(go.cat, 'commute');
  assert.equal(back.start, 1080); assert.equal(back.end, 1120); assert.equal(back.title, '通勤(帰り・車)');
});
test('commute: day.commute overrides to train', function () {
  var d = emptyDay(MON); d.commute = 'train';
  assert.equal(commuteMode(mk(), d), 'train');
  var items = planItems(mk(), d);
  assert.equal(find(items, 'c:go').start, 480); assert.equal(find(items, 'c:go').end, 540);
  assert.equal(find(items, 'c:back').start, 1080); assert.equal(find(items, 'c:back').end, 1140);
  assert.equal(find(items, 'c:go').title, '通勤(行き・電車)');
  assert.equal(find(items, 'c:back').title, '通勤(帰り・徒歩)');
});
test('commuteMode falls back to settings default', function () {
  var s = mk(); s.commute.default = 'train';
  assert.equal(commuteMode(s, emptyDay(MON)), 'train');
});
test('routine: weekday routine with override and off', function () {
  var r = find(planItems(mk(), emptyDay(MON)), 'r:a');
  assert.equal(r.start, 420); assert.equal(r.end, 470); assert.equal(r.src, 'routine'); assert.equal(r.id, 'a'); assert.equal(r.cat, 'life');
  var d = emptyDay(MON); d.routine = { a: { start: '07:30' } };
  r = find(planItems(mk(), d), 'r:a'); assert.equal(r.start, 450); assert.equal(r.end, 500);
  d.routine = { a: { min: 20 } };
  r = find(planItems(mk(), d), 'r:a'); assert.equal(r.start, 420); assert.equal(r.end, 440);
  d.routine = { a: { off: true } };
  assert.equal(find(planItems(mk(), d), 'r:a'), undefined);
});
test('non-work day: no commute, holiday routines', function () {
  var d = emptyDay(MON); d.workOff = true;
  var items = planItems(mk(), d);
  assert.equal(find(items, 'c:go'), undefined); assert.equal(find(items, 'c:back'), undefined);
  assert.equal(find(items, 'r:a'), undefined);
  assert.equal(find(items, 'r:h').start, 480);
  assert.equal(find(planItems(mk(), emptyDay(SUN)), 'r:h').end, 510);
});
test('robust to empty routines, invalid start, missing cat', function () {
  assert.doesNotThrow(function () { planItems(fillSettings(null), emptyDay(MON)); });
  var s = mk([{ id: 'x', title: '壊れ', start: '', min: 30 }, { id: 'y', title: 'ok', start: '06:00', min: 10 }]);
  var items = planItems(s, emptyDay(MON));
  assert.equal(find(items, 'r:x'), undefined);
  assert.equal(find(items, 'r:y').cat, 'life');
});

function evItem(start, end) {
  var d = emptyDay('2026-11-29'); var e = { id: 'x', title: 't', cat: 'outing', start: start }; if (end) e.end = end; d.events = [e];
  return planItems(mk(), d).filter(function (i) { return i.key === 'e:x'; })[0];
}
test('planItems: event crossing midnight wraps', function () {
  var i = evItem('23:30', '00:30'); assert.equal(i.start, 1410); assert.equal(i.end, 1470);
});
test('planItems: event with end == start gets 15 min', function () {
  var i = evItem('10:00', '10:00'); assert.equal(i.end, 615);
});
test('planItems: event without end gets 15 min', function () {
  var i = evItem('10:00'); assert.equal(i.end, 615);
});

test('planItems marks events shown only in the timetable as faint', function () {
  var d = emptyDay(MON);
  d.events = [{ id: 'a', title: '移動', cat: 'idol', start: '06:30', end: '09:45', hideInMonth: true }, { id: 'b', title: 'ライブ', cat: 'idol', start: '18:00', end: '21:00' }];
  var items = planItems(mk(), d).filter(function (x) { return x.src === 'event'; });
  assert.deepEqual(items.map(function (x) { return [x.title, !!x.faint]; }), [['移動', true], ['ライブ', false]]);
});

test('goalFor: per-day sleep plan overrides the usual goal; without it nothing changes', function () {
  var s = mk(); s.goal = { weekday: { bed: '23:00', wake: '06:30' }, holiday: { bed: '00:00', wake: '08:00' } };
  var base = goalFor(s, '2026-12-11');
  assert.deepEqual([base.wake, base.bed, base.min, !!base.planned], ['06:30', '23:00', 450, false]);
  assert.deepEqual(goalFor(s, '2026-12-11', {}), base); // 予定がない日は今までどおり
  var days = {
    '2026-12-11': { sleepPlan: { wake: '05:45', bed: '00:30' } },
    '2026-12-12': { sleepPlan: { wake: '06:45' } }
  };
  var g11 = goalFor(s, '2026-12-11', days);
  assert.deepEqual([g11.wake, g11.bed, g11.planned], ['05:45', '00:30', true]);
  assert.equal(g11.min, 405); // 前の夜(いつもの23:00)→ 5:45
  var g12 = goalFor(s, '2026-12-12', days); // 土曜
  assert.deepEqual([g12.wake, g12.bed], ['06:45', '00:00']);
  assert.equal(g12.min, 375); // 前の夜 0:30 → 6:45
});
