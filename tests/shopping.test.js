import test from 'node:test';
import assert from 'node:assert/strict';
import { urgentNames, shoppingHint, sortShopping } from '../js/lib/shopping.js';

var sh = { items: [
  { id: 'a', name: '牛乳', urgent: true, done: false },
  { id: 'b', name: '洗剤', done: false },
  { id: 'c', name: '卵', urgent: true, done: false },
  { id: 'd', name: '電池', urgent: true, done: true }
], history: [] };

test('urgentNames: only unbought items marked urgent', function () {
  assert.deepEqual(urgentNames(sh), ['牛乳', '卵']);
  assert.deepEqual(urgentNames({ items: [{ name: '洗剤', done: false }] }), []);
  assert.deepEqual(urgentNames(null), []);
});

test('shoppingHint: shown only when urgent items remain; wording depends on work day', function () {
  assert.equal(shoppingHint(sh, true), '帰りに買い物があります(牛乳・卵)');
  assert.equal(shoppingHint(sh, false), '急ぎの買い物があります(牛乳・卵)');
  assert.equal(shoppingHint({ items: [{ name: '洗剤', done: false }] }, true), null); // 急ぎでないものだけなら出さない
  var many = { items: ['a', 'b', 'c', 'd'].map(function (n) { return { name: n, urgent: true, done: false }; }) };
  assert.equal(shoppingHint(many, true), '帰りに買い物があります(a・b・c ほか1件)');
});

test('sortShopping: urgent first, otherwise keep order', function () {
  assert.deepEqual(sortShopping(sh.items.filter(function (x) { return !x.done; })).map(function (x) { return x.id; }), ['a', 'c', 'b']);
});
