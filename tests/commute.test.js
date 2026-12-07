import test from 'node:test';
import assert from 'node:assert/strict';
import { fillSettings, emptyDay } from '../js/lib/settings.js';
import { parseCommuteTitle, isUneditedCommute, commuteRecords, statsOf, departBy, backGuide, analyzeCommute, COMMUTE_TAGS } from '../js/lib/commute.js';

function mk() { var s = fillSettings(null); s.work = { days: [1, 2, 3, 4, 5], start: '08:30', end: '17:30', skipHoliday: true }; s.commute = { car: { go: 40, back: 40 }, train: { go: 60, back: 60 }, default: 'car' }; return s; }
function act(link, title, start, end, extra) { return Object.assign({ id: link + start, link: link, title: title, cat: 'commute', start: start, end: end, auto: true }, extra || {}); }

test('settings: commuteAnalysis defaults and keeps saved values', function () {
  assert.deepEqual(fillSettings(null).commuteAnalysis, { arriveBy: '08:30', ratio: 0.9 });
  assert.deepEqual(fillSettings({ commuteAnalysis: { arriveBy: '09:00' } }).commuteAnalysis, { arriveBy: '09:00', ratio: 0.9 });
  assert.deepEqual(COMMUTE_TAGS.map(function (t) { return t[1]; }), ['寄り道', '渋滞・遅延', '雪・悪天候']);
});

test('parseCommuteTitle: direction and mode from the title', function () {
  assert.deepEqual(parseCommuteTitle('通勤(行き・車)'), { dir: 'go', mode: 'car' });
  assert.deepEqual(parseCommuteTitle('通勤(帰り・車)'), { dir: 'back', mode: 'car' });
  assert.deepEqual(parseCommuteTitle('通勤(行き・電車)'), { dir: 'go', mode: 'train' });
  assert.deepEqual(parseCommuteTitle('通勤(帰り・徒歩)'), { dir: 'back', mode: 'train' });
  assert.deepEqual(parseCommuteTitle('通勤(帰り・電車)'), { dir: 'back', mode: 'train' }); // 以前のタイトル
  assert.equal(parseCommuteTitle('ジム'), null);
});

test('isUneditedCommute: flag wins; otherwise unedited when it equals the plan', function () {
  var s = mk(), d = emptyDay('2026-11-30'); // 月曜:行き 7:50-8:30 / 帰り 17:30-18:10
  assert.equal(isUneditedCommute(s, d, act('c:go', '通勤(行き・車)', '07:50', '08:30')), true);
  assert.equal(isUneditedCommute(s, d, act('c:go', '通勤(行き・車)', '07:45', '08:28')), false);
  assert.equal(isUneditedCommute(s, d, act('c:go', '通勤(行き・車)', '07:50', '08:30', { edited: true })), false); // 予定どおりでも直した印があれば修正済み
  assert.equal(isUneditedCommute(s, d, { id: 'm', link: null, title: '通勤(行き・車)', cat: 'commute', start: '07:50', end: '08:30' }), false); // 手で入れたもの
  assert.equal(isUneditedCommute(s, d, { id: 'x', title: 'ジム', cat: 'other', start: '19:00', end: '20:00' }), false); // 通勤以外は対象外
});

test('commuteRecords: only edited commute actuals in the period, with tags and note', function () {
  var s = mk(), days = {};
  days['2026-11-30'] = Object.assign(emptyDay('2026-11-30'), { actuals: [
    act('c:go', '通勤(行き・車)', '07:45', '08:25', { edited: true, commuteTags: ['delay'], note: '事故渋滞' }),
    act('c:back', '通勤(帰り・車)', '17:30', '18:10') // 未修正 → 入らない
  ] });
  days['2026-08-01'] = Object.assign(emptyDay('2026-08-01'), { actuals: [act('c:go', '通勤(行き・車)', '07:40', '08:20', { edited: true })] });
  var r = commuteRecords(s, days, { from: '2026-11-01', to: '2026-12-07' });
  assert.equal(r.length, 1);
  assert.deepEqual([r[0].dir, r[0].mode, r[0].dep, r[0].dur, r[0].tags, r[0].note], ['go', 'car', 465, 40, ['delay'], '事故渋滞']);
  assert.equal(commuteRecords(s, days, { from: null, to: '2026-12-07' }).length, 2);
});

test('statsOf, departBy (90%), backGuide', function () {
  var st = statsOf([30, 40, 50]);
  assert.deepEqual([st.n, st.mean, st.min, st.max, Math.round(st.sd * 10) / 10], [3, 40, 30, 50, 8.2]);
  assert.equal(statsOf([]).n, 0);
  // 所要時間 30..39 分の10日:9割点は 38 分 → 8:30 − 38分 = 7:52
  var go = []; for (var i = 0; i < 10; i++) go.push({ dep: 470, dur: 30 + i });
  assert.equal(departBy(go, 510, 0.9), 472);
  assert.equal(departBy([], 510, 0.9), null);
  var back = [{ dep: 1050, dur: 30 }, { dep: 1060, dur: 40 }, { dep: 1110, dur: 50 }];
  assert.deepEqual(backGuide(back).map(function (g) { return [g.dep, g.arr]; }), [[1050, 1085], [1080, 1120], [1110, 1160]]);
});

test('analyzeCommute: filters and groups (detour excluded by default, low data flag)', function () {
  var s = mk(), days = {};
  for (var i = 1; i <= 6; i++) {
    var dt = '2026-11-' + String(i + 10).padStart(2, '0');
    days[dt] = Object.assign(emptyDay(dt), { actuals: [act('c:go', '通勤(行き・車)', '07:40', i === 6 ? '08:40' : '08:20', { edited: true, commuteTags: i === 6 ? ['detour'] : i === 5 ? ['weather'] : [] })] });
  }
  var a = analyzeCommute(s, days, { period: '1m', today: '2026-12-07' });
  var g = a.groups.filter(function (x) { return x.dir === 'go' && x.mode === 'car'; })[0];
  assert.equal(g.stats.n, 5); // 寄り道の1件は除外
  assert.equal(g.low, false);
  assert.equal(g.label, '行き・車');
  var a2 = analyzeCommute(s, days, { period: '1m', today: '2026-12-07', includeDetour: true, excludeWeather: true });
  var g2 = a2.groups.filter(function (x) { return x.dir === 'go' && x.mode === 'car'; })[0];
  assert.equal(g2.stats.n, 5); // 寄り道を含め、雪を除く
  var g3 = analyzeCommute(s, days, { period: '1m', today: '2026-12-07', excludeWeather: true }).groups.filter(function (x) { return x.dir === 'go' && x.mode === 'car'; })[0];
  assert.equal(g3.low, true); // 4件
});
