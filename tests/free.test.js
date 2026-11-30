import test from 'node:test';
import assert from 'node:assert/strict';
import { freeSlots, placeChores, todayFreeSlots } from '../js/lib/free.js';
import { fillSettings, emptyDay } from '../js/lib/settings.js';

var items = [{ start: 480, end: 600 }, { start: 550, end: 700 }, { start: 1000, end: 1010 }];
test('freeSlots merges overlaps', function () {
  assert.deepEqual(freeSlots(items, 420, 1380), [{ start: 420, end: 480 }, { start: 700, end: 1000 }, { start: 1010, end: 1380 }]);
});
test('freeSlots drops short gaps', function () {
  assert.deepEqual(freeSlots(items, 420, 1380, { minLen: 100 }), [{ start: 700, end: 1000 }, { start: 1010, end: 1380 }]);
});
test('freeSlots from', function () {
  assert.deepEqual(freeSlots(items, 420, 1380, { from: 800 }), [{ start: 800, end: 1000, origStart: 700 }, { start: 1010, end: 1380 }]);
});
test('placeChores', function () {
  var slots = [{ start: 1080, end: 1110 }, { start: 1200, end: 1300 }];
  assert.deepEqual(placeChores([{ min: 45 }, { min: 20 }], slots), [{ start: 1200, end: 1245 }, { start: 1080, end: 1100 }]);
  assert.deepEqual(slots, [{ start: 1080, end: 1110 }, { start: 1200, end: 1300 }]);
  assert.deepEqual(placeChores([{ min: 200 }], slots), [null]);
});

var SUN = '2026-11-29';
function mk(events, sleeps) {
  var settings = fillSettings({});
  settings.goal.holiday = { wake: '08:00', bed: '00:00' };
  settings.routines = { weekday: [], holiday: [] };
  var day = emptyDay(SUN);
  day.events = events || [];
  if (sleeps) day.sleeps = sleeps;
  var days = {}; days[SUN] = day;
  return { settings: settings, days: days, date: SUN, now: null };
}
var stream = { id: 'a', title: '配信予定', cat: 'stream', start: '21:00', end: '23:00' };
var outing = { id: 'b', title: '外出', cat: 'outing', start: '12:00', end: '13:00' };
test('todayFreeSlots: band does not cut, outing does', function () {
  assert.deepEqual(todayFreeSlots(mk([stream, outing])), [{ start: 480, end: 720 }, { start: 780, end: 1440 }]);
});
test('todayFreeSlots: event crossing midnight trims the end', function () {
  var late = { id: 'c', title: '夜', cat: 'outing', start: '23:30', end: '00:30' };
  assert.deepEqual(todayFreeSlots(mk([stream, outing, late])), [{ start: 480, end: 720 }, { start: 780, end: 1410 }]);
});
test('todayFreeSlots: wake record starts the day', function () {
  var o = mk([stream, outing], [{ id: 's', bed: new Date(2026, 10, 29, 1, 0).getTime(), wake: new Date(2026, 10, 29, 9, 10).getTime() }]);
  assert.deepEqual(todayFreeSlots(o)[0], { start: 550, end: 720 });
});
test('todayFreeSlots: now trims the start', function () {
  var o = mk([stream, outing]); o.now = 600;
  assert.deepEqual(todayFreeSlots(o)[0], { start: 600, end: 720, origStart: 480 });
});
test('todayFreeSlots: overlapping events do not duplicate', function () {
  var o = mk([outing, { id: 'd', title: '重なり', cat: 'outing', start: '12:30', end: '14:00' }]);
  assert.deepEqual(todayFreeSlots(o), [{ start: 480, end: 720 }, { start: 840, end: 1440 }]);
});
test('todayFreeSlots: origStart stays the same as now moves', function () {
  var a = mk([stream, outing]); a.now = 600;
  var b = mk([stream, outing]); b.now = 610;
  assert.equal(todayFreeSlots(a)[0].origStart, todayFreeSlots(b)[0].origStart);
  assert.equal(todayFreeSlots(mk([stream, outing]))[0].origStart, undefined);
});
test('todayFreeSlots: done task plan slot is free; its actual is busy', function () {
  var o = mk([]);
  o.days[SUN].tasks = [{ id: 't1', title: '家事', cat: 'life', start: '20:00', end: '20:45', done: true }];
  o.days[SUN].actuals = [{ id: 'a1', link: 't:t1', title: '家事', cat: 'life', start: '18:00', end: '18:45' }];
  var s = todayFreeSlots(o);
  assert.ok(s.some(function (x) { return x.start <= 1200 && x.end >= 1245; }), '20:00 free');
  assert.ok(!s.some(function (x) { return x.start < 1125 && x.end > 1080; }), '18:00-18:45 busy');
});
