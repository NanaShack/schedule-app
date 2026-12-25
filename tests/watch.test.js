import test from 'node:test';
import assert from 'node:assert/strict';
import { watchRows } from '../js/lib/watch.js';
import { koyanagiEventsFor } from '../js/lib/koyanagi.js';
import { toMin } from '../js/lib/date.js';

/* stream の表示名は変えてある(id で見分けることの確認) */
var cm = {
  stream: { id: 'stream', name: '見るもの' }, tv: { id: 'tv', name: 'テレビ', parent: 'stream' },
  work: { id: 'work', name: '配信予定' }, sub: { id: 'sub', name: '会議', parent: 'work' }
};
function ev(start, end, memo, more) { return Object.assign({ id: 'e1', title: '番組', cat: 'stream', allDay: false, start: start, end: end, memo: memo || '' }, more); }
function rows(now, days) { return watchRows({ cm: cm, now: toMin(now), prev: days.prev || [], today: days.today || [], next: days.next || [] }); }
/* 画面に出る文字だけにする:['21:00から(日テレ)', '└の行', …] */
function text(r) { return [r.when + (r.place ? '(' + r.place + ')' : '')].concat(r.lines.map(function (l) { return l.text; })); }
function texts(now, days) { return rows(now, days).map(text); }
function one(now, e) { return texts(now, { today: [e] })[0] || null; }

test('開始前は「から」、開始ちょうどから「放送中」、終了ちょうどで消える', function () {
  var e = ev('21:00', '23:00');
  assert.deepEqual(one('20:59', e), ['21:00から']);
  assert.deepEqual(one('21:00', e), ['放送中・23:00まで']);
  assert.deepEqual(one('22:59', e), ['放送中・23:00まで']);
  assert.equal(one('23:00', e), null);
  assert.equal(rows('20:59', { today: [e] })[0].live, false);
  assert.equal(rows('21:00', { today: [e] })[0].live, true);
});

test('場所・メモをチャンネルとして出し、空白だけなら出さない', function () {
  assert.deepEqual(one('9:00', ev('21:00', '23:00', ' 日テレ ')), ['21:00から(日テレ)']);
  assert.deepEqual(one('21:30', ev('21:00', '23:00', '日テレ')), ['放送中・23:00まで(日テレ)']);
  assert.deepEqual(one('9:00', ev('21:00', '23:00', '  ')), ['21:00から']);
  assert.deepEqual(one('9:00', ev('21:00', '23:00', null, { memo: undefined })), ['21:00から']);
});

test('終了がない・開始と同じ予定は15分後に終わる', function () {
  [ev('21:00', null), ev('21:00', '21:00')].forEach(function (e) {
    assert.deepEqual(one('21:14', e), ['放送中・21:15まで']);
    assert.equal(one('21:15', e), null);
  });
});

test('日付をまたぐ予定は、当日も翌日も終わるまで放送中', function () {
  var e = ev('23:00', '01:00');
  assert.deepEqual(texts('23:30', { today: [e] }), [['放送中・1:00まで']]);
  var r = rows('0:30', { prev: [e] });
  assert.deepEqual(r.map(text), [['放送中・1:00まで']]);
  assert.equal(r[0].day, -1);
  assert.deepEqual(rows('1:00', { prev: [e] }), []);
});

test('前日のうちに終わった予定は出ない', function () {
  assert.deepEqual(rows('0:00', { prev: [ev('21:00', '23:00')] }), []);
});

test('翌日の0:00〜4:59に始まるものだけ「今夜」で出す', function () {
  var next = [ev('00:00', '00:20', '', { id: 'a' }), ev('00:30', '01:00', '日テレ', { id: 'b' }), ev('04:59', '06:00', '', { id: 'c' }), ev('05:00', '06:00', '', { id: 'd' })];
  var r = rows('12:00', { next: next });
  assert.deepEqual(r.map(text), [['今夜 0:00から'], ['今夜 0:30から(日テレ)'], ['今夜 4:59から']]);
  assert.deepEqual(r.map(function (x) { return x.day; }), [1, 1, 1]);
});

test('配信予定(id が stream)とその小カテゴリだけ出し、終日と時刻なしは出さない', function () {
  var r = rows('9:00', { today: [
    ev('10:00', '11:00', '', { id: 'a' }), ev('11:00', '12:00', '', { id: 'b', cat: 'tv' }),
    ev('12:00', '13:00', '', { id: 'c', cat: 'work' }), ev('13:00', '14:00', '', { id: 'd', cat: 'sub' }), ev('13:00', '14:00', '', { id: 'x', cat: 'gone' }),
    ev(null, null, '', { id: 'f', allDay: true }), ev('14:00', '15:00', '', { id: 'g', allDay: true }), ev(null, null, '', { id: 'h' })
  ] });
  assert.deepEqual(r.map(function (x) { return x.ev.id; }), ['a', 'b']);
});

test('前日・当日・翌日を通して開始の早い順', function () {
  var r = rows('0:30', {
    today: [ev('21:00', '22:00', '', { id: 'c' }), ev('09:00', '10:00', '', { id: 'b' })],
    prev: [ev('23:00', '02:00', '', { id: 'a' })], next: [ev('00:10', '01:00', '', { id: 'd' })]
  });
  assert.deepEqual(r.map(function (x) { return x.ev.id; }), ['a', 'b', 'c', 'd']);
});

test('同じidの予定が別の日にあっても key は重ならない', function () {
  var r = rows('0:30', { prev: [ev('23:00', '02:00')], today: [ev('21:00', '22:00')] });
  assert.notEqual(r[0].key, r[1].key);
});

test('「21時台」の出演:その時間だけ放送中になり、22:00に消える', function () {
  var e = ev('19:00', '23:00', 'テレ朝 21時台 ○○');
  ['8:00', '19:00', '20:59'].forEach(function (now) {
    assert.deepEqual(one(now, e), ['19:00から(テレ朝)', '21時台に ○○ 出演'], now);
    assert.equal(rows(now, { today: [e] })[0].live, false);
  });
  ['21:00', '21:59'].forEach(function (now) {
    assert.deepEqual(one(now, e), ['放送中・21時台に ○○ 出演'], now);
    assert.equal(rows(now, { today: [e] })[0].live, true);
  });
  assert.equal(one('22:00', e), null);
});

test('「時台」の前後が空でもよい。全角の数字と、つなげて書いたものも読む', function () {
  assert.deepEqual(one('8:00', ev('19:00', '23:00', '21時台')), ['19:00から', '21時台に出演']);
  assert.deepEqual(one('21:00', ev('19:00', '23:00', '21時台')), ['放送中・21時台に出演']);
  assert.deepEqual(one('8:00', ev('19:00', '23:00', 'テレ朝２１時台○○')), ['19:00から(テレ朝)', '21時台に ○○ 出演']);
});

test('「時台」が2つ:出演ごとに放送中になり、終わった行から消える', function () {
  var e = ev('19:00', '23:00', 'テレ朝 19時台 ○○、21時台 △△');
  assert.deepEqual(one('18:59', e), ['19:00から(テレ朝)', '19時台に ○○ 出演', '21時台に △△ 出演']);
  assert.deepEqual(one('19:00', e), ['19:00から(テレ朝)', '放送中・19時台に ○○ 出演', '21時台に △△ 出演']);
  assert.deepEqual(rows('19:00', { today: [e] })[0].lines.map(function (l) { return l.live; }), [true, false]);
  assert.deepEqual(one('20:00', e), ['19:00から(テレ朝)', '21時台に △△ 出演']);
  assert.deepEqual(one('21:00', e), ['放送中・21時台に △△ 出演']);
  assert.equal(one('22:00', e), null);
});

test('同じ時間帯の出演が2つなら、どちらも放送中の行で出す', function () {
  assert.deepEqual(one('21:10', ev('19:00', '23:00', '21時台 ○○ 21時台 △△')), ['放送中', '21時台に ○○ 出演', '21時台に △△ 出演']);
});

test('番組が時間帯の途中で始まる・終わるときは番組の時刻に合わせる', function () {
  var a = ev('19:00', '21:54', '21時台 ○○');
  assert.deepEqual(one('21:53', a), ['放送中・21時台に ○○ 出演']);
  assert.equal(one('21:54', a), null);
  var b = ev('21:30', '23:00', '21時台 ○○');
  assert.deepEqual(one('21:29', b), ['21:30から', '21時台に ○○ 出演']);
  assert.deepEqual(one('21:30', b), ['放送中・21時台に ○○ 出演']);
});

test('「時台」が番組の外なら、情報は出して番組の時間に合わせる', function () {
  ['15', '23', '45'].forEach(function (h) { /* 23時台は番組の終わりちょうどから。45時台は存在しない */
    var e = ev('19:00', '23:00', 'テレ朝 ' + h + '時台 ○○');
    assert.deepEqual(one('18:59', e), ['19:00から(テレ朝)', h + '時台に ○○ 出演']);
    assert.deepEqual(one('19:00', e), ['放送中・' + h + '時台に ○○ 出演']);
    assert.deepEqual(one('22:59', e), ['放送中・' + h + '時台に ○○ 出演']);
    assert.equal(one('23:00', e), null);
  });
});

test('日付をまたぐ番組の0時台・24時台はどちらも翌日の0:00〜1:00', function () {
  ['0', '24'].forEach(function (h) {
    var e = ev('22:00', '02:00', 'NHK ' + h + '時台 ○○');
    assert.deepEqual(one('23:59', e), ['22:00から(NHK)', h + '時台に ○○ 出演']);
    assert.deepEqual(texts('0:00', { prev: [e] }), [['放送中・' + h + '時台に ○○ 出演']]);
    assert.deepEqual(texts('1:00', { prev: [e] }), []);
  });
});

test('日付が変わっても出番前なら「昨夜」の開始時刻と一緒に出す(1時台・25時台)', function () {
  ['1', '25'].forEach(function (h) {
    var e = ev('22:00', '02:00', 'NHK ' + h + '時台 ○○');
    assert.deepEqual(texts('0:30', { prev: [e] }), [['昨夜 22:00から(NHK)', h + '時台に ○○ 出演']]);
    assert.deepEqual(texts('1:00', { prev: [e] }), [['放送中・' + h + '時台に ○○ 出演']]);
    assert.deepEqual(texts('2:00', { prev: [e] }), []);
  });
});

test('翌日の深夜番組の「時台」(1時台・25時台)', function () {
  ['1', '25'].forEach(function (h) {
    var e = ev('00:30', '03:00', h + '時台 ○○');
    assert.deepEqual(texts('20:00', { next: [e] }), [['今夜 0:30から', h + '時台に ○○ 出演']]);
    assert.deepEqual(texts('0:59', { today: [e] }), [['0:30から', h + '時台に ○○ 出演']]);
    assert.deepEqual(texts('1:00', { today: [e] }), [['放送中・' + h + '時台に ○○ 出演']]);
  });
});

test('小柳イベント帳:時刻つきだけ出し、「出場しそう」には印をつける', function () {
  function ky(status, slot) { return koyanagiEventsFor('2026-12-20', [{ id: 'k', name: '杯', status: status, slots: [Object.assign({ id: 's', type: 'main', date: '2026-12-20' }, slot)] }]); }
  var ok = rows('9:00', { today: ky('confirmed', { start: '20:00' }) });
  assert.equal(ok[0].title, '杯(本番)');
  assert.deepEqual(text(ok[0]), ['20:00から']);
  assert.equal(ok[0].ev.ky.eventId, 'k');
  assert.equal(rows('9:00', { today: ky('maybe', { start: '20:00' }) })[0].title, '杯(本番)(出場しそう)');
  assert.deepEqual(rows('9:00', { today: ky('confirmed', {}) }), []);
});
