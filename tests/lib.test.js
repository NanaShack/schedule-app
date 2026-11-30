import test from 'node:test'; import assert from 'node:assert/strict';
import { hm2, toMin, addDays, isHoliday } from '../js/lib/date.js';
import { fillSettings, emptyDay } from '../js/lib/settings.js';
import { catMap, canOverlap } from '../js/lib/cats.js';
import { planItems } from '../js/lib/plan.js';
test('date', () => { assert.equal(hm2(toMin('23:30') + 45), '00:15'); assert.equal(addDays('2026-12-31', 1), '2027-01-01'); assert.equal(isHoliday('2026-11-23'), true); });
test('work band', () => {
  const s = fillSettings(null); const items = planItems(s, emptyDay('2026-11-30'));
  assert.deepEqual(items.map(i => [i.key, i.start, i.end]), [['c:go', 500, 540], ['work', 540, 1080], ['c:back', 1080, 1120]]);
  assert.equal(canOverlap(catMap(s), 'stream', 'work'), true);
});
