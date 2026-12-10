import { uid } from '../lib/date.js';
import { SLOT_TYPES, NO_TIME_TYPES } from '../lib/koyanagi.js';
import { ART, Sheet, Seg } from '../ui/common.js';
const { html, useState } = window.htmPreact;

export function KoyanagiSheet(props) {
  var item = props.item;
  var f = useState(function () {
    return item ? JSON.parse(JSON.stringify({ name: item.name || '', status: item.status || 'maybe', memo: item.memo || '', link: item.link || '', slots: item.slots || [] }))
      : { name: '', status: 'maybe', memo: '', link: '', slots: [] };
  });
  var v = f[0], set = function (k, val) { var n = Object.assign({}, v); n[k] = val; f[1](n); };
  var del = useState(false);
  var q = v.name.trim();
  function setSlot(i, k, val) { var s = v.slots.map(function (x, j) { return j === i ? Object.assign({}, x, (function () { var o = {}; o[k] = val; return o; })()) : x; }); set('slots', s); }
  function addSlot() { set('slots', v.slots.concat([{ id: uid(), type: 'tournament', date: props.date || '', start: '', end: '', channel: '', note: '' }])); }
  function removeSlot(i) { set('slots', v.slots.filter(function (x, j) { return j !== i; })); }
  function save() {
    if (!q) return;
    var slots = v.slots.filter(function (s) { return s.date; }).map(function (s) {
      var o = { id: s.id, type: s.type, date: s.date };
      if (s.endDate && s.endDate > s.date) o.endDate = s.endDate; /* 日付の幅(〜〇月〇日) */
      if (s.start && NO_TIME_TYPES.indexOf(s.type) === -1) { o.start = s.start; if (s.end) o.end = s.end; }
      if (s.note && s.note.trim()) o.note = s.note.trim();
      if (s.type === 'announce' && s.channel && s.channel.trim()) o.channel = s.channel.trim();
      return o;
    });
    var data = { name: q, status: v.status, memo: v.memo, link: v.link.trim(), slots: slots };
    props.store.setKoyanagi(function (items) {
      if (item) items.forEach(function (i) { if (i.id === item.id) Object.assign(i, data); });
      else items.push(Object.assign({ id: uid() }, data));
      return items;
    });
    props.toast(item ? '保存しました' : 'イベントを追加しました'); props.onClose();
  }
  function remove() { props.store.setKoyanagi(function (items) { return items.filter(function (i) { return i.id !== item.id; }); }); props.toast('削除しました'); props.onClose(); }
  return html`<${Sheet} title="小柳イベント帳" onClose=${props.onClose}>
    <div class="row" style="gap:10px">${ART.calendar}<h2 class="h2" style="font-size:18px">${item ? 'イベントを編集' : 'イベントを追加'}</h2></div>
    <label class="field" for="ky-name">イベント名<input id="ky-name" class="input" value=${v.name} onInput=${function (e) { set('name', e.target.value); }} placeholder="例：にじさんじ○○杯" /></label>
    <div class="stack"><span class="label">状態</span><${Seg} label="状態" value=${v.status} onChange=${function (x) { set('status', x); }} options=${[['maybe', '出場しそう'], ['confirmed', '出場決定']]} /></div>
    <label class="field" for="ky-memo">メモ<textarea id="ky-memo" class="input" style="min-height:70px" value=${v.memo} onInput=${function (e) { set('memo', e.target.value); }}></textarea></label>
    <label class="field" for="ky-link">リンク<input id="ky-link" class="input" type="url" value=${v.link} onInput=${function (e) { set('link', e.target.value); }} placeholder="https://" /></label>
    <div class="stack"><span class="label">日時</span>
      ${v.slots.map(function (s, i) {
        return html`<div class="group" style="gap:8px">
          <div class="between" style="gap:6px">
            <label class="sr" for=${'ky-t' + i}>種類</label>
            <select id=${'ky-t' + i} class="input" style="width:auto" value=${s.type} onChange=${function (e) { setSlot(i, 'type', e.target.value); }}>${SLOT_TYPES.map(function (o) { return html`<option value=${o[0]} selected=${s.type === o[0]}>${o[1]}</option>`; })}</select>
            <button class="stepper" aria-label="この日時を削除" onClick=${function () { removeSlot(i); }}>×</button>
          </div>
          <div class="row" style="gap:6px">
            <label class="sr" for=${'ky-d' + i}>日付</label>
            <input id=${'ky-d' + i} type="date" class="timein" style="flex:1 1 0;min-width:0" value=${s.date} onChange=${function (e) { setSlot(i, 'date', e.target.value); }} />
            <span class="muted">〜</span>
            <label class="sr" for=${'ky-de' + i}>終わりの日付(1日だけなら空のまま)</label>
            <input id=${'ky-de' + i} type="date" class="timein" style="flex:1 1 0;min-width:0" value=${s.endDate || ''} min=${s.date || null} onChange=${function (e) { setSlot(i, 'endDate', e.target.value); }} />
          </div>
          <span class="muted" style="font-size:11px">何日か続くときは「〜」の右に終わりの日付を入れます。1日だけなら空のまま</span>
          ${NO_TIME_TYPES.indexOf(s.type) !== -1 ? html`<span class="muted" style="font-size:11px">スクリムは時間を決めない予定として入ります</span>` : html`<div class="row" style="gap:6px;flex-wrap:wrap">
            <label class="sr" for=${'ky-s' + i}>開始</label>
            <input id=${'ky-s' + i} type="time" class="timein" value=${s.start || ''} onChange=${function (e) { setSlot(i, 'start', e.target.value); }} />
            <span class="muted">〜</span>
            <label class="sr" for=${'ky-e' + i}>終了</label>
            <input id=${'ky-e' + i} type="time" class="timein" value=${s.end || ''} onChange=${function (e) { setSlot(i, 'end', e.target.value); }} />
            <span class="muted" style="font-size:11px">時間は分かれば入れます</span>
          </div>`}
          <label class="field" for=${'ky-n' + i}>内容<input id=${'ky-n' + i} class="input" value=${s.note || ''} onInput=${function (e) { setSlot(i, 'note', e.target.value); }} placeholder=${s.type === 'announce' ? '例：LOLチーム発表' : s.type === 'scrim' ? '例：1日目' : s.type === 'serverjoin' ? '例：初参加' : s.type === 'server' ? '例：シーズン2' : '例：本戦'} /></label>
          ${s.type === 'announce' && html`<label class="field" for=${'ky-c' + i}>チャンネル<input id=${'ky-c' + i} class="input" value=${s.channel || ''} onInput=${function (e) { setSlot(i, 'channel', e.target.value); }} placeholder="例：運営チャンネル" /></label>`}
        </div>`;
      })}
      <button class="btn small ghost" style="align-self:flex-start" onClick=${addSlot}>＋ 日時を追加</button>
    </div>
    <div class="btns"><button class="btn sub" onClick=${props.onClose}>キャンセル</button><button class="btn" style=${q ? '' : 'opacity:.5'} onClick=${save}>保存</button></div>
    ${item && (del[0] ? html`<div class="btns"><button class="btn sub" onClick=${function () { del[1](false); }}>やめる</button><button class="btn danger" onClick=${remove}>本当に削除する</button></div>` : html`<button class="btn danger" onClick=${function () { del[1](true); }}>削除</button>`)}
  </${Sheet}>`;
}
