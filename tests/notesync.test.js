import test from 'node:test';
import assert from 'node:assert/strict';
import { reconcile } from '../js/lib/notesync.js';

function L(text, sha, dirty, deleted) { return { text: text, sha: sha, dirty: !!dirty, deleted: !!deleted }; }
test('remote only is added; unchanged local takes remote', function () {
  var r = reconcile({ 'notes/a.md': L('old', 's1') }, { 'notes/a.md': { sha: 's2', text: 'new' }, 'notes/b.md': { sha: 's3', text: 'B' } });
  assert.deepEqual(r.files['notes/a.md'], { text: 'new', sha: 's2', dirty: false, deleted: false });
  assert.deepEqual(r.files['notes/b.md'], { text: 'B', sha: 's3', dirty: false, deleted: false });
  assert.deepEqual(r.conflicts, []);
});
test('local edit kept when remote unchanged (text may be absent)', function () {
  var r = reconcile({ 'notes/a.md': L('mine', 's1', true) }, { 'notes/a.md': { sha: 's1' } });
  assert.deepEqual(r.files['notes/a.md'], { text: 'mine', sha: 's1', dirty: true, deleted: false });
});
test('both edited: conflict copy', function () {
  var local = { 'notes/n-1.md': L('# 題\n- mine', 's1', true) };
  var r = reconcile(local, { 'notes/n-1.md': { sha: 's2', text: '# 題\n- theirs' } }, 123);
  assert.deepEqual(r.conflicts, ['notes/n-1-c123.md']);
  assert.deepEqual(r.files['notes/n-1.md'], { text: '# 題\n- theirs', sha: 's2', dirty: false, deleted: false });
  assert.deepEqual(r.files['notes/n-1-c123.md'], { text: '# 題(競合コピー)\n- mine', sha: null, dirty: true, deleted: false });
  assert.equal(local['notes/n-1.md'].text, '# 題\n- mine');
  var r2 = reconcile({ 'notes/x.md': L('- m', 's1', true) }, { 'notes/x.md': { sha: 's2', text: 't' } }, 5);
  assert.equal(r2.files['notes/x-c5.md'].text, '# 無題(競合コピー)\n- m');
});
test('removed remotely', function () {
  var r = reconcile({
    'notes/clean.md': L('c', 's1'), 'notes/edited.md': L('e', 's2', true), 'notes/fresh.md': L('f', null, true), 'notes/del.md': L('d', 's3', false, true)
  }, {});
  assert.equal(r.files['notes/clean.md'], undefined);
  assert.deepEqual(r.files['notes/edited.md'], { text: 'e', sha: null, dirty: true, deleted: false });
  assert.equal(r.files['notes/fresh.md'].dirty, true);
  assert.equal(r.files['notes/del.md'], undefined);
});
test('local deleted', function () {
  var local = { 'notes/a.md': L('x', 's1', false, true), 'notes/b.md': L('y', 's2', false, true) };
  var r = reconcile(local, { 'notes/a.md': { sha: 's1' }, 'notes/b.md': { sha: 's9', text: 'Y2' } });
  assert.equal(r.files['notes/a.md'].deleted, true);
  assert.deepEqual(r.files['notes/b.md'], { text: 'Y2', sha: 's9', dirty: false, deleted: false });
});
test('same edit on both sides: no conflict copy', function () {
  var r = reconcile({ 'notes/a.md': L('same', 's1', true) }, { 'notes/a.md': { sha: 's2', text: 'same' } }, 1);
  assert.deepEqual(r.conflicts, []);
  assert.deepEqual(r.files['notes/a.md'], { text: 'same', sha: 's2', dirty: false, deleted: false });
});
test('copy title not stacked; path collision gets suffix', function () {
  var local = { 'notes/a.md': L('# T(競合コピー)\n- m', 's1', true), 'notes/a-c9.md': L('x', null, true) };
  var r = reconcile(local, { 'notes/a.md': { sha: 's2', text: 'r' } }, 9);
  assert.deepEqual(r.conflicts, ['notes/a-c9-2.md']);
  assert.equal(r.files['notes/a-c9-2.md'].text, '# T(競合コピー)\n- m');
});
