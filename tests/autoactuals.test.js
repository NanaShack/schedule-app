import test from 'node:test';
import assert from 'node:assert/strict';
import { fillSettings, emptyDay } from '../js/lib/settings.js';
import { applyAutoActuals, AUTO_KEYS } from '../js/lib/autoactuals.js';

function mk() { var s = fillSettings(null); s.work = { days: [1, 2, 3, 4, 5], start: '09:00', end: '18:00', skipHoliday: true }; s.commute = { car: { go: 40, back: 40 }, train: { go: 60, back: 60 }, default: 'car' }; return s; }
var MON = '2026-11-30';

test('today: only work/commute that already ended are recorded as planned', function () {
  var d = applyAutoActuals(mk(), emptyDay(MON), 12 * 60);
  assert.deepEqual(d.actuals.map(function (a) { return [a.link, a.title, a.start, a.end, a.auto]; }), [['c:go', '通勤(行き・車)', '08:20', '09:00', true]]);
  d = applyAutoActuals(mk(), d, 19 * 60);
  assert.deepEqual(d.actuals.map(function (a) { return a.link; }).sort(), ['c:back', 'c:go', 'work']);
});

test('past day (now = null): everything recorded; idempotent with stable ids', function () {
  var d1 = applyAutoActuals(mk(), emptyDay(MON), null);
  var d2 = applyAutoActuals(mk(), d1, null);
  assert.equal(d2.actuals.length, 3);
  assert.deepEqual(d1.actuals.map(function (a) { return a.id; }).sort(), ['auto-c:back', 'auto-c:go', 'auto-work']);
  assert.deepEqual(d1, d2);
});

test('does not add when the user already recorded it, or removed it (autoOff), or on a day off', function () {
  var d = emptyDay(MON);
  d.actuals = [{ id: 'x', link: 'work', title: '仕事', cat: 'work', start: '09:10', end: '20:00' }];
  d.autoOff = ['c:back'];
  var r = applyAutoActuals(mk(), d, null);
  assert.deepEqual(r.actuals.map(function (a) { return a.link; }).sort(), ['c:go', 'work']);
  assert.equal(r.actuals.filter(function (a) { return a.link === 'work'; })[0].end, '20:00'); // 手で直した実績はそのまま
  var off = emptyDay(MON); off.workOff = true;
  assert.equal(applyAutoActuals(mk(), off, null).actuals.length, 0);
});

test('train day uses the train titles and times; input is not mutated', function () {
  var d = emptyDay(MON); d.commute = 'train';
  var r = applyAutoActuals(mk(), d, null);
  assert.equal(d.actuals.length, 0);
  var back = r.actuals.filter(function (a) { return a.link === 'c:back'; })[0];
  assert.deepEqual([back.title, back.start, back.end], ['通勤(帰り・徒歩)', '18:00', '19:00']);
  assert.deepEqual(AUTO_KEYS, ['work', 'c:go', 'c:back']);
});
