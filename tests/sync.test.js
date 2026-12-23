import test from 'node:test'; import assert from 'node:assert/strict';
import { changedFields } from '../js/lib/sync.js';
test('変わった項目だけを取り出す', () => {
  assert.deepEqual(changedFields({ tasks: [], note: 'a' }, { tasks: [{ id: 1 }], note: 'a' }), { fields: ['tasks'], data: { tasks: [{ id: 1 }] }, removed: [] });
});
test('消した項目・undefined になった項目は removed', () => {
  assert.deepEqual(changedFields({ sleepPlan: {}, a: 1 }, { a: undefined }), { fields: ['sleepPlan', 'a'], data: {}, removed: ['sleepPlan', 'a'] });
});
test('変わっていなければ空。元がなければ全部', () => {
  assert.deepEqual(changedFields({ a: [1] }, { a: [1] }).fields, []);
  assert.deepEqual(changedFields(null, { a: 1, b: null }).fields, ['a', 'b']);
});
