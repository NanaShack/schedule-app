import { parse, addDays, toMin, hm2, dur, jpDate, nowMin, uid } from '../lib/date.js';
import { getDay } from '../lib/plan.js';
import { segsOf, clockOf } from '../lib/sleep.js';
import { checkRecordTasks } from '../lib/records.js';
import { I, Sheet } from '../ui/common.js';
const { html, useState } = window.htmPreact;

export function msFromTime(date, t, isBed) {
  var m = toMin(t); if (m == null) return null;
  var base = parse(date);
  if (isBed && m >= 18 * 60) base.setDate(base.getDate() - 1);
  base.setHours(Math.floor(m / 60), m % 60, 0, 0);
  return base.getTime();
}
export function SleepSheet(props) {
  var day = getDay(props.days, props.date), prev = getDay(props.days, addDays(props.date, -1));
  var init = segsOf(day).slice().sort(function (a, b) { return (a.bed || 0) - (b.bed || 0); }).map(function (g) { return { id: g.id, bed: g.bed ? hm2(clockOf(g.bed)) : '', wake: g.wake ? hm2(clockOf(g.wake)) : '' }; });
  if (!init.length && day.wake && prev.bed) init = [{ id: uid(), bed: hm2(clockOf(prev.bed)), wake: hm2(clockOf(day.wake)) }];
  if (!init.length) init = [{ id: uid(), bed: '', wake: props.opts && props.opts.wakeNow ? hm2(nowMin()) : '' }];
  var rowsS = useState(init), rows = rowsS[0];
  function setRow(i, k, v) { var n = rows.map(function (r) { return Object.assign({}, r); }); n[i][k] = v; rowsS[1](n); }
  function addRow() {
    var last = rows[rows.length - 1];
    var b = last && last.wake ? hm2(toMin(last.wake) + 30) : '';
    rowsS[1](rows.concat([{ id: uid(), bed: b, wake: '' }]));
  }
  function delRow(i) { rowsS[1](rows.filter(function (_, j) { return j !== i; })); }
  var calc = rows.map(function (r) {
    var b = r.bed ? msFromTime(props.date, r.bed, true) : null, w = r.wake ? msFromTime(props.date, r.wake, false) : null;
    var bad = b != null && w != null && w <= b;
    return { b: b, w: w, bad: bad, min: b != null && w != null && !bad ? (w - b) / 60000 : null };
  });
  var total = calc.reduce(function (a, c) { return a + (c.min || 0); }, 0);
  var anyBad = calc.some(function (c) { return c.bad; });
  var sorted = calc.filter(function (c) { return c.b != null; }).sort(function (a, b) { return a.b - b.b; });
  var overlap = sorted.some(function (c, i) { return i > 0 && sorted[i - 1].w != null && c.b < sorted[i - 1].w; });
  function save() {
    if (anyBad || overlap) return;
    var segs = rows.map(function (r, i) { return { id: r.id, bed: calc[i].b, wake: calc[i].w }; }).filter(function (g) { return g.bed != null; });
    props.store.setDay(props.date, function (d) { d.sleeps = segs; return segs.length ? checkRecordTasks(d, 'sleep', Date.now()) : d; });
    props.toast('睡眠を保存しました'); props.onClose();
  }
  return html`<${Sheet} title="睡眠" onClose=${props.onClose}>
    <h2 class="h2" style="font-size:18px">${jpDate(props.date)}の睡眠</h2>
    <p class="muted" style="margin:0;font-size:12px;line-height:1.6">前の夜から朝までの睡眠です。途中で起きて作業し、また寝たときは「＋ 二度寝を追加」で行を分けます。寝ていた時間の合計が睡眠時間になります。18時以降に寝た時刻は前日の夜として数えます。</p>
    <div class="group">
      ${rows.map(function (r, i) {
        var c = calc[i];
        return html`<div class="stack" style="gap:6px">
          <div class="between"><span style="font-size:13px;font-weight:700">${i + 1}回目</span>
            <span class="row" style="gap:8px"><span class=${'num ' + (c.bad ? 't-bad' : 'muted')} style="font-size:12px">${c.bad ? '起きた時刻が寝た時刻より前です' : c.min != null ? dur(c.min) : (c.b != null && !c.w ? '睡眠中' : '')}</span>
            ${rows.length > 1 && html`<button class="stepper" aria-label=${(i + 1) + '回目を削除'} style="color:var(--bad)" onClick=${function () { delRow(i); }}>×</button>`}</span></div>
          <div class="row" style="flex-wrap:wrap;gap:8px">
            <label for=${'sb' + i} style="font-size:13px;color:var(--fg-2)">寝た</label><input id=${'sb' + i} type="time" class="timein" value=${r.bed} onChange=${function (e) { setRow(i, 'bed', e.target.value); }} />
            <label for=${'sw' + i} style="font-size:13px;color:var(--fg-2)">起きた</label><input id=${'sw' + i} type="time" class="timein" value=${r.wake} onChange=${function (e) { setRow(i, 'wake', e.target.value); }} />
          </div>
        </div>`;
      })}
    </div>
    <button class="btn small ghost" style="align-self:flex-start" onClick=${addRow}>＋ 二度寝を追加</button>
    ${overlap && html`<div class="warnbox" role="alert">${I.warn}<span>時間が重なっている行があります。寝た〜起きたが重ならないように直してください。</span></div>`}
    <div class="between" style="padding:0 4px"><span style="font-size:13px;color:var(--fg-2)">合計の睡眠時間</span><span class="big" style="font-size:24px">${total ? dur(total) : '--'}</span></div>
    <div class="btns"><button class="btn sub" onClick=${props.onClose}>キャンセル</button><button class="btn" style=${anyBad || overlap ? 'opacity:.5' : ''} onClick=${save}>保存</button></div>
  </${Sheet}>`;
}

/* 仕事の予定（その日だけ外す） */
