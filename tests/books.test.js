import test from 'node:test';
import assert from 'node:assert/strict';
import { seriesOf, bookCandidates, bookSuggestion } from '../js/lib/books.js';

function ids(list) { return list.map(function (b) { return b.id; }); }

var shelf = [
  { id: 'a1', title: 'ワンピース 1', status: '読了', kind: '漫画' },
  { id: 'a2', title: 'ワンピース 2', status: '読書中', kind: '漫画' },
  { id: 'a3', title: 'ワンピース 3', status: '未読', kind: '漫画' },
  { id: 'b1', title: '呪術廻戦（1）', status: '未読', kind: '漫画' },
  { id: 'b2', title: '呪術廻戦（2）', status: '未読', kind: '漫画' },
  { id: 'c2', title: '容疑者Xの献身 下', status: '未読', kind: '小説' },
  { id: 'c1', title: '容疑者Xの献身 上', status: '未読', kind: '小説' },
  { id: 'd1', title: '銀魂（第1巻）', status: '読了', kind: '漫画' },
  { id: 'd2', title: '銀魂（第2巻）', status: '読了', kind: '漫画' },
  { id: 'm1', title: '週刊少年ジャンプ', status: '未読', kind: '雑誌' },
  { id: 'x1', title: '嫌われる勇気' }
];

test('seriesOf parses numeric, bracketed and kanji volumes', function () {
  assert.deepEqual(seriesOf({ title: 'ワンピース 2' }), { key: 'ワンピース', vol: 2 });
  assert.deepEqual(seriesOf({ title: '呪術廻戦（16）' }), { key: '呪術廻戦', vol: 16 });
  assert.deepEqual(seriesOf({ title: '銀魂（第11巻）' }), { key: '銀魂', vol: 11 });
  assert.deepEqual(seriesOf({ title: 'かがみの孤城 下' }), { key: 'かがみの孤城', vol: 3 });
  assert.equal(seriesOf({ title: '嫌われる勇気' }).key, '');
});

test('series: reading volume wins over earlier unread', function () {
  var r = bookCandidates(shelf, { includeDone: false });
  assert.ok(ids(r).includes('a2'));
  assert.ok(!ids(r).includes('a1') && !ids(r).includes('a3'));
});
test('series: youngest unread volume', function () {
  var r = ids(bookCandidates(shelf, { includeDone: false }));
  assert.ok(r.includes('b1') && !r.includes('b2'));
});
test('series: 上 comes before 下', function () {
  var r = ids(bookCandidates(shelf, { includeDone: false }));
  assert.ok(r.includes('c1') && !r.includes('c2'));
});
test('fully read series only with includeDone, youngest volume', function () {
  assert.ok(!ids(bookCandidates(shelf, { includeDone: false })).includes('d1'));
  var r = ids(bookCandidates(shelf, { includeDone: true }));
  assert.ok(r.includes('d1') && !r.includes('d2'));
});
test('magazines are excluded', function () {
  assert.ok(!ids(bookCandidates(shelf, { includeDone: true })).includes('m1'));
});
test('book without status/volume/kind is an unread single', function () {
  assert.ok(ids(bookCandidates(shelf, { includeDone: false })).includes('x1'));
});
test('single volumes: done only with includeDone', function () {
  var s = [{ id: 's1', title: '夜のピクニック', status: '読了' }];
  assert.deepEqual(bookCandidates(s, { includeDone: false }), []);
  assert.deepEqual(ids(bookCandidates(s, { includeDone: true })), ['s1']);
});

test('bookSuggestion wording', function () {
  var s = bookSuggestion({ id: 'a2', title: 'ワンピース 2', status: '読書中' }, 20);
  assert.deepEqual(s, { key: 'b:a2', text: '『ワンピース 2』の続きを読みませんか', min: 20, cat: 'study', bookId: 'a2', title: 'ワンピース 2' });
  assert.equal(bookSuggestion({ id: 'u', title: 'T', status: '未読' }, 10).text, '『T』を読み始めませんか');
  assert.equal(bookSuggestion({ id: 'u' , title: 'T' }, 10).text, '『T』を読み始めませんか');
  assert.equal(bookSuggestion({ id: 'r', title: 'T', status: '読了' }, 10).text, '『T』を読み返しませんか');
});

test('null entries and books without a title are skipped', function () {
  var r = bookCandidates([null, undefined, { id: 'n1' }, { id: 'n2', title: '' }, { id: 'ok', title: '嫌われる勇気' }], { includeDone: true });
  assert.deepEqual(ids(r), ['ok']);
});
test('unknown status counts as unread in singles and series', function () {
  var r = bookCandidates([
    { id: 'u1', title: '夜のピクニック', status: '積読' },
    { id: 'v1', title: '進撃の巨人 1', status: '読了' },
    { id: 'v2', title: '進撃の巨人 2', status: '' },
    { id: 'v3', title: '進撃の巨人 3', status: '読書中?' }
  ], { includeDone: false });
  assert.deepEqual(ids(r), ['u1', 'v2']);
});
