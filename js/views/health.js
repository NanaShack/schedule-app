import { addDays, todayStr, jpDate, hm } from '../lib/date.js';
import { getDay, goalFor } from '../lib/plan.js';
import { Sheet, Seg, Gear } from '../ui/common.js';
import { SleepLog } from './sleeplog.js';
import { weightValue, checkRecordTasks } from '../lib/records.js';
import { buildSeries, shiftAnchor, fmtValue } from '../lib/health.js';
const { html, useState } = window.htmPreact;

/* ---------- ヘルス(体重・歩数・睡眠時間のまとめ/体重・歩数の記録/睡眠の記録) ---------- */
export function Health(props) {
  var sub = props.sub === 'diet' ? 'record' : props.sub === 'record' || props.sub === 'sleep' ? props.sub : 'summary';
  return html`<div class="app">
    <div class="top"><h1 style="margin:0;font-size:22px">ヘルス</h1><${Gear} onClick=${props.onGear} /></div>
    <${Seg} label="表示" value=${sub} onChange=${props.setSub} options=${[['summary', 'まとめ'], ['record', '体重・歩数'], ['sleep', '睡眠']]} />
    ${sub === 'sleep' ? html`<${SleepLog} ...${props} embedded=${true} />` : sub === 'record' ? html`<${Record} ...${props} />` : html`<${Summary} ...${props} />`}
  </div>`;
}

/* まとめ:同じ期間で3つの推移を並べる */
function Summary(props) {
  var s = props.store.state, settings = s.settings, t = todayStr();
  var modeS = useState('week'), mode = modeS[0];
  var anchorS = useState(t), anchor = anchorS[0];
  var periodName = mode === 'week' ? '前週' : mode === 'month' ? '前月' : '前年';
  var cur = mode === 'week' ? 'この週' : mode === 'month' ? 'この月' : 'この年';
  var label = buildSeries(s.days, 'steps', mode, anchor, t).label;
  function diffText(d, metric) {
    if (d == null) return '';
    var sign = d > 0 ? '+' : d < 0 ? '−' : '±', a = Math.abs(d);
    if (metric === 'weight') return sign + (Math.round(a * 10) / 10).toFixed(1) + 'kg';
    if (metric === 'sleep') { var m = Math.round(a); return sign + (m >= 60 ? Math.floor(m / 60) + '時間' + (m % 60 ? (m % 60) + '分' : '') : m + '分'); }
    return sign + Math.round(a).toLocaleString('ja-JP') + '歩';
  }
  function card(metric, title, opts) {
    var r = buildSeries(s.days, metric, mode, anchor, t);
    var d = r.avg != null && r.prevAvg != null ? r.avg - r.prevAvg : null;
    var good = d == null ? null : opts.lowerIsBetter ? d <= 0 : d >= 0;
    return html`<div class="card" style="padding:14px 12px 12px;gap:8px">
      <div class="between" style="padding:0 4px"><span class="h2">${title}</span>${opts.action}</div>
      <div class="stack" style="gap:4px;padding:0 4px">
        <span class="label">${cur}の平均</span>
        <span class="big" style="font-size:26px">${fmtValue(r.avg, metric)}</span>
        <div class="chips" style="gap:6px">
          ${d != null && html`<span class=${good ? 'chip-good' : 'chip-bad'}>${periodName}の平均より ${diffText(d, metric)}</span>`}
          ${metric === 'weight' && r.change != null && html`<span class="muted" style="font-size:12px">${cur}の変化 ${diffText(r.change, 'weight')}(${fmtValue(r.first, 'weight')} → ${fmtValue(r.last, 'weight')})</span>`}
          ${r.avg == null && html`<span class="muted" style="font-size:12px">この期間の記録はまだありません。</span>`}
        </div>
      </div>
      <${MetricChart} bars=${r.bars} metric=${metric} mode=${mode} goal=${opts.goal != null ? opts.goal : null} avg=${r.avg} />
    </div>`;
  }
  return html`<div class="stack" style="gap:14px">
    <div class="card tight" style="gap:8px">
      <${Seg} label="期間" value=${mode} onChange=${function (m) { modeS[1](m); anchorS[1](t); }} options=${[['week', '週'], ['month', '月'], ['year', '年']]} />
      <div class="between"><button class="iconbtn plain" aria-label="前へ" onClick=${function () { anchorS[1](shiftAnchor(mode, anchor, -1)); }}>‹</button><span style="font-size:13px;font-weight:500;text-align:center">${label}</span><button class="iconbtn plain" aria-label="次へ" onClick=${function () { anchorS[1](shiftAnchor(mode, anchor, 1)); }}>›</button></div>
      ${mode === 'year' && html`<span class="muted" style="font-size:11px;text-align:center">グラフは月ごとの平均です</span>`}
    </div>
    ${card('weight', '体重の推移', { lowerIsBetter: true, action: html`<button class="btn small ghost" onClick=${function () { props.setSub('record'); }}>記録する</button>` })}
    ${card('steps', '歩数の推移', { action: html`<button class="btn small ghost" onClick=${function () { props.setSub('record'); }}>記録する</button>` })}
    ${card('sleep', '睡眠時間の推移', { goal: goalFor(settings, t).min, action: html`<button class="btn small ghost" onClick=${function () { props.setSub('sleep'); }}>くわしく</button>` })}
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
    var unit = metric === 'steps' ? 2000 : metric === 'sleep' ? 120 : 500;
    lo = 0; hi = Math.max.apply(null, vals.concat([props.goal || 0, metric === 'steps' ? 8000 : metric === 'sleep' ? 480 : 2000]));
    hi = Math.ceil(hi * 1.1 / unit) * unit;
  }
  var yv = function (v) { return H - (v - lo) / (hi - lo) * H; };
  var ticks = [];
  var stepT = isLine ? Math.max(1, Math.round((hi - lo) / 4)) : metric === 'sleep' ? 120 : (hi / 4);
  for (var t = lo; t <= hi + 0.001; t += stepT) ticks.push(t);
  var n = bars.length;
  var pts = [];
  bars.forEach(function (b, i) { if (b.value != null) pts.push([(i + 0.5) / n * 100, yv(b.value)]); });
  var tickLabel = function (v) { return isLine ? v + '' : metric === 'steps' ? (v >= 1000 ? Math.round(v / 1000) + '千' : Math.round(v)) : metric === 'sleep' ? Math.round(v / 60) + 'h' : Math.round(v); };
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
          ${bars.map(function (b, i) { return b.value != null && html`<span title=${fmtValue(b.value, metric)} style=${'position:absolute;width:' + (b.today ? 10 : 7) + 'px;height:' + (b.today ? 10 : 7) + 'px;border-radius:50%;background:' + (b.today ? 'var(--accent)' : 'var(--surface)') + ';border:2px solid var(--accent);transform:translate(-50%,-50%);left:' + ((i + 0.5) / n * 100) + '%;top:' + yv(b.value) + 'px'}></span>`; })}`
        : html`<div style=${'position:absolute;inset:0;display:grid;align-items:end;gap:' + gap + 'px;grid-template-columns:repeat(' + n + ',minmax(0,1fr))'}>
            ${bars.map(function (b) { return html`<div style="display:flex;justify-content:center;align-items:flex-end;height:100%"><div title=${b.value != null ? fmtValue(b.value, metric) : '記録なし'} style=${'width:100%;max-width:22px;border-radius:5px 5px 0 0;height:' + (b.value ? (b.value - lo) / (hi - lo) * H : 0) + 'px;background:' + (b.today ? 'var(--accent)' : '#ACAFD4')}></div></div>`; })}
          </div>`}
        ${props.goal != null && props.goal >= lo && props.goal <= hi && html`<div style=${'position:absolute;left:0;right:0;border-top:2px dashed var(--now);top:' + yv(props.goal) + 'px'}></div>`}
        ${props.avg != null && html`<div style=${'position:absolute;left:0;right:0;border-top:2px solid var(--fg);opacity:.75;top:' + yv(props.avg) + 'px'}></div>`}
      </div>
    </div>
    <div class="row" style="gap:6px">
      <div style="width:30px;flex:none"></div>
      <div style=${'flex-grow:1;min-width:0;display:grid;text-align:center;gap:' + gap + 'px;grid-template-columns:repeat(' + n + ',minmax(0,1fr))'}>
        ${bars.map(function (b) { return html`<span class="stack" style="gap:1px;min-width:0"><span style="font-size:11px;font-weight:500;white-space:nowrap">${b.label}</span>${props.mode === 'week' && html`<span class="num" style="font-size:9px;color:var(--fg-2);white-space:nowrap">${b.value != null ? (metric === 'weight' ? b.value.toFixed(1) : metric === 'steps' ? (b.value >= 1000 ? (b.value / 1000).toFixed(1) + '千' : b.value) : metric === 'sleep' ? hm(b.value) : Math.round(b.value)) : '-'}</span>`}</span>`; })}
      </div>
    </div>
  </div>`;
}

/* 体重・歩数の記録(日付を戻して前の日も直せる) */
function Record(props) {
  var s = props.store.state;
  var dateS = useState(todayStr()), date = dateS[0];
  var day = getDay(s.days, date), prev = getDay(s.days, addDays(date, -1));
  var sheet = useState(null);
  var t = todayStr();
  var stepsPrevDiff = typeof day.steps === 'number' && typeof prev.steps === 'number' ? day.steps - prev.steps : null;
  var w = weightValue(day), pw = weightValue(prev), wd = w != null && pw != null ? Math.round((w - pw) * 10) / 10 : null;
  function saveNumber(field, v) { props.store.setDay(date, function (d) { d[field] = v; return v == null ? d : checkRecordTasks(d, field, Date.now()); }); }
  return html`<div class="stack" style="gap:14px">
    <div class="between">
      <div class="datenav">
        <button class="iconbtn plain" aria-label="前の日" onClick=${function () { dateS[1](addDays(date, -1)); }}>‹</button>
        <span class="title" style="font-size:18px">${jpDate(date)}</span>
        <button class="iconbtn plain" aria-label="次の日" onClick=${function () { dateS[1](addDays(date, 1)); }}>›</button>
        ${date !== t && html`<button class="todaybtn" onClick=${function () { dateS[1](t); }}>今日</button>`}
      </div>
    </div>
    <button class="card" style="border:none;text-align:left;gap:4px" onClick=${function () { sheet[1]({ type: 'weight' }); }}>
      <span class="between label">体重<span style="color:var(--accent);font-weight:700">${w != null ? '編集' : '入力'}</span></span>
      <span class="big">${w != null ? html`${w.toFixed(1)}<small>kg</small>` : '--'}</span>
      ${wd != null && html`<span style="font-size:12px;font-weight:500" class=${wd <= 0 ? 't-good' : 't-bad'}>前日より ${wd > 0 ? '+' : wd < 0 ? '−' : '±'}${Math.abs(wd).toFixed(1)}kg</span>`}
    </button>
    <button class="card" style="border:none;text-align:left;gap:4px" onClick=${function () { sheet[1]({ type: 'steps' }); }}>
      <span class="between label">歩数<span style="color:var(--accent);font-weight:700">${typeof day.steps === 'number' ? '編集' : '入力'}</span></span>
      <span class="big">${typeof day.steps === 'number' ? html`${day.steps.toLocaleString('ja-JP')}<small>歩</small>` : '--'}</span>
      ${stepsPrevDiff != null && html`<span style="font-size:12px;font-weight:500" class=${stepsPrevDiff >= 0 ? 't-good' : 't-bad'}>前日より ${stepsPrevDiff > 0 ? '+' : stepsPrevDiff < 0 ? '−' : '±'}${Math.abs(stepsPrevDiff).toLocaleString('ja-JP')}歩</span>`}
      <span class="muted" style="font-size:11px">iPhoneのヘルスケアの歩数を入力</span>
    </button>
    <button class="btn sub" onClick=${function () { props.setSub('summary'); }}>推移を見る(まとめ)</button>
    ${sheet[0] && sheet[0].type === 'steps' && html`<${NumberSheet} title=${jpDate(date) + 'の歩数'} label="歩数" unit="歩" step="1" decimal=${false} value=${day.steps} placeholder="8000" note="iPhoneの「ヘルスケア」→「歩数」で、その日の合計を見て入力します。"
      onSave=${function (v) { saveNumber('steps', Math.round(v)); props.toast('歩数を記録しました'); }} onClear=${function () { saveNumber('steps', null); }} onClose=${function () { sheet[1](null); }} />`}
    ${sheet[0] && sheet[0].type === 'weight' && html`<${NumberSheet} title=${jpDate(date) + 'の体重'} label="体重" unit="kg" step="0.1" decimal=${true} value=${w} placeholder="60.0" note="毎朝同じタイミング(起きてトイレのあと)に量ると比べやすいです。"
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
