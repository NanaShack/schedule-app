import test from 'node:test';
import assert from 'node:assert/strict';
import { freeSlots, placeChores } from '../js/lib/free.js';

var items = [{ start: 480, end: 600 }, { start: 550, end: 700 }, { start: 1000, end: 1010 }];
test('freeSlots merges overlaps', function () {
  assert.deepEqual(freeSlots(items, 420, 1380), [{ start: 420, end: 480 }, { start: 700, end: 1000 }, { start: 1010, end: 1380 }]);
});
test('freeSlots drops short gaps', function () {
  assert.deepEqual(freeSlots(items, 420, 1380, { minLen: 100 }), [{ start: 700, end: 1000 }, { start: 1010, end: 1380 }]);
});
test('freeSlots from', function () {
  assert.deepEqual(freeSlots(items, 420, 1380, { from: 800 }), [{ start: 800, end: 1000 }, { start: 1010, end: 1380 }]);
});
test('placeChores', function () {
  var slots = [{ start: 1080, end: 1110 }, { start: 1200, end: 1300 }];
  assert.deepEqual(placeChores([{ min: 45 }, { min: 20 }], slots), [{ start: 1200, end: 1245 }, { start: 1080, end: 1100 }]);
  assert.deepEqual(slots, [{ start: 1080, end: 1110 }, { start: 1200, end: 1300 }]);
  assert.deepEqual(placeChores([{ min: 200 }], slots), [null]);
});
