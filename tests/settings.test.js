import test from 'node:test';
import assert from 'node:assert/strict';
import { fillSettings } from '../js/lib/settings.js';

var old = function () {
  return {
    work: { days: [1, 2], start: '10:00', end: '19:00', skipHoliday: false },
    goal: { weekday: { bed: '22:00', wake: '06:00' }, holiday: { bed: '00:00', wake: '08:00' } },
    chores: [{ name: '洗濯', min: 45 }],
    cats: [
      { id: 'work', name: '仕事', color: '#8A93A3', rule: 'pick', allow: ['work'] },
      { id: 'mine', name: '自作', color: '#111111', rule: 'any', allow: [] }
    ],
    tags: []
  };
};

test('古い設定に通勤・生活カテゴリ等を補う', function () {
  var r = fillSettings(old());
  assert.deepEqual(r.cats.map(function (c) { return c.id; }), ['work', 'mine', 'commute', 'life']);
  assert.ok(r.tags.some(function (t) { return t.id === 'tag-koyanagi'; }));
  assert.equal(r.commute.car.go, 40);
  assert.equal(r.commute.train.back, 60);
  assert.equal(r.commute.default, 'car');
  assert.deepEqual(r.routines, { weekday: [], holiday: [] });
  assert.deepEqual(r.links.map(function (l) { return l.name; }), ['boki3', 'hondana', 'study-notes']);
  assert.deepEqual(r.autoTodos, { weight: true, steps: true, wake: true, bed: true });
  assert.deepEqual(r.suggestLast, {});
  assert.equal(r.bookIncludeDone, false);
  assert.equal(r.work.start, '10:00');
  assert.equal(r.chores.length, 1);
});

test('何度通しても増えない', function () {
  var once = fillSettings(old());
  assert.deepEqual(fillSettings(once), once);
  assert.deepEqual(fillSettings(fillSettings(once)), once);
});

test('新規ユーザーの既定値は commute/life/tag-koyanagi を1つずつ持つ', function () {
  var r = fillSettings(null);
  ['commute', 'life'].forEach(function (id) { assert.equal(r.cats.filter(function (c) { return c.id === id; }).length, 1); });
  assert.equal(r.tags.filter(function (t) { return t.id === 'tag-koyanagi'; }).length, 1);
  assert.equal(r.commute.car.go, 40);
});

test('一部だけ保存された入れ子は既定値で補う', function () {
  var s = old();
  s.commute = { car: { go: 25 }, default: 'train' };
  s.routines = { weekday: [{ id: 'r1', title: '朝', start: '06:30', min: 30, cat: 'life' }] };
  var r = fillSettings(s);
  assert.equal(r.commute.car.go, 25);
  assert.equal(r.commute.car.back, 40);
  assert.equal(r.commute.train.go, 60);
  assert.equal(r.commute.default, 'train');
  assert.equal(r.routines.weekday.length, 1);
  assert.deepEqual(r.routines.holiday, []);
});

test('fillSettings adds wake/bed auto todos (on) without touching saved weight/steps', function () {
  var r = fillSettings({ autoTodos: { weight: false, steps: true } });
  assert.deepEqual(r.autoTodos, { weight: false, steps: true, wake: true, bed: true });
});
