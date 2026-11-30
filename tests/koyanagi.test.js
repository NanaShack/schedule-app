import test from 'node:test';
import assert from 'node:assert/strict';
import { koyanagiEventsFor } from '../js/lib/koyanagi.js';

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
