import { commuteMode } from '../lib/plan.js';
import { getDay } from '../lib/plan.js';
import { Sheet, Seg } from '../ui/common.js';
const { html } = window.htmPreact;

/* その日の通勤手段(車/電車)を切り替える */
export function CommuteSheet(props) {
  var day = getDay(props.days, props.date);
  var mode = commuteMode(props.settings, day);
  function pick(m) {
    props.store.setDay(props.date, function (d) { d.commute = m; return d; });
    props.toast('この日の通勤を' + (m === 'train' ? '電車' : '車') + 'にしました');
    props.onClose();
  }
  var c = props.settings.commute;
  return html`<${Sheet} title="通勤" onClose=${props.onClose}>
    <h2 class="h2" style="font-size:18px">この日の通勤</h2>
    <${Seg} label="通勤手段" value=${mode} onChange=${pick} options=${[['car', '車'], ['train', '電車']]} />
    <p class="muted" style="margin:0;font-size:12px">車は行き${c.car.go}分・帰り${c.car.back}分、電車は行き${c.train.go}分・帰り${c.train.back}分です。ふだんの通勤は設定で変えられます。</p>
    <button class="btn sub" onClick=${props.onClose}>閉じる</button>
  </${Sheet}>`;
}
