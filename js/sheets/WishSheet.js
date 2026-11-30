/* やりたいことの追加・編集 */
import { uid } from '../lib/date.js';
import { ART, Sheet, Seg, Switch } from '../ui/common.js';
const { html, useState } = window.htmPreact;

var MINS = [10, 15, 20, 30, 45, 60, 90];
var KINDS = [['study', '勉強'], ['read', '読書'], ['move', '体を動かす'], ['oshi', '推し活'], ['other', 'その他']];

export function WishSheet(props) {
  var item = props.item;
  var f = useState({
    name: item ? item.name : '', min: item ? item.min : 20, kind: item ? item.kind : 'study',
    phoneFree: item ? !!item.phoneFree : false, prompt: item && item.prompt ? item.prompt : '', link: item && item.link ? item.link : ''
  });
  var v = f[0], set = function (k, val) { var n = Object.assign({}, v); n[k] = val; f[1](n); };
  var del = useState(false);
  var q = v.name.trim();
  function save() {
    if (!q) return;
    var w = { id: item ? item.id : uid(), name: q, min: v.min, kind: v.kind, phoneFree: v.phoneFree };
    if (v.prompt.trim()) w.prompt = v.prompt.trim();
    if (v.link.trim()) w.link = v.link.trim();
    if (item && item.note) w.note = item.note;
    props.store.setSettings(function (s) {
      var list = Array.isArray(s.wishes) ? s.wishes : [];
      s.wishes = item ? list.map(function (x) { return x.id === item.id ? w : x; }) : list.concat([w]);
      return s;
    });
    props.toast(item ? '保存しました' : '「やりたいこと」に追加しました'); props.onClose();
  }
  function remove() {
    props.store.setSettings(function (s) { s.wishes = (s.wishes || []).filter(function (x) { return x.id !== item.id; }); return s; });
    props.toast('削除しました'); props.onClose();
  }
  return html`<${Sheet} title="やりたいこと" onClose=${props.onClose}>
    <div class="row" style="gap:10px">${ART.clip}<h2 class="h2" style="font-size:18px">${item ? 'やりたいこと を編集' : 'やりたいこと を追加'}</h2></div>
    <p class="muted" style="margin:0;font-size:12px">空き時間に「やりませんか」と誘う候補です。終わっても外れず、何度でも出ます。</p>
    <label class="field" for="ws-name">名前<input id="ws-name" class="input" value=${v.name} onInput=${function (e) { set('name', e.target.value); }} placeholder="例：簿記" /></label>
    <label class="field" for="ws-min">所要時間の目安<select id="ws-min" class="input" value=${String(v.min)} onChange=${function (e) { set('min', +e.target.value); }}>${MINS.map(function (m) { return html`<option value=${String(m)} selected=${m === v.min}>${m}分</option>`; })}</select></label>
    <div class="stack"><span class="label">種類</span><${Seg} label="種類" value=${v.kind} onChange=${function (k) { set('kind', k); }} options=${KINDS} /></div>
    <div class="group"><div class="between"><span style="font-size:14px">スマホを置く系</span><${Switch} label="スマホを置く系" on=${v.phoneFree} onChange=${function (b) { set('phoneFree', b); }} /></div></div>
    <label class="field" for="ws-prompt">誘いの文（なければ自動）<input id="ws-prompt" class="input" value=${v.prompt} onInput=${function (e) { set('prompt', e.target.value); }} placeholder="例：20分散歩に行きませんか" /></label>
    <label class="field" for="ws-link">関係するアプリのリンク（あれば）<input id="ws-link" class="input" type="url" value=${v.link} onInput=${function (e) { set('link', e.target.value); }} placeholder="https://" /></label>
    <div class="btns"><button class="btn sub" onClick=${props.onClose}>キャンセル</button><button class="btn" style=${q ? '' : 'opacity:.5'} onClick=${save}>保存</button></div>
    ${item && (del[0] ? html`<div class="btns"><button class="btn sub" onClick=${function () { del[1](false); }}>やめる</button><button class="btn danger" onClick=${remove}>本当に削除する</button></div>` : html`<button class="btn danger" onClick=${function () { del[1](true); }}>削除</button>`)}
  </${Sheet}>`;
}
