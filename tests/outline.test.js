import test from 'node:test';
import assert from 'node:assert/strict';
import { parseNote, normalizePaste, claudeRequest, dailyNotePath, appendJot, jotLines, recentDailyNotes } from '../js/lib/outline.js';

var NOTE = '# 寒い対策\n- 寒い\n  - どう解決する?\n    - 厚着 → 限界あり\n    - 暖房器具を買う\n      - 条件:電気代安め/1部屋/安全\n      - [ ] 候補を3つ比べる';
test('parseNote spec example', function () {
  var n = parseNote(NOTE);
  assert.equal(n.title, '寒い対策');
  assert.deepEqual(n.todos, [{ line: 6, text: '候補を3つ比べる', checked: false, depth: 3 }]);
});
test('parseNote checked variants, no title', function () {
  var n = parseNote('- [x] a\n  - [X] b\n- [ ] c');
  assert.equal(n.title, '');
  assert.deepEqual(n.todos.map(function (t) { return [t.checked, t.depth]; }), [[true, 0], [true, 1], [false, 0]]);
});
test('normalizePaste', function () {
  assert.equal(normalizePaste('・寒い\n\t・厚着', 'メモ'), '# メモ\n- 寒い\n  - 厚着');
  assert.equal(normalizePaste('```\n# T\n* a  \n+ b\n```', 'x'), '# T\n- a\n- b');
  assert.equal(normalizePaste('\n# T\n- a\n\n', 'x'), '# T\n- a');
});
test('claudeRequest', function () {
  var s = claudeRequest('# T\n- a');
  assert.ok(s.startsWith('以下は考えごとのメモです。'));
  assert.ok(s.endsWith('だけにしてください。\n\n# T\n- a'));
});
test('normalizePaste leaves emphasis and +1 alone', function () {
  assert.equal(normalizePaste('# T\n**太字** のメモ\n- **太字**\n*強調*\n+1\n* a\n+ b\n・c', 'x'), '# T\n**太字** のメモ\n- **太字**\n*強調*\n+1\n- a\n- b\n- c');
});
test('parseNote tab depth', function () {
  assert.equal(parseNote('\t\t- [ ] a').todos[0].depth, 2);
});

test('dailyNotePath: one file per day', function () {
  assert.equal(dailyNotePath('2026-11-30'), 'notes/d-2026-11-30.md');
});

test('appendJot: creates the day note with the date as title, each line a bullet', function () {
  assert.equal(appendJot(null, '寒い\n\n  暖房どうしよう  ', '11月30日（月）'), '# 11月30日（月）\n- 寒い\n- 暖房どうしよう');
});

test('appendJot: appends to an existing day note', function () {
  var md = '# 11月30日（月）\n- 寒い\n';
  assert.equal(appendJot(md, '- 散歩したい', '11月30日（月）'), '# 11月30日（月）\n- 寒い\n- 散歩したい');
  assert.equal(appendJot(md, '   ', '11月30日（月）'), md); // 空なら変えない
  assert.equal(appendJot(md, '[ ] 灯油を買う', '11月30日（月）'), '# 11月30日（月）\n- 寒い\n- [ ] 灯油を買う');
});

test('jotLines: the memo lines of a day note, without the title and bullet marks', function () {
  assert.deepEqual(jotLines('# 11月30日（月）\n- 寒い\n- [ ] 灯油を買う\n  - 子ども\n\n'), ['寒い', '[ ] 灯油を買う', '子ども']);
  assert.deepEqual(jotLines(''), []);
});

test('recentDailyNotes: day notes newest first, limited', function () {
  var notes = [
    { path: 'notes/d-2026-11-29.md', text: '# a\n- x' },
    { path: 'notes/n-abc.md', text: '# ふつうのノート' },
    { path: 'notes/d-2026-12-01.md', text: '# b\n- y' },
    { path: 'notes/d-2026-11-30.md', text: '# c\n- z' }
  ];
  assert.deepEqual(recentDailyNotes(notes, 2).map(function (n) { return n.date; }), ['2026-12-01', '2026-11-30']);
  assert.deepEqual(recentDailyNotes(notes, 10).map(function (n) { return n.date; }), ['2026-12-01', '2026-11-30', '2026-11-29']);
});
