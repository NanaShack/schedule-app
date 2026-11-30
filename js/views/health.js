import { DOW, ymd, parse, addDays, todayStr, jpDate } from '../lib/date.js';
import { getDay } from '../lib/plan.js';
import { avg } from '../lib/sleep.js';
import { Sheet, Seg, Gear } from '../ui/common.js';
import { SleepLog } from './sleeplog.js';
import { weightValue } from '../lib/records.js';
const { html, useState } = window.htmPreact;

/* ---------- ヘルス（睡眠・歩数） ---------- */
export function metricValue(days, date, metric) {
  var d = days[date];
  if (!d) return null;
  return typeof d.steps === 'number' ? d.steps : null;
}
export function fmtMetric(v, metric) {
  if (v == null) return '--';
  return Math.round(v).toLocaleString('ja-JP') + '歩';
}
export function fmtDiff(d, metric) {
  if (d == null) return '';
  var s = d > 0 ? '+' : d < 0 ? '−' : '±';
  return s + Math.round(Math.abs(d)).toLocaleString('ja-JP') + '歩';
}

export function Health(props) {
  return html`<div class="app">
    <div class="top"><h1 style="margin:0;font-size:22px">ヘルス</h1><${Gear} onClick=${props.onGear} /></div>
    <${Seg} label="表示" value=${props.sub} onChange=${props.setSub} options=${[['sleep', '睡眠'], ['diet', '歩数']]} />
    ${props.sub === 'sleep' ? html`<${SleepLog} ...${props} embedded=${true} />` : html`<${Diet} ...${props} />`}
  </div>`;
}

export function MetricChart(props) {
  // props: bars [{label, value, today}], metric, goal, avg, mode
  var metric = props.metric, bars = props.bars, H = 170;
  var vals = bars.map(function (b) { return b.value; }).filter(function (v) { return v != null; });
  var isLine = metric === 'weight';
  var lo, hi;
  if (isLine) {
    var pool = vals.concat(props.goal != null ? [props.goal] : []);
    if (!pool.length) pool = [60];
    lo = Math.floor(Math.min.apply(null, pool) - 1); hi = Math.ceil(Math.max.apply(null, pool) + 1);
    if (hi - lo < 4) { var mid = (hi + lo) / 2; lo = Math.floor(mid - 2); hi = Math.ceil(mid + 2); }
  } else {
    lo = 0; hi = Math.max.apply(null, vals.concat([props.goal || 0, metric === 'steps' ? 8000 : 2000]));
    hi = Math.ceil(hi * 1.1 / (metric === 'steps' ? 2000 : 500)) * (metric === 'steps' ? 2000 : 500);
  }
  var yv = function (v) { return H - (v - lo) / (hi - lo) * H; };
  var ticks = [];
  var stepT = isLine ? Math.max(1, Math.round((hi - lo) / 4)) : (hi / 4);
  for (var t = lo; t <= hi + 0.001; t += stepT) ticks.push(t);
  var n = bars.length;
  var pts = [];
  bars.forEach(function (b, i) { if (b.value != null) pts.push([(i + 0.5) / n * 100, yv(b.value)]); });
  var tickLabel = function (v) { return isLine ? v + '' : metric === 'steps' ? (v >= 1000 ? Math.round(v / 1000) + '千' : Math.round(v)) : Math.round(v); };
  var gap = n > 12 ? 2 : 6;
  return html`<div class="stack" style="gap:6px">
    <div class="row" style="gap:14px;font-size:11px;color:var(--fg-2);padding-left:4px">
      ${props.goal != null && html`<span class="row" style="gap:4px"><span style="width:14px;border-top:2px dashed var(--now)"></span>目標</span>`}
      ${props.avg != null && html`<span class="row" style="gap:4px"><span style="width:14px;border-top:2px solid var(--fg)"></span>平均</span>`}
    </div>
    <div class="row" style="gap:6px;align-items:flex-start">
      <div style=${'position:relative;width:30px;flex:none;height:' + H + 'px'} class="num">
        ${ticks.map(function (v) { return html`<span style=${'position:absolute;right:0;font-size:10px;color:var(--muted);top:' + (yv(v) - 7) + 'px'}>${tickLabel(v)}</span>`; })}
      </div>
      <div style=${'position:relative;flex-grow:1;min-width:0;height:' + H + 'px;border-bottom:1px solid var(--line)'}>
        ${ticks.map(function (v) { return html`<div style=${'position:absolute;left:0;right:0;border-top:1px solid var(--line-2);top:' + yv(v) + 'px'}></div>`; })}
        ${isLine ? html`
          <svg viewBox=${'0 0 100 ' + H} preserveAspectRatio="none" style=${'position:absolute;inset:0;width:100%;height:' + H + 'px;overflow:visible'} aria-hidden="true">
            ${pts.length > 1 && html`<polyline points=${pts.map(function (p) { return p[0] + ',' + p[1]; }).join(' ')} fill="none" stroke="var(--accent)" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"></polyline>`}
          </svg>
          ${bars.map(function (b, i) { return b.value != null && html`<span title=${fmtMetric(b.value, metric)} style=${'position:absolute;width:' + (b.today ? 10 : 7) + 'px;height:' + (b.today ? 10 : 7) + 'px;border-radius:50%;background:' + (b.today ? 'var(--accent)' : 'var(--surface)') + ';border:2px solid var(--accent);transform:translate(-50%,-50%);left:' + ((i + 0.5) / n * 100) + '%;top:' + yv(b.value) + 'px'}></span>`; })}`
        : html`<div style=${'position:absolute;inset:0;display:grid;align-items:end;gap:' + gap + 'px;grid-template-columns:repeat(' + n + ',minmax(0,1fr))'}>
            ${bars.map(function (b) { return html`<div style="display:flex;justify-content:center;align-items:flex-end;height:100%"><div title=${b.value != null ? fmtMetric(b.value, metric) : '記録なし'} style=${'width:100%;max-width:22px;border-radius:5px 5px 0 0;height:' + (b.value ? (b.value - lo) / (hi - lo) * H : 0) + 'px;background:' + (b.today ? 'var(--accent)' : '#ACAFD4')}></div></div>`; })}
          </div>`}
        ${props.goal != null && props.goal >= lo && props.goal <= hi && html`<div style=${'position:absolute;left:0;right:0;border-top:2px dashed var(--now);top:' + yv(props.goal) + 'px'}></div>`}
        ${props.avg != null && html`<div style=${'position:absolute;left:0;right:0;border-top:2px solid var(--fg);opacity:.75;top:' + yv(props.avg) + 'px'}></div>`}
      </div>
    </div>
    <div class="row" style="gap:6px">
      <div style="width:30px;flex:none"></div>
      <div style=${'flex-grow:1;min-width:0;display:grid;text-align:center;gap:' + gap + 'px;grid-template-columns:repeat(' + n + ',minmax(0,1fr))'}>
        ${bars.map(function (b) { return html`<span class="stack" style="gap:1px;min-width:0"><span style="font-size:11px;font-weight:500;white-space:nowrap">${b.label}</span>${props.mode === 'week' && html`<span class="num" style="font-size:9px;color:var(--fg-2);white-space:nowrap">${b.value != null ? (metric === 'weight' ? b.value.toFixed(1) : metric === 'steps' ? (b.value >= 1000 ? (b.value / 1000).toFixed(1) + '千' : b.value) : Math.round(b.value)) : '-'}</span>`}</span>`; })}
      </div>
    </div>
  </div>`;
}

export function Diet(props) {
  var s = props.store.state, settings = s.settings;
  var dateS = useState(todayStr()), date = dateS[0];
  var day = getDay(s.days, date), prev = getDay(s.days, addDays(date, -1));
  var sheet = useState(null);
  var metric = 'steps';
  var modeS = useState('week'), mode = modeS[0];
  var anchorS = useState(todayStr()), anchor = anchorS[0];
  var t = todayStr();

  var stepsPrevDiff = typeof day.steps === 'number' && typeof prev.steps === 'number' ? day.steps - prev.steps : null;

  function range(m, a) {
    if (m === 'week') { var l = []; for (var i = 6; i >= 0; i--) l.push(addDays(a, -i)); return l; }
    var d = parse(a), y = d.getFullYear(), mo = d.getMonth(), n = new Date(y, mo + 1, 0).getDate(), r = [];
    for (var k = 1; k <= n; k++) r.push(ymd(new Date(y, mo, k)));
    return r;
  }
  function shift(n) {
    if (mode === 'week') anchorS[1](addDays(anchor, 7 * n));
    else if (mode === 'month') { var d = parse(anchor); anchorS[1](ymd(new Date(d.getFullYear(), d.getMonth() + n, 1))); }
    else { var d2 = parse(anchor); anchorS[1](ymd(new Date(d2.getFullYear() + n, 0, 1))); }
  }
  var bars = [], label = '', cur = [], prevVals = [];
  if (mode === 'year') {
    var yr = parse(anchor).getFullYear(); label = yr + '年';
    for (var mo = 0; mo < 12; mo++) {
      var vs = range('month', ymd(new Date(yr, mo, 1))).map(function (d) { return metricValue(s.days, d, metric); }).filter(function (v) { return v != null; });
      bars.push({ label: String(mo + 1), value: avg(vs), today: yr === new Date().getFullYear() && mo === new Date().getMonth() });
      cur = cur.concat(vs);
    }
    for (var pm = 0; pm < 12; pm++) prevVals = prevVals.concat(range('month', ymd(new Date(yr - 1, pm, 1))).map(function (d) { return metricValue(s.days, d, metric); }).filter(function (v) { return v != null; }));
  } else {
    var dates = range(mode, anchor);
    label = mode === 'week' ? jpDate(dates[0]) + ' 〜 ' + jpDate(dates[6]) : parse(anchor).getFullYear() + '年' + (parse(anchor).getMonth() + 1) + '月';
    dates.forEach(function (d, i) {
      var v = metricValue(s.days, d, metric);
      bars.push({ label: mode === 'week' ? DOW[parse(d).getDay()] : (i % 5 === 0 || i === dates.length - 1 ? String(parse(d).getDate()) : ''), value: v, today: d === t });
      if (v != null) cur.push(v);
    });
    var pd = mode === 'week' ? range('week', addDays(anchor, -7)) : range('month', ymd(new Date(parse(anchor).getFullYear(), parse(anchor).getMonth() - 1, 1)));
    prevVals = pd.map(function (d) { return metricValue(s.days, d, metric); }).filter(function (v) { return v != null; });
  }
  var curAvg = avg(cur), prevAvg = avg(prevVals);
  var periodName = mode === 'week' ? '前週' : mode === 'month' ? '前月' : '前年';
  // 歩数は増えるとよい
  function tone(d) { if (d == null) return ''; return d >= 0 ? 'chip-good' : 'chip-bad'; }

  function saveNumber(field, v) {
    props.store.setDay(date, function (d) { d[field] = v; return d; });
  }

  return html`<div class="stack" style="gap:14px">
    <div class="between">
      <div class="datenav">
        <button class="iconbtn plain" aria-label="前の日" onClick=${function () { dateS[1](addDays(date, -1)); }}>‹</button>
        <span class="title" style="font-size:18px">${jpDate(date)}</span>
        <button class="iconbtn plain" aria-label="次の日" onClick=${function () { dateS[1](addDays(date, 1)); }}>›</button>
        ${date !== t && html`<button class="todaybtn" onClick=${function () { dateS[1](t); }}>今日</button>`}
      </div>
    </div>

      <button class="card" style="border:none;text-align:left;gap:4px" onClick=${function () { sheet[1]({ type: 'steps' }); }}>
        <span class="between label">歩数<span style="color:var(--accent);font-weight:700">${typeof day.steps === 'number' ? '編集' : '入力'}</span></span>
        <span class="big">${typeof day.steps === 'number' ? html`${day.steps.toLocaleString('ja-JP')}<small>歩</small>` : '--'}</span>
        ${stepsPrevDiff != null && html`<span style="font-size:12px;font-weight:500" class=${stepsPrevDiff >= 0 ? 't-good' : 't-bad'}>前日より ${fmtDiff(stepsPrevDiff, 'steps')}</span>`}
        <span class="muted" style="font-size:11px">iPhoneのヘルスケアの歩数を入力</span>
      </button>
      ${(function () {
        var w = weightValue(day), pw = weightValue(prev), wd = w != null && pw != null ? Math.round((w - pw) * 10) / 10 : null;
        return html`<button class="card" style="border:none;text-align:left;gap:4px" onClick=${function () { sheet[1]({ type: 'weight' }); }}>
          <span class="between label">体重<span style="color:var(--accent);font-weight:700">${w != null ? '編集' : '入力'}</span></span>
          <span class="big">${w != null ? html`${w.toFixed(1)}<small>kg</small>` : '--'}</span>
          ${wd != null && html`<span style="font-size:12px;font-weight:500" class=${wd <= 0 ? 't-good' : 't-bad'}>前日より ${wd > 0 ? '+' : wd < 0 ? '−' : '±'}${Math.abs(wd).toFixed(1)}kg</span>`}
        </button>`;
      })()}

    <div class="card" style="padding:14px 12px 12px">
      <${Seg} label="期間" value=${mode} onChange=${function (m) { modeS[1](m); anchorS[1](todayStr()); }} options=${[['week', '週'], ['month', '月'], ['year', '年']]} />
      <div class="between"><button class="iconbtn plain" aria-label="前へ" onClick=${function () { shift(-1); }}>‹</button><span style="font-size:13px;font-weight:500;text-align:center">${label}</span><button class="iconbtn plain" aria-label="次へ" onClick=${function () { shift(1); }}>›</button></div>
      <div class="stack" style="gap:6px;padding:0 4px">
        <span class="label">${mode === 'week' ? 'この週' : mode === 'month' ? 'この月' : 'この年'}の平均</span>
        <span class="big" style="font-size:28px">${fmtMetric(curAvg, metric)}</span>
        <div class="chips" style="gap:6px">
          ${curAvg != null && prevAvg != null && html`<span class=${tone(curAvg - prevAvg) || 'chip-good'}>${periodName}の平均より ${fmtDiff(curAvg - prevAvg, metric)}</span>`}
          ${curAvg == null && html`<span class="muted" style="font-size:12px">この期間の記録はまだありません。</span>`}
        </div>
      </div>
      <${MetricChart} bars=${bars} metric=${metric} mode=${mode} goal=${null} avg=${curAvg} />
      ${mode === 'year' && html`<span class="muted" style="font-size:11px;padding-left:4px">月ごとの平均です</span>`}
    </div>

    ${sheet[0] && sheet[0].type === 'steps' && html`<${NumberSheet} title=${jpDate(date) + 'の歩数'} label="歩数" unit="歩" step="1" decimal=${false} value=${day.steps} placeholder="8000" note="iPhoneの「ヘルスケア」→「歩数」で、その日の合計を見て入力します。"
      onSave=${function (v) { saveNumber('steps', Math.round(v)); props.toast('歩数を記録しました'); }} onClear=${function () { saveNumber('steps', null); }} onClose=${function () { sheet[1](null); }} />`}
    ${sheet[0] && sheet[0].type === 'weight' && html`<${NumberSheet} title=${jpDate(date) + 'の体重'} label="体重" unit="kg" step="0.1" decimal=${true} value=${weightValue(day)} placeholder="60.0" note="毎朝同じタイミング(起きてトイレのあと)に量ると比べやすいです。"
      onSave=${function (v) { saveNumber('weight', v); props.toast('体重を記録しました'); }} onClear=${function () { saveNumber('weight', null); }} onClose=${function () { sheet[1](null); }} />`}
  </div>`;
}

export function NumberSheet(props) {
  var f = useState(props.value != null ? String(props.value) : '');
  var num = parseFloat(String(f[0]).replace(',', '.'));
  var ok = !isNaN(num) && num > 0;
  function save() { if (!ok) return; props.onSave(props.decimal ? Math.round(num * 10) / 10 : Math.round(num)); props.onClose(); }
  return html`<${Sheet} title=${props.title} onClose=${props.onClose}>
    <h2 class="h2" style="font-size:18px">${props.title}</h2>
    ${props.note && html`<p class="muted" style="margin:0;font-size:12px;line-height:1.6">${props.note}</p>`}
    <div class="row" style="gap:10px">
      <label class="sr" for="num-in">${props.label}</label>
      <input id="num-in" class="input num" style="font-size:24px;font-weight:600;text-align:right" type="number" inputmode=${props.decimal ? 'decimal' : 'numeric'} step=${props.step} min="0"
        value=${f[0]} placeholder=${props.placeholder} onInput=${function (e) { f[1](e.target.value); }} onKeyDown=${function (e) { if (e.key === 'Enter') save(); }} />
      <span style="font-size:16px;font-weight:700">${props.unit}</span>
    </div>
    <div class="btns"><button class="btn sub" onClick=${props.onClose}>キャンセル</button><button class="btn" style=${ok ? '' : 'opacity:.5'} onClick=${save}>保存</button></div>
    ${props.value != null && html`<button class="btn danger" onClick=${function () { props.onClear(); props.onClose(); }}>記録を消す</button>`}
  </${Sheet}>`;
}
