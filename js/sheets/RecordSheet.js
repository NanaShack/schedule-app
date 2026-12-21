import { getDay } from '../lib/plan.js';
import { jpDate } from '../lib/date.js';
import { weightValue, checkRecordTasks } from '../lib/records.js';
import { NumberSheet } from '../views/health.js';
const { html } = window.htmPreact;

/* 体重・歩数をその場で入れる(ホームの「今日まだ」や毎日のToDoから開く)。どちらも日ごとのデータに保存する */
export function RecordSheet(props) {
  var day = getDay(props.days, props.date);
  /* 記録したら、同じ名前の入った家事・ToDo(「体重をはかる」など)にもチェック */
  function save(field, v) { props.store.setDay(props.date, function (d) { d[field] = v; return v == null ? d : checkRecordTasks(d, field, Date.now()); }); }
  if (props.kind === 'weight') {
    return html`<${NumberSheet} title=${jpDate(props.date) + 'の体重'} label="体重" unit="kg" step="0.1" decimal=${true} value=${weightValue(day)} placeholder="60.0"
      note="毎朝同じタイミング(起きてトイレのあと)に量ると比べやすいです。"
      onSave=${function (v) { save('weight', v); props.toast('体重を記録しました'); }} onClear=${function () { save('weight', null); }} onClose=${props.onClose} />`;
  }
  return html`<${NumberSheet} title=${jpDate(props.date) + 'の歩数'} label="歩数" unit="歩" step="1" decimal=${false} value=${typeof day.steps === 'number' ? day.steps : null} placeholder="8000"
    note="iPhoneの「ヘルスケア」→「歩数」で、その日の合計を見て入力します。"
    onSave=${function (v) { save('steps', Math.round(v)); props.toast('歩数を記録しました'); }} onClear=${function () { save('steps', null); }} onClose=${props.onClose} />`;
}
