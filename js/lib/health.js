/* ヘルスのまとめ:体重・歩数・睡眠時間の推移(週/月/年) */
import { DOW, pad, ymd, parse, addDays, jpDate } from './date.js';
import { sleepFor, avg } from './sleep.js';
import { weightValue } from './records.js';

export var METRICS = ['weight', 'steps', 'sleep'];

export function metricValue(days, date, metric) {
  var d = days[date];
  if (metric === 'sleep') { var x = sleepFor(days, date); return x ? x.min : null; }
  if (!d) return null;
  if (metric === 'weight') return weightValue(d);
  return typeof d.steps === 'number' ? d.steps : null;
}

function monthDates(y, mo) { var n = new Date(y, mo + 1, 0).getDate(), r = []; for (var k = 1; k <= n; k++) r.push(ymd(new Date(y, mo, k))); return r; }
function weekDates(a) { var l = []; for (var i = 6; i >= 0; i--) l.push(addDays(a, -i)); return l; }

export function shiftAnchor(mode, anchor, n) {
  var d = parse(anchor);
  if (mode === 'week') return addDays(anchor, 7 * n);
  if (mode === 'month') return ymd(new Date(d.getFullYear(), d.getMonth() + n, 1));
  return ymd(new Date(d.getFullYear() + n, 0, 1));
}

/* 期間のグラフ用の値。year は月ごとの平均。first/last/change は期間内の最初と最後の記録(体重の増減用) */
export function buildSeries(days, metric, mode, anchor, today) {
  var val = function (d) { return metricValue(days, d, metric); };
  var have = function (v) { return v != null; };
  var bars = [], label, all = [], prevVals;
  var a = parse(anchor), y = a.getFullYear();
  if (mode === 'year') {
    label = y + '年';
    var tm = parse(today);
    for (var mo = 0; mo < 12; mo++) {
      var vs = monthDates(y, mo).map(val);
      var got = vs.filter(have);
      bars.push({ label: String(mo + 1), value: avg(got), today: tm.getFullYear() === y && tm.getMonth() === mo });
      all = all.concat(vs);
    }
    prevVals = [];
    for (var pm = 0; pm < 12; pm++) prevVals = prevVals.concat(monthDates(y - 1, pm).map(val));
  } else {
    var dates = mode === 'week' ? weekDates(anchor) : monthDates(y, a.getMonth());
    label = mode === 'week' ? jpDate(dates[0]) + ' 〜 ' + jpDate(dates[6]) : y + '年' + (a.getMonth() + 1) + '月';
    dates.forEach(function (d, i) {
      var v = val(d);
      bars.push({ label: mode === 'week' ? DOW[parse(d).getDay()] : (i % 5 === 0 || i === dates.length - 1 ? String(parse(d).getDate()) : ''), value: v, today: d === today });
      all.push(v);
    });
    prevVals = (mode === 'week' ? weekDates(addDays(anchor, -7)) : monthDates(a.getMonth() === 0 ? y - 1 : y, (a.getMonth() + 11) % 12)).map(val);
  }
  var got2 = all.filter(have);
  var first = got2.length ? got2[0] : null, last = got2.length ? got2[got2.length - 1] : null;
  return { label: label, bars: bars, avg: avg(got2), prevAvg: avg(prevVals.filter(have)), first: first, last: last, change: got2.length > 1 ? last - first : null };
}

export function fmtValue(v, metric) {
  if (v == null) return '--';
  if (metric === 'weight') return (Math.round(v * 10) / 10).toFixed(1) + 'kg';
  if (metric === 'sleep') { var m = Math.round(v); return Math.floor(m / 60) + '時間' + pad(m % 60) + '分'; }
  return Math.round(v).toLocaleString('ja-JP') + '歩';
}
