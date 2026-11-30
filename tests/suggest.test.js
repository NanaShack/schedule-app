import test from 'node:test';
import assert from 'node:assert/strict';
import { wishText, suggestFor, bigSlot, pickOne, remainingSlot } from '../js/lib/suggest.js';
import { fillSettings } from '../js/lib/settings.js';

var walk = { id: 'walk', name: '散歩', min: 20, kind: 'move', phoneFree: true, prompt: '20分散歩に行きませんか' };
var stretch = { id: 'stretch', name: 'ストレッチ', min: 10, kind: 'move', phoneFree: true, prompt: 'ストレッチしませんか' };
var boki = { id: 'boki', name: '簿記', min: 30, kind: 'study', phoneFree: false };
var reading = { id: 'read', name: '読書', min: 20, kind: 'read', phoneFree: false };
var slot45 = { start: 18 * 60, end: 18 * 60 + 45 };

test('wishText: prompt があればそれ、無ければ「{name}を{min}分やりませんか」', function () {
  assert.equal(wishText({ name: '簿記', min: 30 }), '簿記を30分やりませんか');
  assert.equal(wishText(walk), '20分散歩に行きませんか');
});

test('45分の空き: 2件で、片方は phoneFree', function () {
  var r = suggestFor({ slot: slot45, wishes: [walk, stretch, boki], seed: '2026-11-30:1080' });
  assert.equal(r.length, 2);
  assert.ok(r.some(function (x) { return x.wishId === 'walk' || x.wishId === 'stretch'; }));
  assert.ok(r.some(function (x) { return x.wishId === 'boki'; }));
  assert.equal(r.filter(function (x) { return x.cat === 'study'; }).length, 1);
});

test('last が古い順、一度も出ていない読書が簿記より先', function () {
  var r = suggestFor({ slot: slot45, wishes: [walk, boki, reading], last: { 'w:boki': '2026-11-29' }, seed: 's' });
  assert.equal(r[0].wishId, 'read');
  assert.equal(r[0].cat, 'study');
});

test('15分の空きでは30分の簿記は出ない', function () {
  var r = suggestFor({ slot: { start: 0, end: 15 }, wishes: [walk, stretch, boki], seed: 's' });
  assert.ok(r.every(function (x) { return x.wishId !== 'boki' && x.wishId !== 'walk'; }));
  assert.deepEqual(r.map(function (x) { return x.wishId; }), ['stretch']);
});

test('turn=1 で B と A がそれぞれ次に替わる', function () {
  var ws = [walk, stretch, boki, reading];
  var a = suggestFor({ slot: slot45, wishes: ws, seed: 's', turn: 0 });
  var b = suggestFor({ slot: slot45, wishes: ws, seed: 's', turn: 1 });
  assert.equal(a.length, 2); assert.equal(b.length, 2);
  assert.notEqual(a[0].key, b[0].key);
  assert.notEqual(a[1].key, b[1].key);
  var c = suggestFor({ slot: slot45, wishes: ws, seed: 's', turn: 2 });
  assert.equal(c[0].key, a[0].key); // B・A とも2件で一周
  assert.equal(c[1].key, a[1].key);
});

test('やりたいことも本も無いと []', function () {
  assert.deepEqual(suggestFor({ slot: slot45, wishes: [], seed: 's' }), []);
});

test('同じ引数なら何度呼んでも同じ', function () {
  var args = { slot: slot45, wishes: [walk, stretch, boki, reading], seed: '2026-11-30:1080', turn: 3 };
  var first = JSON.stringify(suggestFor(args));
  for (var i = 0; i < 20; i++) assert.equal(JSON.stringify(suggestFor(args)), first);
});

test('phoneFree しか無くても1件は出る/ A が無ければ B だけ', function () {
  assert.equal(suggestFor({ slot: slot45, wishes: [walk], seed: 's' }).length, 1);
  assert.deepEqual(suggestFor({ slot: slot45, wishes: [boki], seed: 's' }).map(function (x) { return x.wishId; }), ['boki']);
});

test('本の提案は B 側で、空き時間に合わせて min を詰める', function () {
  var book = { key: 'b:1', text: '『X』を読み始めませんか', min: 30, cat: 'study', bookId: '1' };
  var r = suggestFor({ slot: { start: 0, end: 20 }, wishes: [walk], books: [book], seed: 's' });
  var b = r.filter(function (x) { return x.bookId === '1'; })[0];
  assert.ok(b);
  assert.equal(b.min, 20);
  assert.equal(book.min, 30); // 入力は変えない
});

test('fillSettings: 保存済みの wishes は残り、無ければ初期2件', function () {
  var saved = [{ id: 'x', name: '簿記', min: 30, kind: 'study', phoneFree: false }];
  assert.deepEqual(fillSettings({ wishes: saved }).wishes, saved);
  assert.deepEqual(fillSettings({ wishes: [] }).wishes, []);
  var seeded = fillSettings({}).wishes;
  assert.deepEqual(seeded.map(function (w) { return w.id; }), ['w-walk', 'w-stretch']);
  assert.equal(seeded[0].prompt, '20分散歩に行きませんか');
  assert.deepEqual(fillSettings(null).wishes.map(function (w) { return w.name; }), ['散歩', 'ストレッチ']);
});

test('bigSlot: the longest free block of 60 minutes or more, else null', function () {
  assert.equal(bigSlot([{ start: 600, end: 645 }, { start: 1080, end: 1130 }]), null);
  assert.deepEqual(bigSlot([{ start: 600, end: 660 }, { start: 1080, end: 1200 }, { start: 1260, end: 1300 }]), { start: 1080, end: 1200 });
  assert.equal(bigSlot([]), null);
});

test('pickOne: one suggestion, alternating non-phone and phone-free, rotating with turn', function () {
  var wishes = [
    { id: 'walk', name: '散歩', min: 20, kind: 'move', phoneFree: true, prompt: '20分散歩に行きませんか' },
    { id: 'boki', name: '簿記', min: 30, kind: 'study', phoneFree: false }
  ];
  var o = { slot: { start: 1080, end: 1200 }, wishes: wishes, books: [], last: {}, seed: 's' };
  var t0 = pickOne(Object.assign({ turn: 0 }, o)), t1 = pickOne(Object.assign({ turn: 1 }, o)), t2 = pickOne(Object.assign({ turn: 2 }, o));
  assert.equal(t0.text, '簿記を30分やりませんか');
  assert.equal(t1.text, '20分散歩に行きませんか');
  assert.equal(t2.text, t0.text);
  assert.equal(pickOne(Object.assign({}, o, { wishes: [], turn: 0 })), null);
});

test('remainingSlot: subtracts minutes of suggestions already taken today', function () {
  var big = { start: 1120, end: 1380 }; // 4時間20分
  assert.deepEqual(remainingSlot(big, []), { start: 1120, end: 1380 });
  var tasks = [{ id: 'a', wish: 'boki', min: 30, start: null }, { id: 'b', book: 'BOOK-1', min: 30, start: null }, { id: 'c', title: 'ふつうのToDo' }];
  assert.deepEqual(remainingSlot(big, tasks), { start: 1180, end: 1380 });
  assert.equal(remainingSlot({ start: 1080, end: 1170 }, [{ wish: 'x', min: 45 }]), null); // 残り45分 < 60分
  assert.equal(remainingSlot(null, []), null);
});

test('pickOne skips suggestions already taken today', function () {
  var wishes = [
    { id: 'walk', name: '散歩', min: 20, kind: 'move', phoneFree: true, prompt: '20分散歩に行きませんか' },
    { id: 'boki', name: '簿記', min: 30, kind: 'study', phoneFree: false }
  ];
  var o = { slot: { start: 1080, end: 1200 }, wishes: wishes, books: [], last: {}, seed: 's', turn: 0, exclude: ['w:boki'] };
  assert.equal(pickOne(o).text, '20分散歩に行きませんか');
  assert.equal(pickOne(Object.assign({}, o, { exclude: ['w:boki', 'w:walk'] })), null);
});
