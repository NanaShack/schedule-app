import { toMin, hm2 } from '../lib/date.js';
import { Sheet } from '../ui/common.js';
const { html, useState } = window.htmPreact;

/* 毎日の型を、この日だけ変える */
export function RoutineDaySheet(props) {
  var it = props.item;
  var f = useState({ start: hm2(it.start), min: it.end - it.start });
  var v = f[0];
  function save() {
    var st = v.start, mn = Math.max(5, +v.min || 0);
    if (!st || toMin(st) == null) { props.toast('開始時刻を入れてください'); return; }
    props.store.setDay(props.date, function (d) {
      d.routine = Object.assign({}, d.routine);
      d.routine[it.id] = Object.assign({}, d.routine[it.id], { start: st, min: mn, off: false });
      return d;
    });
    props.toast('この日だけ変えました'); props.onClose();
  }
  function off() {
    props.store.setDay(props.date, function (d) {
      d.routine = Object.assign({}, d.routine);
      d.routine[it.id] = Object.assign({}, d.routine[it.id], { off: true });
      return d;
    });
    props.toast('「' + it.title + '」をこの日は外しました'); props.onClose();
  }
  return html`<${Sheet} title="毎日の型" onClose=${props.onClose}>
    <h2 class="h2" style="font-size:18px">${it.title}</h2>
    <div class="row" style="flex-wrap:wrap">
      <label for="rd-start" style="font-size:13px;color:var(--fg-2)">開始</label>
      <input id="rd-start" type="time" class="timein" value=${v.start} onChange=${function (e) { f[1](Object.assign({}, v, { start: e.target.value })); }} />
      <label for="rd-min" style="font-size:13px;color:var(--fg-2)">時間(分)</label>
      <input id="rd-min" type="number" min="5" step="5" class="input" style="width:90px" value=${String(v.min)} onInput=${function (e) { f[1](Object.assign({}, v, { min: e.target.value })); }} />
    </div>
    <p class="muted" style="margin:0;font-size:12px">変更はこの日だけです。ふだんの時間は設定で変えられます。</p>
    <div class="btns"><button class="btn sub" onClick=${props.onClose}>キャンセル</button><button class="btn" onClick=${save}>この日だけ変える</button></div>
    <button class="btn danger" onClick=${off}>この日は外す</button>
  </${Sheet}>`;
}
