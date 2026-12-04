import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyDay } from '../js/lib/settings.js';
import { parseBulk, applyBulk } from '../js/lib/bulk.js';

var text = JSON.stringify({ app: 'schedule-book-events', workOff: ['2026-12-11'], events: [
  { date: '2026-12-11', title: '出発', start: '06:30', end: '09:45', memo: '凍結注意', cat: 'idol' },
  { date: '2026-12-12', title: '帰路', start: '07:00', end: '10:00' }
] });

test('parseBulk reads events and work-off days', function () {
  var r = parseBulk(text);
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.workOff, ['2026-12-11']);
  assert.deepEqual(r.events.map(function (e) { return [e.date, e.title, e.start, e.end, e.memo, e.cat]; }), [
    ['2026-12-11', '出発', '06:30', '09:45', '凍結注意', 'idol'],
    ['2026-12-12', '帰路', '07:00', '10:00', '', 'other']
  ]);
});

test('parseBulk reports bad input instead of guessing', function () {
  assert.equal(parseBulk('これはJSONではない').errors.length, 1);
  var r = parseBulk(JSON.stringify({ app: 'schedule-book-events', events: [
    { date: '2026/12/11', title: 'x', start: '06:30', end: '07:00' },
    { date: '2026-12-11', title: '', start: '06:30', end: '07:00' },
    { date: '2026-12-11', title: 'y', start: '6時', end: '07:00' },
    { date: '2026-12-11', title: 'ok', start: '08:00', end: '09:00' }
  ] }));
  assert.equal(r.events.length, 1);
  assert.equal(r.errors.length, 3);
  assert.equal(parseBulk(JSON.stringify({ events: [] })).errors.length, 1); // 印のない文面は受け付けない
});

test('applyBulk adds events to the day, skips ones already there, sets work off', function () {
  var r = parseBulk(text);
  var d = emptyDay('2026-12-11');
  d.events.push({ id: 'keep', title: '既存', cat: 'other', allDay: false, start: '20:00', end: '21:00' });
  var out = applyBulk(d, r.events.filter(function (e) { return e.date === '2026-12-11'; }), true);
  assert.deepEqual(out.events.map(function (e) { return e.title; }), ['既存', '出発']);
  assert.equal(out.workOff, true);
  var ev = out.events[1];
  assert.deepEqual([ev.allDay, ev.start, ev.end, ev.memo, ev.cat], [false, '06:30', '09:45', '凍結注意', 'idol']);
  assert.ok(ev.id && ev.id !== 'keep');
  var again = applyBulk(out, r.events.filter(function (e) { return e.date === '2026-12-11'; }), true);
  assert.equal(again.events.length, 2); // 2回貼っても二重にならない
  assert.equal(d.events.length, 1); // 元のデータは変えない
});

test('"monthly": false means the event is shown only in the timetable (hideInMonth)', function () {
  var r = parseBulk(JSON.stringify({ app: 'schedule-book-events', events: [
    { date: '2026-12-11', title: '移動', start: '06:30', end: '09:45', monthly: false },
    { date: '2026-12-11', title: 'ライブ', start: '18:00', end: '21:00' }
  ] }));
  assert.deepEqual(r.events.map(function (e) { return !!e.hideInMonth; }), [true, false]);
  var out = applyBulk(emptyDay('2026-12-11'), r.events, false);
  assert.deepEqual(out.events.map(function (e) { return !!e.hideInMonth; }), [true, false]);
});

test('pasting again updates the month setting of events that are already there', function () {
  var d = emptyDay('2026-12-11');
  d.events.push({ id: 'old', title: '移動', cat: 'idol', allDay: false, start: '06:30', end: '09:45', memo: 'x', tags: [] });
  var r = parseBulk(JSON.stringify({ app: 'schedule-book-events', events: [{ date: '2026-12-11', title: '移動', start: '06:30', end: '09:45', monthly: false }] }));
  var out = applyBulk(d, r.events, false);
  assert.equal(out.events.length, 1);
  assert.equal(out.events[0].id, 'old');
  assert.equal(out.events[0].hideInMonth, true);
  assert.equal(out.events[0].memo, 'x'); // ほかは変えない
});

test('"was" renames an existing event (same day and start) instead of adding a new one', function () {
  var d = emptyDay('2026-12-11');
  d.events.push({ id: 'old', title: '出発(自宅→長野IC→上信越道)', cat: 'idol', allDay: false, start: '06:30', end: '09:45', memo: '凍結注意', tags: ['t'] });
  var r = parseBulk(JSON.stringify({ app: 'schedule-book-events', events: [
    { date: '2026-12-11', title: '出発→桶川加納IC', was: '出発(自宅→長野IC→上信越道)', start: '06:30', end: '09:45', memo: '自宅→長野IC→上信越道/凍結注意', monthly: false }
  ] }));
  var out = applyBulk(d, r.events, false);
  assert.equal(out.events.length, 1);
  var e = out.events[0];
  assert.deepEqual([e.id, e.title, e.memo, e.hideInMonth, e.tags[0]], ['old', '出発→桶川加納IC', '自宅→長野IC→上信越道/凍結注意', true, 't']);
  // もう一度貼っても増えない(新しい名前で見つかる)
  assert.equal(applyBulk(out, r.events, false).events.length, 1);
});

test('"was": when both the old and the new name exist at the same start, the old duplicate is removed', function () {
  var d = emptyDay('2026-12-11');
  d.events.push({ id: 'long', title: 'スシロー渋谷駅前店', cat: 'idol', allDay: false, start: '11:00', end: '12:00', memo: '', tags: [], hideInMonth: true });
  d.events.push({ id: 'short', title: 'スシロー', cat: 'idol', allDay: false, start: '11:00', end: '12:00', memo: '', tags: [] });
  d.events.push({ id: 'other', title: '別の予定', cat: 'other', allDay: false, start: '11:00', end: '11:30', memo: '', tags: [] });
  var r = parseBulk(JSON.stringify({ app: 'schedule-book-events', events: [
    { date: '2026-12-11', title: 'スシロー', was: 'スシロー渋谷駅前店', start: '11:00', end: '12:00', memo: '渋谷駅前店', monthly: false }
  ] }));
  var out = applyBulk(d, r.events, false);
  assert.deepEqual(out.events.map(function (e) { return e.id; }), ['short', 'other']);
  var s = out.events[0];
  assert.deepEqual([s.title, s.memo, s.hideInMonth], ['スシロー', '渋谷駅前店', true]);
});
