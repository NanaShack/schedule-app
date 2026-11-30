import test from 'node:test';
import assert from 'node:assert/strict';
import { metricValue, buildSeries, shiftAnchor, fmtValue } from '../js/lib/health.js';

function ms(y, m, d, h, mi) { return new Date(y, m - 1, d, h, mi).getTime(); }
var days = {
  '2026-11-24': { steps: 4000, weight: 61.0 },
  '2026-11-26': { steps: 8000, weight: '60.6' },
  '2026-11-30': { steps: 0, weight: 60.2, sleeps: [{ id: 'a', bed: ms(2026, 11, 29, 23, 30), wake: ms(2026, 11, 30, 6, 30) }] },
  '2026-11-20': { steps: 10000, weight: 61.6 }
};

test('metricValue reads steps, weight and sleep minutes', function () {
  assert.equal(metricValue(days, '2026-11-24', 'steps'), 4000);
  assert.equal(metricValue(days, '2026-11-30', 'steps'), 0);
  assert.equal(metricValue(days, '2026-11-26', 'weight'), 60.6);
  assert.equal(metricValue(days, '2026-11-30', 'sleep'), 420);
  assert.equal(metricValue(days, '2026-11-25', 'steps'), null);
  assert.equal(metricValue(days, '2026-11-24', 'sleep'), null);
});

test('buildSeries week: 7 bars ending at anchor, averages and previous week', function () {
  var r = buildSeries(days, 'steps', 'week', '2026-11-30', '2026-11-30');
  assert.equal(r.bars.length, 7);
  assert.equal(r.bars[6].today, true);
  assert.equal(r.bars[0].value, 4000);
  assert.equal(r.avg, 4000);              // (4000 + 8000 + 0) / 3
  assert.equal(r.prevAvg, 10000);         // 11/20 is in the previous 7 days
  assert.equal(r.label, '11月24日（火） 〜 11月30日（月）');
});

test('buildSeries weight reports first/last change within the period', function () {
  var r = buildSeries(days, 'weight', 'week', '2026-11-30', '2026-11-30');
  assert.equal(r.first, 61.0);
  assert.equal(r.last, 60.2);
  assert.equal(Math.round(r.change * 10) / 10, -0.8);
});

test('buildSeries month and year', function () {
  var m = buildSeries(days, 'steps', 'month', '2026-11-15', '2026-11-30');
  assert.equal(m.bars.length, 30);
  assert.equal(m.label, '2026年11月');
  assert.equal(m.avg, 5500);              // (10000 + 4000 + 8000 + 0) / 4
  var y = buildSeries(days, 'steps', 'year', '2026-11-30', '2026-11-30');
  assert.equal(y.bars.length, 12);
  assert.equal(y.bars[10].value, 5500);   // November average
  assert.equal(y.bars[10].today, true);
  assert.equal(y.bars[0].value, null);
});

test('buildSeries with no data', function () {
  var r = buildSeries({}, 'weight', 'week', '2026-11-30', '2026-11-30');
  assert.equal(r.avg, null); assert.equal(r.change, null);
});

test('shiftAnchor moves by week, month and year', function () {
  assert.equal(shiftAnchor('week', '2026-11-30', -1), '2026-11-23');
  assert.equal(shiftAnchor('month', '2026-11-30', 1), '2026-12-01');
  assert.equal(shiftAnchor('year', '2026-11-30', -1), '2025-01-01');
});

test('fmtValue per metric', function () {
  assert.equal(fmtValue(8123.4, 'steps'), '8,123歩');
  assert.equal(fmtValue(60.25, 'weight'), '60.3kg');
  assert.equal(fmtValue(425, 'sleep'), '7時間05分');
  assert.equal(fmtValue(null, 'sleep'), '--');
});
