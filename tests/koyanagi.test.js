import test from 'node:test';
import assert from 'node:assert/strict';
import { koyanagiEventsFor, slotTypeName, calendarEvents, SLOT_TYPES, slotText } from '../js/lib/koyanagi.js';

function mk(status) {
  return [{ id: 'k1', name: 'にじさんじ○○杯', status: status || 'confirmed', memo: '', link: '', slots: [
    { id: 's1', type: 'tournament', date: '2026-12-20', start: '19:00' },
    { id: 's2', type: 'scrim', date: '2026-12-14' },
    { id: 's3', type: 'announce', date: '2026-12-10', start: '21:00', channel: '運営チャンネル' }
  ] }];
}
test('大会は時間つき、end 省略は +120分', function () {
  var r = koyanagiEventsFor('2026-12-20', mk());
  assert.equal(r.length, 1);
  assert.equal(r[0].start, '19:00'); assert.equal(r[0].end, '21:00');
  assert.equal(r[0].title, 'にじさんじ○○杯(大会)');
  assert.equal(r[0].id, 'ky:k1:s1'); assert.equal(r[0].cat, 'stream');
  assert.deepEqual(r[0].tags, ['tag-koyanagi']); assert.deepEqual(r[0].ky, { eventId: 'k1' });
  assert.equal(r[0].allDay, false); assert.equal(r[0].maybe, false);
});
test('時間なしのスクリムは終日', function () {
  var r = koyanagiEventsFor('2026-12-14', mk());
  assert.equal(r[0].allDay, true); assert.equal(r[0].title, 'にじさんじ○○杯(スクリム)');
});
test('告知は +60分・title にチャンネル', function () {
  var r = koyanagiEventsFor('2026-12-10', mk());
  assert.equal(r[0].title, 'にじさんじ○○杯(告知・運営チャンネル)');
  assert.equal(r[0].end, '22:00');
});
test('出場しそうは maybe、ほかの日は空', function () {
  assert.equal(koyanagiEventsFor('2026-12-20', mk('maybe'))[0].maybe, true);
  assert.deepEqual(koyanagiEventsFor('2026-12-11', mk()), []);
  assert.deepEqual(koyanagiEventsFor('2026-12-11', null), []);
});

test('slot types: 大会・ライブ・本番・スクリム・告知 (no リハーサル), live/main default to 120 minutes', function () {
  assert.deepEqual(SLOT_TYPES.map(function (o) { return o[1]; }), ['大会', 'ライブ', '本番', '鯖参加', '鯖オープン', 'スクリム', '告知']);
  assert.equal(slotTypeName('live'), 'ライブ');
  assert.equal(slotTypeName('main'), '本番');
  var items = [{ id: 'e', name: '○○ライブ', status: 'confirmed', slots: [{ id: 's', type: 'live', date: '2026-12-24', start: '18:00' }] }];
  var live = koyanagiEventsFor('2026-12-24', items)[0];
  assert.equal(live.title, '○○ライブ(ライブ)');
  assert.equal(live.end, '20:00');
  assert.equal(live.kyMain, true);
});

test('スクリム is always a no-time (all-day) item, even if a time was saved', function () {
  var items = [{ id: 'e', name: 'X杯', status: 'confirmed', slots: [{ id: 's', type: 'scrim', date: '2026-12-14', start: '20:00', end: '22:00' }] }];
  var sc = koyanagiEventsFor('2026-12-14', items)[0];
  assert.equal(sc.allDay, true);
  assert.equal(sc.start, null);
  assert.equal(sc.end, null);
  assert.equal(sc.title, 'X杯(スクリム)');
});

test('kyMain only for confirmed 大会・ライブ・本番', function () {
  var mk = function (status, type) { return [{ id: 'e', name: 'X', status: status, slots: [{ id: 's', type: type, date: '2026-12-20' }] }]; };
  assert.equal(koyanagiEventsFor('2026-12-20', mk('confirmed', 'tournament'))[0].kyMain, true);
  assert.equal(koyanagiEventsFor('2026-12-20', mk('confirmed', 'main'))[0].kyMain, true);
  assert.equal(koyanagiEventsFor('2026-12-20', mk('maybe', 'tournament'))[0].kyMain, false);
  assert.equal(koyanagiEventsFor('2026-12-20', mk('confirmed', 'scrim'))[0].kyMain, false);
  assert.equal(koyanagiEventsFor('2026-12-20', mk('confirmed', 'announce'))[0].kyMain, false);
});

test('calendarEvents: confirmed main first, hides other koyanagi slots, keeps normal events', function () {
  var normal = [{ id: 'n1', title: '歯医者', start: '10:00', allDay: false }, { id: 'n2', title: '買い物', start: '09:00', allDay: false }];
  var ky = koyanagiEventsFor('2026-12-20', [
    { id: 'a', name: 'A杯', status: 'confirmed', slots: [{ id: 's1', type: 'tournament', date: '2026-12-20', start: '19:00' }] },
    { id: 'b', name: 'B杯', status: 'maybe', slots: [{ id: 's2', type: 'tournament', date: '2026-12-20', start: '20:00' }] },
    { id: 'c', name: 'C杯', status: 'confirmed', slots: [{ id: 's3', type: 'scrim', date: '2026-12-20' }] }
  ]);
  var r = calendarEvents(normal.concat(ky));
  assert.deepEqual(r.map(function (e) { return e.title; }), ['A杯(大会)', '買い物', '歯医者']);
});

test('slot note (内容) shows in the title and in the list text', function () {
  var items = [{ id: 'e', name: 'にじさんじ○○杯', status: 'confirmed', slots: [
    { id: 'a', type: 'announce', date: '2026-12-10', start: '21:00', channel: '運営チャンネル', note: 'LOLチーム発表' },
    { id: 'b', type: 'announce', date: '2026-12-11', note: 'ルール説明' },
    { id: 'c', type: 'tournament', date: '2026-12-20', start: '19:00', note: '本戦' },
    { id: 'd', type: 'scrim', date: '2026-12-14', note: '  ' }
  ] }];
  assert.equal(koyanagiEventsFor('2026-12-10', items)[0].title, 'にじさんじ○○杯(告知・LOLチーム発表・運営チャンネル)');
  assert.equal(koyanagiEventsFor('2026-12-11', items)[0].title, 'にじさんじ○○杯(告知・ルール説明)');
  assert.equal(koyanagiEventsFor('2026-12-20', items)[0].title, 'にじさんじ○○杯(大会・本戦)');
  assert.equal(koyanagiEventsFor('2026-12-14', items)[0].title, 'にじさんじ○○杯(スクリム)');
  assert.equal(slotText(items[0].slots[0]), '12/10(木) 21:00〜 LOLチーム発表 運営チャンネル');
});

test('a slot with endDate appears on every day of the range', function () {
  var items = [{ id: 'e', name: 'X杯', status: 'confirmed', slots: [{ id: 's', type: 'tournament', date: '2026-12-19', endDate: '2026-12-21', start: '19:00' }] }];
  assert.equal(koyanagiEventsFor('2026-12-18', items).length, 0);
  ['2026-12-19', '2026-12-20', '2026-12-21'].forEach(function (d) {
    var e = koyanagiEventsFor(d, items);
    assert.equal(e.length, 1, d);
    assert.equal(e[0].start, '19:00');
    assert.equal(e[0].id, 'ky:e:s:' + d); // 日ごとに別の id
  });
  assert.equal(koyanagiEventsFor('2026-12-22', items).length, 0);
});

test('endDate before the start date (or missing) means a single day; list text shows the range', function () {
  var bad = [{ id: 'e', name: 'X', status: 'confirmed', slots: [{ id: 's', type: 'scrim', date: '2026-12-14', endDate: '2026-12-10' }] }];
  assert.equal(koyanagiEventsFor('2026-12-14', bad).length, 1);
  assert.equal(koyanagiEventsFor('2026-12-12', bad).length, 0);
  assert.equal(slotText({ type: 'scrim', date: '2026-12-14', endDate: '2026-12-18' }), '12/14(月)〜12/18(金)');
  assert.equal(slotText({ type: 'tournament', date: '2026-12-19', endDate: '2026-12-21', start: '19:00' }), '12/19(土)〜12/21(月) 19:00〜');
});

test('大型鯖: 鯖オープン is a ranged background item (not on the calendar); 鯖参加 is a main item (★ when confirmed)', function () {
  var items = [{ id: 'g', name: 'ストグラ', status: 'confirmed', slots: [
    { id: 'o', type: 'server', date: '2026-12-14', endDate: '2026-12-20', start: '20:00', end: '02:00' },
    { id: 'j', type: 'serverjoin', date: '2026-12-16', start: '21:00', end: '01:00', note: '初参加' }
  ] }];
  var d16 = koyanagiEventsFor('2026-12-16', items);
  assert.deepEqual(d16.map(function (e) { return [e.title, e.start, e.end, e.kyMain]; }), [
    ['ストグラ(鯖オープン)', '20:00', '02:00', false],
    ['ストグラ(鯖参加・初参加)', '21:00', '01:00', true]
  ]);
  assert.equal(koyanagiEventsFor('2026-12-19', items).length, 1); // 期間中は毎日オープン
  assert.deepEqual(calendarEvents(d16).map(function (e) { return e.title; }), ['ストグラ(鯖参加・初参加)']); // カレンダーのマスは参加だけ
  var noTime = koyanagiEventsFor('2026-12-14', [{ id: 'h', name: 'X鯖', status: 'confirmed', slots: [{ id: 'p', type: 'serverjoin', date: '2026-12-14', start: '21:00' }] }])[0];
  assert.equal(noTime.end, '00:00'); // 終わりがなければ3時間
});
