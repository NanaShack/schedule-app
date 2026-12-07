import { DOW, pad, ymd, parse, addDays, todayStr, toMin, hm, dur, signed, jpDate } from '../lib/date.js';
import { goalFor } from '../lib/plan.js';
import { sleepFor, clockOf, avg } from '../lib/sleep.js';
import { I, ART, Sheet, Seg } from '../ui/common.js';
const { html, useState } = window.htmPreact;

/* ---------- 睡眠の記録 ---------- */
export function SleepLog(props) {
  var s = props.store.state, settings = s.settings;
  var modeS = useState('week'), mode = modeS[0];
  var anchorS = useState(todayStr()), anchor = anchorS[0];
  var t = todayStr();
  function range(m, a) {
    if (m === 'week') { var list = []; for (var i = 6; i >= 0; i--) list.push(addDays(a, -i)); return list; }
    if (m === 'month') { var d = parse(a), y = d.getFullYear(), mo = d.getMonth(), n = new Date(y, mo + 1, 0).getDate(), r = []; for (var k = 1; k <= n; k++) r.push(ymd(new Date(y, mo, k))); return r; }
    return null;
  }
  function shift(n) {
    if (mode === 'week') anchorS[1](addDays(anchor, 7 * n));
    else if (mode === 'month') { var d = parse(anchor); anchorS[1](ymd(new Date(d.getFullYear(), d.getMonth() + n, 1))); }
    else { var d2 = parse(anchor); anchorS[1](ymd(new Date(d2.getFullYear() + n, 0, 1))); }
  }
  var bars = [], label = '', prevAvg = null, cur = [];
  if (mode === 'year') {
    var yr = parse(anchor).getFullYear();
    label = yr + '年';
    for (var mo = 0; mo < 12; mo++) {
      var ds = range('month', ymd(new Date(yr, mo, 1))).map(function (d) { var x = sleepFor(s.days, d); return x ? x.min : null; }).filter(function (v) { return v != null; });
      var a = avg(ds);
      bars.push({ label: (mo + 1) + '', value: a, sub: a != null ? hm(a) : '' });
      cur = cur.concat(ds);
    }
    var prevY = [];
    for (var pm = 0; pm < 12; pm++) prevY = prevY.concat(range('month', ymd(new Date(yr - 1, pm, 1))).map(function (d) { var x = sleepFor(s.days, d); return x ? x.min : null; }).filter(function (v) { return v != null; }));
    prevAvg = avg(prevY);
  } else {
    var dates = range(mode, anchor);
    label = mode === 'week' ? jpDate(dates[0]) + ' 〜 ' + jpDate(dates[6]) : parse(anchor).getFullYear() + '年' + (parse(anchor).getMonth() + 1) + '月';
    dates.forEach(function (d, i) {
      var x = sleepFor(s.days, d);
      var prevX = sleepFor(s.days, addDays(d, -1));
      bars.push({ label: mode === 'week' ? DOW[parse(d).getDay()] : (i % 5 === 0 || i === dates.length - 1 ? String(parse(d).getDate()) : ''), value: x ? x.min : null, sub: mode === 'week' && x ? hm(x.min) : '', diff: mode === 'week' && x && prevX ? x.min - prevX.min : null, date: d, today: d === t });
      if (x) cur.push(x.min);
    });
    var prevDates = mode === 'week' ? range('week', addDays(anchor, -7)) : range('month', ymd(new Date(parse(anchor).getFullYear(), parse(anchor).getMonth() - 1, 1)));
    prevAvg = avg(prevDates.map(function (d) { var x = sleepFor(s.days, d); return x ? x.min : null; }).filter(function (v) { return v != null; }));
  }
  var curAvg = avg(cur);
  var goalW = goalFor(settings, '2026-11-17').min, goalH = goalFor(settings, '2026-11-15').min;
  var goalAvg = mode === 'year' ? (goalW * 5 + goalH * 2) / 7 : avg((range(mode, anchor) || []).map(function (d) { return goalFor(settings, d, s.days).min; })) || goalW;
  var last = sleepFor(s.days, t), lastPrev = sleepFor(s.days, addDays(t, -1));
  var beds = [], wakes = [], longest = null, shortest = null;
  (mode === 'year' ? [] : range(mode, anchor)).forEach(function (d) {
    var x = sleepFor(s.days, d); if (!x) return;
    var b = clockOf(x.bed); if (b < 12 * 60) b += 1440; beds.push(b); wakes.push(clockOf(x.wake));
    if (!longest || x.min > longest.min) longest = { min: x.min, date: d };
    if (!shortest || x.min < shortest.min) shortest = { min: x.min, date: d };
  });
  var maxV = Math.max(9 * 60, Math.max.apply(null, bars.map(function (b) { return b.value || 0; }).concat([goalAvg])) + 30);
  var H = 170;
  var yv = function (v) { return H - v / maxV * H; };
  var goalS = useState(false);

  return html`<div class=${props.embedded ? 'stack' : 'app'} style=${props.embedded ? 'gap:14px' : ''}>
    ${!props.embedded && html`<div class="top"><div class="row" style="gap:4px;margin-left:-10px"><button class="iconbtn plain" aria-label="戻る" onClick=${props.onBack}>${I.back}</button><h1 style="margin:0;font-size:20px">睡眠の記録</h1></div></div>`}
    <${Seg} label="期間" value=${mode} onChange=${function (m) { modeS[1](m); anchorS[1](todayStr()); }} options=${[['week', '週'], ['month', '月'], ['year', '年']]} />
    <div class="between"><button class="iconbtn plain" aria-label="前へ" onClick=${function () { shift(-1); }}>‹</button><span style="font-size:14px;font-weight:500;text-align:center">${label}</span><button class="iconbtn plain" aria-label="次へ" onClick=${function () { shift(1); }}>›</button></div>
    <div class="card">
      <div class="between" style="align-items:flex-start">
        <div class="stack"><span class="label">${mode === 'week' ? 'この週' : mode === 'month' ? 'この月' : 'この年'}の平均睡眠</span>
          <span class="big" style="font-size:34px">${curAvg != null ? html`${Math.floor(curAvg / 60)}<small style="font-size:18px">h</small>${pad(Math.round(curAvg) % 60)}<small style="font-size:18px">m</small>` : '--'}</span></div>
        ${ART.sleepy}
      </div>
      <div class="chips" style="gap:6px">
        ${curAvg != null && prevAvg != null && html`<span class=${curAvg >= prevAvg ? 'chip-good' : 'chip-bad'}>${mode === 'week' ? '前週' : mode === 'month' ? '前月' : '前年'}の平均より ${signed(curAvg - prevAvg)}</span>`}
        ${curAvg != null && html`<span class=${curAvg >= goalAvg ? 'chip-good' : 'chip-bad'}>目標より ${signed(curAvg - goalAvg)}</span>`}
        ${curAvg == null && html`<span class="muted" style="font-size:12px">この期間の記録はまだありません。ホームの「寝る」「起きた」を押すと記録されます。</span>`}
      </div>
      <div class="between" style="border-top:1px solid var(--line-2);padding-top:10px;flex-wrap:wrap">
        <span style="font-size:13px">昨夜 <span class="num" style="font-weight:600">${last ? dur(last.min) : '--'}</span>${last && lastPrev && html`<span class=${last.min >= lastPrev.min ? 't-good' : 't-bad'} style="font-weight:500;margin-left:8px">前日より ${signed(last.min - lastPrev.min)}</span>`}</span>
        <button class="btn small ghost" onClick=${function () { goalS[1](true); }}>目標を変更</button>
      </div>
    </div>
    <div class="card" style="padding:16px 12px 12px">
      <div class="row" style="gap:14px;font-size:11px;color:var(--fg-2);padding-left:4px">
        <span class="row" style="gap:4px"><span style="width:14px;border-top:2px dashed var(--now)"></span>目標</span>
        <span class="row" style="gap:4px"><span style="width:14px;border-top:2px solid var(--fg)"></span>平均</span>
      </div>
      <div class="row" style="gap:6px;align-items:flex-start">
        <div style=${'position:relative;width:26px;flex:none;height:' + H + 'px'} class="num">
          ${[0, 3, 6, 9].filter(function (h) { return h * 60 <= maxV; }).map(function (h) { return html`<span style=${'position:absolute;right:0;font-size:10px;color:var(--muted);top:' + (yv(h * 60) - 7) + 'px'}>${h}h</span>`; })}
        </div>
        <div style=${'position:relative;flex-grow:1;min-width:0;height:' + H + 'px;border-bottom:1px solid var(--line)'}>
          ${[3, 6, 9].filter(function (h) { return h * 60 <= maxV; }).map(function (h) { return html`<div style=${'position:absolute;left:0;right:0;border-top:1px solid var(--line-2);top:' + yv(h * 60) + 'px'}></div>`; })}
          <div style=${'position:absolute;inset:0;display:grid;align-items:end;gap:' + (bars.length > 12 ? 2 : 6) + 'px;grid-template-columns:repeat(' + bars.length + ',minmax(0,1fr))'}>
            ${bars.map(function (b, i) { return html`<div style="display:flex;justify-content:center;align-items:flex-end;height:100%"><div title=${b.value != null ? dur(b.value) : '記録なし'} style=${'width:100%;max-width:22px;border-radius:5px 5px 0 0;height:' + (b.value ? b.value / maxV * H : 0) + 'px;background:' + (b.today || (mode === 'year' && i === new Date().getMonth()) ? 'var(--accent)' : '#ACAFD4')}></div></div>`; })}
          </div>
          <div style=${'position:absolute;left:0;right:0;border-top:2px dashed var(--now);top:' + yv(goalAvg) + 'px'}></div>
          ${curAvg != null && html`<div style=${'position:absolute;left:0;right:0;border-top:2px solid var(--fg);top:' + yv(curAvg) + 'px'}></div>`}
        </div>
      </div>
      <div class="row" style="gap:6px">
        <div style="width:26px;flex:none"></div>
        <div style=${'flex-grow:1;min-width:0;display:grid;text-align:center;gap:' + (bars.length > 12 ? 2 : 6) + 'px;grid-template-columns:repeat(' + bars.length + ',minmax(0,1fr))'}>
          ${bars.map(function (b) { return html`<span class="stack" style="gap:1px;min-width:0"><span style="font-size:11px;font-weight:500;white-space:nowrap">${b.label}</span>${mode === 'week' && html`<span class="num" style="font-size:10px;color:var(--fg-2)">${b.sub || '-'}</span><span class=${'num ' + (b.diff == null ? '' : b.diff >= 0 ? 't-good' : 't-bad')} style="font-size:10px;font-weight:600">${b.diff == null ? '' : (b.diff > 0 ? '+' : b.diff < 0 ? '−' : '±') + Math.abs(b.diff)}</span>`}</span>`; })}
        </div>
      </div>
      ${mode === 'week' && html`<span class="muted" style="font-size:11px;padding-left:4px">下の段の数字は前日との差（分）</span>`}
      ${mode === 'year' && html`<span class="muted" style="font-size:11px;padding-left:4px">月ごとの平均です</span>`}
    </div>
    ${mode !== 'year' && html`<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">
      <div class="card tight" style="gap:2px"><span class="label" style="font-size:11px">平均の就寝</span><span class="num" style="font-size:18px;font-weight:600">${beds.length ? hm(avg(beds)) : '--'}</span></div>
      <div class="card tight" style="gap:2px"><span class="label" style="font-size:11px">平均の起床</span><span class="num" style="font-size:18px;font-weight:600">${wakes.length ? hm(avg(wakes)) : '--'}</span></div>
      <div class="card tight" style="gap:2px"><span class="label" style="font-size:11px">いちばん長い日</span><span style="font-size:13px"><span class="num" style="font-size:18px;font-weight:600">${longest ? dur(longest.min) : '--'}</span>${longest && '　' + jpDate(longest.date, false)}</span></div>
      <div class="card tight" style="gap:2px"><span class="label" style="font-size:11px">いちばん短い日</span><span style="font-size:13px"><span class="num" style="font-size:18px;font-weight:600">${shortest ? dur(shortest.min) : '--'}</span>${shortest && '　' + jpDate(shortest.date, false)}</span></div>
    </div>`}
    ${goalS[0] && html`<${GoalSheet} settings=${settings} store=${props.store} toast=${props.toast} onClose=${function () { goalS[1](false); }} />`}
  </div>`;
}
export function GoalSheet(props) {
  var g = props.settings.goal;
  var tab = useState('weekday');
  var vals = useState({ weekday: Object.assign({}, g.weekday), holiday: Object.assign({}, g.holiday) });
  var v = vals[0][tab[0]];
  function set(k, val) { var n = JSON.parse(JSON.stringify(vals[0])); n[tab[0]][k] = val; vals[1](n); }
  var m = toMin(v.wake) - toMin(v.bed); if (m <= 0) m += 1440;
  return html`<${Sheet} title="睡眠の目標" onClose=${props.onClose}>
    <div class="row" style="gap:14px">${ART.sunmoon}<div class="stack" style="gap:2px"><h2 class="h2" style="font-size:18px">睡眠の目標</h2><span class="muted" style="font-size:12px">時間割の予定にも反映されます</span></div></div>
    <${Seg} label="曜日" value=${tab[0]} onChange=${tab[1]} options=${[['weekday', '平日（月〜金）'], ['holiday', '休日（土日・祝）']]} />
    <div class="group">
      <div class="between"><label for="g-bed" style="font-size:14px">目標の就寝</label><input id="g-bed" type="time" class="timein" value=${v.bed} onChange=${function (e) { if (e.target.value) set('bed', e.target.value); }} /></div>
      <div class="between"><label for="g-wake" style="font-size:14px">目標の起床</label><input id="g-wake" type="time" class="timein" value=${v.wake} onChange=${function (e) { if (e.target.value) set('wake', e.target.value); }} /></div>
    </div>
    <div class="between" style="padding:0 4px"><span style="font-size:13px;color:var(--fg-2)">目標の睡眠時間</span><span class="big" style="font-size:24px">${dur(m)}</span></div>
    <div class="btns"><button class="btn sub" onClick=${props.onClose}>キャンセル</button><button class="btn" onClick=${function () { var n = vals[0]; props.store.setSettings(function (st) { st.goal = n; return st; }); props.toast('睡眠の目標を保存しました'); props.onClose(); }}>保存</button></div>
  </${Sheet}>`;
}
