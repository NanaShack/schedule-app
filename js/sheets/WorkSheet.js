import { jpDate } from '../lib/date.js';
import { Sheet } from '../ui/common.js';
const { html } = window.htmPreact;

export function WorkSheet(props) {
  return html`<${Sheet} title="仕事" onClose=${props.onClose}>
    <h2 class="h2" style="font-size:18px">仕事（定例）</h2>
    <p style="margin:0;font-size:14px">${props.settings.work.start}〜${props.settings.work.end}。時間や曜日は設定で変えられます。</p>
    <button class="btn danger" onClick=${function () { props.store.setDay(props.date, function (d) { d.workOff = true; return d; }); props.toast(jpDate(props.date) + 'は仕事を外しました'); props.onClose(); }}>この日だけ仕事を外す</button>
    <button class="btn sub" onClick=${props.onClose}>閉じる</button>
  </${Sheet}>`;
}
