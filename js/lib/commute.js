/* 通勤の分析:修正済みの通勤の実績から、所要時間・間に合う出発時刻・帰りの目安を出す。
 * 実績に足したフィールド(どれも、ないときは「なし」として扱う):
 *   edited: true      … 実績編集画面で保存した(修正済み)
 *   commuteTags: [..] … 'detour'(寄り道) 'delay'(渋滞・遅延) 'weather'(雪・悪天候)
 *   note: '...'        … 自由入力のメモ
 * edited がない古い実績は、その日の通勤の予定(同じ link)と開始・終了が同じなら「未修正」とみなす */
import { toMin, addDays } from './date.js';
import { planItems } from './plan.js';

export var COMMUTE_TAGS = [['detour', '寄り道'], ['delay', '渋滞・遅延'], ['weather', '雪・悪天候']];
export var LOW_DATA = 5;
var LABEL = { go: { car: '行き・車', train: '行き・電車' }, back: { car: '帰り・車', train: '帰り・徒歩' } };

/* 「通勤(行き・車)」→ { dir:'go', mode:'car' }。電車・徒歩はどちらも「電車・徒歩」の日(train) */
export function parseCommuteTitle(title) {
  var m = /(行き|帰り)・(車|電車|徒歩)/.exec(String(title || ''));
  if (!m) return null;
  return { dir: m[1] === '行き' ? 'go' : 'back', mode: m[2] === '車' ? 'car' : 'train' };
}

function isCommute(a) { return !!a && a.cat === 'commute'; }

/* 直し忘れの通勤か(通勤以外・修正済み・手で入れたものは false) */
export function isUneditedCommute(settings, day, a) {
  if (!isCommute(a) || a.edited) return false;
  if (!a.link) return false;
  var plan = planItems(settings, day).filter(function (it) { return it.key === a.link; })[0];
  if (!plan) return !!a.auto; /* 予定がもうない日:自動で入ったままなら未修正 */
  var s = toMin(a.start), e = toMin(a.end); if (e <= s) e += 1440;
  return s === plan.start && e === plan.end;
}

/* 期間内の修正済みの通勤の実績 */
export function commuteRecords(settings, days, range) {
  var out = [];
  Object.keys(days || {}).sort().forEach(function (date) {
    if (range.from && date < range.from) return;
    if (range.to && date > range.to) return;
    var day = days[date];
    (day && day.actuals || []).forEach(function (a) {
      if (!isCommute(a) || isUneditedCommute(settings, day, a)) return;
      var k = parseCommuteTitle(a.title); if (!k) return;
      var dep = toMin(a.start), arr = toMin(a.end); if (dep == null || arr == null) return;
      if (arr <= dep) arr += 1440;
      out.push({ date: date, dir: k.dir, mode: k.mode, dep: dep, arr: arr, dur: arr - dep, tags: Array.isArray(a.commuteTags) ? a.commuteTags : [], note: a.note || '' });
    });
  });
  return out;
}
export function uneditedCount(settings, days, range) {
  var n = 0;
  Object.keys(days || {}).forEach(function (date) {
    if (range.from && date < range.from) return;
    if (range.to && date > range.to) return;
    (days[date].actuals || []).forEach(function (a) { if (isUneditedCommute(settings, days[date], a)) n++; });
  });
  return n;
}

/* 件数・平均・最短・最長・ばらつき(標準偏差) */
export function statsOf(durs) {
  var n = durs.length;
  if (!n) return { n: 0, mean: null, min: null, max: null, sd: null };
  var mean = durs.reduce(function (a, b) { return a + b; }, 0) / n;
  var sd = Math.sqrt(durs.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0) / n);
  return { n: n, mean: mean, min: Math.min.apply(null, durs), max: Math.max.apply(null, durs), sd: sd };
}

/* この時刻までに出れば、ratio の割合の日は arriveBy に間に合う(所要時間の ratio 点を引く) */
export function departBy(records, arriveBy, ratio) {
  if (!records.length) return null;
  var d = records.map(function (r) { return r.dur; }).sort(function (a, b) { return a - b; });
  var k = Math.min(d.length, Math.max(1, Math.ceil(ratio * d.length)));
  return arriveBy - d[k - 1];
}

/* 帰りの目安:実際に出た時刻の範囲で30分ごとに、前後30分に出た日の平均所要時間で着く時刻を出す */
export function backGuide(records) {
  if (!records.length) return [];
  var deps = records.map(function (r) { return r.dep; });
  var lo = Math.floor(Math.min.apply(null, deps) / 30) * 30, hi = Math.max.apply(null, deps);
  var all = statsOf(records.map(function (r) { return r.dur; })).mean, out = [];
  for (var t = lo; t <= hi + 15; t += 30) { /* いちばん遅く出た時刻に近い区切りまで */
    var near = records.filter(function (r) { return Math.abs(r.dep - t) <= 30; }).map(function (r) { return r.dur; });
    var m = near.length ? statsOf(near).mean : all;
    out.push({ dep: t, arr: Math.round(t + m) });
  }
  return out;
}

/* 画面用:期間・絞り込みをかけて、行き/帰り × 通勤方法ごとにまとめる */
export function analyzeCommute(settings, days, o) {
  var from = o.period === '1m' ? addDays(o.today, -30) : o.period === '3m' ? addDays(o.today, -91) : null;
  var range = { from: from, to: o.today };
  var ca = settings.commuteAnalysis || { arriveBy: '08:30', ratio: 0.9 };
  var recs = commuteRecords(settings, days, range).filter(function (r) {
    if (!o.includeDetour && r.tags.indexOf('detour') !== -1) return false;
    if (o.excludeDelay && r.tags.indexOf('delay') !== -1) return false;
    if (o.excludeWeather && r.tags.indexOf('weather') !== -1) return false;
    return true;
  });
  var groups = [];
  [['go', 'car'], ['go', 'train'], ['back', 'car'], ['back', 'train']].forEach(function (k) {
    var pts = recs.filter(function (r) { return r.dir === k[0] && r.mode === k[1]; });
    if (!pts.length) return;
    var g = { dir: k[0], mode: k[1], label: LABEL[k[0]][k[1]], points: pts, stats: statsOf(pts.map(function (r) { return r.dur; })), low: pts.length < LOW_DATA };
    if (k[0] === 'go') g.departBy = departBy(pts, toMin(ca.arriveBy), ca.ratio);
    else g.guide = backGuide(pts);
    groups.push(g);
  });
  return { groups: groups, unedited: uneditedCount(settings, days, range), arriveBy: ca.arriveBy, ratio: ca.ratio };
}
