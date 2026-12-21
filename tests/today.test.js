import test from 'node:test';
import assert from 'node:assert/strict';
import { isOffDay, setDayType, slotOf, dueInbox, progress } from '../js/lib/today.js';
import { checkRecordTasks } from '../js/lib/records.js';
import { fillStaples, addStaple, toggleBought, passShopFilter, stapleIdsInList } from '../js/lib/shopping.js';
import { fillMemos, visibleMemos, doneMemos } from '../js/lib/memos.js';

test('isOffDay: weekends and national holidays, unless switched by hand', function () {
  assert.equal(isOffDay('2026-12-19', {}), true);   // 土
  assert.equal(isOffDay('2026-12-21', {}), false);  // 月
  assert.equal(isOffDay('2026-11-23', null), true); // 勤労感謝の日
  assert.equal(isOffDay('2026-12-21', { dayType: 'holiday' }), true);
  assert.equal(isOffDay('2026-12-19', { dayType: 'weekday' }), false);
});

test('setDayType: switching a workday to holiday also takes the work off, and back again restores it', function () {
  var d = { date: '2026-12-21', workOff: null };
  var off = setDayType(d, true, false);
  assert.deepEqual([off.dayType, off.workOff, off.workOffByType], ['holiday', true, true]);
  assert.equal(d.dayType, undefined); // 元は変えない
  var back = setDayType(off, false, false);
  assert.deepEqual([back.dayType, back.workOff, back.workOffByType], [null, null, undefined]);
  var keep = setDayType({ workOff: true }, false, false); // 自分で外した仕事はそのまま
  assert.equal(keep.workOff, true);
  assert.equal(setDayType({}, false, true).dayType, 'weekday'); // 土日を平日に
});

test('slotOf: timed tasks by start time, untimed by slot (default いつでも)', function () {
  assert.equal(slotOf({ start: '09:00' }), 'am');
  assert.equal(slotOf({ start: '12:00' }), 'pm');
  assert.equal(slotOf({ slot: 'pm' }), 'pm');
  assert.equal(slotOf({}), 'any');
  assert.equal(slotOf({ slot: 'x' }), 'any');
});

test('dueInbox and progress', function () {
  var inbox = [{ id: 1, due: '2026-12-21' }, { id: 2, due: '2026-12-20' }, { id: 3, due: '2026-12-22' }, { id: 4 }, { id: 5, due: '2026-12-01', done: true, doneAt: 9 }, { id: 6, due: '2026-12-01', done: true, doneAt: 1 }];
  var r = dueInbox(inbox, '2026-12-21', function (ms) { return ms === 9; });
  assert.deepEqual(r.map(function (x) { return x.id; }), [1, 2, 5]);
  assert.deepEqual(progress([{ done: true }, { done: false }], r), { done: 2, total: 5 });
});

test('checkRecordTasks: marks matching undone tasks done, without actuals', function () {
  var day = { tasks: [{ id: 'a', title: '体重をはかる', done: false }, { id: 'b', title: '洗濯', done: false }, { id: 'c', title: '歩数を入れる', done: false }], actuals: [] };
  var r = checkRecordTasks(day, 'weight', 5);
  assert.deepEqual(r.tasks.map(function (t) { return !!t.done; }), [true, false, false]);
  assert.equal(r.tasks[0].doneAt, 5);
  assert.equal(day.tasks[0].done, false);
  assert.equal(r.actuals.length, 0);
});

test('staples: default categories, add once, checked staple leaves the list, one-off moves to bought', function () {
  var st = fillStaples(null);
  assert.deepEqual(st.cats.map(function (c) { return c.name; }), ['食料品', '日用品']);
  assert.deepEqual(fillStaples({ items: [{ id: 's', name: '牛乳', cat: 'food' }, { name: 'x' }], cats: [{ id: 'c', name: '薬' }] }).items.length, 1);
  var sh = { items: [{ id: 'one', name: 'ペンライト', done: false }], history: [] };
  addStaple(sh, { id: 's1', name: '牛乳', cat: 'food' }, 'i1', 1);
  addStaple(sh, { id: 's1', name: '牛乳', cat: 'food' }, 'i2', 2);
  assert.equal(sh.items.length, 2);
  assert.deepEqual(stapleIdsInList(sh), ['s1']);
  assert.equal(passShopFilter(sh.items[1], 'food'), true);
  assert.equal(passShopFilter(sh.items[1], 'single'), false);
  assert.equal(passShopFilter(sh.items[0], 'single'), true);
  assert.equal(passShopFilter(sh.items[0], 'all'), true);
  toggleBought(sh, 'i1', 3);
  assert.deepEqual(sh.items.map(function (x) { return x.id; }), ['one']);
  toggleBought(sh, 'one', 4);
  assert.deepEqual([sh.items[0].done, sh.items[0].doneAt], [true, 4]);
});

test('memos: pinned first, newest first, done hidden', function () {
  var m = { items: [{ id: 'a', text: 'a', createdAt: 1 }, { id: 'b', text: 'b', createdAt: 2 }, { id: 'c', text: 'c', createdAt: 0, pinned: true }, { id: 'd', text: 'd', done: true, doneAt: 5 }] };
  assert.deepEqual(visibleMemos(m).map(function (x) { return x.id; }), ['c', 'b', 'a']);
  assert.deepEqual(doneMemos(m).map(function (x) { return x.id; }), ['d']);
  assert.deepEqual(fillMemos(null), { items: [] });
});
