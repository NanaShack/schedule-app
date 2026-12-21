import test from 'node:test';
import assert from 'node:assert/strict';
import { fillSettings, emptyDay } from '../js/lib/settings.js';
import { eveningUse, bedMinFor } from '../js/lib/evening.js';

function mk() { var s = fillSettings(null); s.work = { days: [1, 2, 3, 4, 5], start: '09:00', end: '18:00', skipHoliday: true }; s.commute = { car: { go: 40, back: 40 }, train: { go: 60, back: 60 }, default: 'car' }; return s; }
var MON = '2026-12-21', TUE = '2026-12-22';
function ms(d, h, m) { var a = d.split('-'); return new Date(+a[0], +a[1] - 1, +a[2], h, m).getTime(); }

test('from the actual end of the commute home to bed, gaps are 記録なし', function () {
  var d = emptyDay(MON);
  d.actuals = [
    { id: 'b', link: 'c:back', title: '通勤(帰り・車)', cat: 'commute', start: '18:00', end: '18:50' },
    { id: 'x', link: 't:1', title: '夕飯', cat: 'life', start: '19:00', end: '19:30' },
    { id: 'y', link: 't:2', title: '洗濯', cat: 'house', start: '19:20', end: '20:00' }
  ];
  var n = emptyDay(TUE); n.sleeps = [{ id: 's', bed: ms(TUE, 0, 30), wake: ms(TUE, 7, 0) }];
  n.actuals = [{ id: 'z', link: null, title: '動画', cat: 'other', start: '00:00', end: '00:20' }];
  var r = eveningUse(mk(), { [MON]: d, [TUE]: n }, MON);
  assert.equal(r.start, 18 * 60 + 50);
  assert.equal(r.end, 24 * 60 + 30);
  assert.equal(r.endKnown, true);
  assert.deepEqual(r.segs.map(function (g) { return [g.gap ? '-' : g.title, g.start, g.end]; }), [
    ['-', 1130, 1140], ['夕飯', 1140, 1170], ['洗濯', 1170, 1200], ['-', 1200, 1440], ['動画', 1440, 1460], ['-', 1460, 1470]
  ]);
  assert.deepEqual(r.byCat, [{ cat: 'life', min: 30 }, { cat: 'house', min: 30 }, { cat: 'other', min: 20 }]);
  assert.equal(r.gapMin, 10 + 240 + 10);
  assert.equal(r.total, 340);
});

test('planned end and the goal bedtime when nothing is recorded; null on a day off', function () {
  var r = eveningUse(mk(), {}, MON);
  assert.equal(r.start, 18 * 60 + 40);
  assert.equal(r.endKnown, false);
  assert.equal(r.end, 23 * 60);
  assert.equal(eveningUse(mk(), {}, '2026-12-19'), null); // 土曜
  var off = emptyDay(MON); off.workOff = true;
  assert.equal(eveningUse(mk(), { [MON]: off }, MON), null);
});

test('bedMinFor reads the next day sleep (evening bed) and the old format', function () {
  var n = emptyDay(TUE); n.sleeps = [{ id: 'a', bed: ms(MON, 23, 10), wake: ms(TUE, 3, 0) }, { id: 'b', bed: ms(TUE, 3, 30), wake: ms(TUE, 7, 0) }];
  assert.equal(bedMinFor({ [TUE]: n }, MON), 23 * 60 + 10);
  var d = emptyDay(MON); d.bed = ms(MON, 22, 45);
  assert.equal(bedMinFor({ [MON]: d }, MON), 22 * 60 + 45);
  assert.equal(bedMinFor({}, MON), null);
});
