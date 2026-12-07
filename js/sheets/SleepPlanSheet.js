import { jpDate, addDays } from '../lib/date.js';
import { goalFor } from '../lib/plan.js';
import { Sheet } from '../ui/common.js';
const { html, useState } = window.htmPreact;

/* その日だけの睡眠の予定(時間割の「起床」「就寝」の線から開く)。day.sleepPlan = { wake, bed } に保存する。
 * 起床=その日の朝、就寝=その日の夜(0時を過ぎてもよい)。入れない日はいつもの目標(設定の睡眠の目標)を使う */
export function SleepPlanSheet(props) {
  var g = goalFor(props.settings, props.date, props.days);
  var usual = goalFor(props.settings, props.date);
  var f = useState({ wake: g.wake, bed: g.bed }), v = f[0];
  function set(k, val) { var n = Object.assign({}, v); n[k] = val; f[1](n); }
  function save() {
    props.store.setDay(props.date, function (d) {
      var sp = {};
      if (v.wake !== usual.wake) sp.wake = v.wake;
      if (v.bed !== usual.bed) sp.bed = v.bed;
      if (sp.wake || sp.bed) d.sleepPlan = sp; else delete d.sleepPlan;
      return d;
    });
    props.toast(jpDate(props.date) + 'の睡眠の予定を変えました'); props.onClose();
  }
  function reset() {
    props.store.setDay(props.date, function (d) { delete d.sleepPlan; return d; });
    props.toast('いつもの目標に戻しました'); props.onClose();
  }
  return html`<${Sheet} title="睡眠の予定" onClose=${props.onClose}>
    <h2 class="h2" style="font-size:18px">${jpDate(props.date)}の睡眠の予定</h2>
    <p class="muted" style="margin:0;font-size:12px;line-height:1.6">この日だけ変えます。ほかの日はいつもの目標(起床 ${usual.wake}・就寝 ${usual.bed})のままです。</p>
    <div class="group">
      <div class="between"><label for="sp-wake" style="font-size:14px">起きる(この日の朝)</label><input id="sp-wake" type="time" class="timein" value=${v.wake} onChange=${function (e) { if (e.target.value) set('wake', e.target.value); }} /></div>
      <div class="between"><label for="sp-bed" style="font-size:14px">寝る(この日の夜)</label><input id="sp-bed" type="time" class="timein" value=${v.bed} onChange=${function (e) { if (e.target.value) set('bed', e.target.value); }} /></div>
    </div>
    <span class="muted" style="font-size:11px;line-height:1.6">寝るのが0時を過ぎるときは、そのまま「00:30」のように入れてください(${jpDate(addDays(props.date, 1), false)}の夜中として扱います)。</span>
    <div class="btns"><button class="btn sub" onClick=${props.onClose}>キャンセル</button><button class="btn" onClick=${save}>保存</button></div>
    ${g.planned && html`<button class="btn sub" onClick=${reset}>いつもの目標に戻す</button>`}
  </${Sheet}>`;
}
