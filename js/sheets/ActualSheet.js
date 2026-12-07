import { AUTO_KEYS } from '../lib/autoactuals.js';
import { hm, hm2, nowMin, uid } from '../lib/date.js';
import { catMap } from '../lib/cats.js';
import { COMMUTE_TAGS } from '../lib/commute.js';
import { Sheet, CatChips } from '../ui/common.js';
const { html, useState } = window.htmPreact;

export function ActualSheet(props) {
  var settings = props.settings, cm = catMap(settings);
  var a = props.actual, p = props.fromPlan;
  var init = a ? { title: a.title, cat: a.cat, start: hm2(a.start), end: hm2(a.end) } : p ? { title: p.title, cat: p.cat, start: hm2(p.start), end: hm2(p.end) } : { title: '', cat: 'other', start: hm2(Math.max(0, nowMin() - 60)), end: hm2(nowMin()) };
  /* 通勤のメモ(タグと自由入力)。もとの実績は actualItems では落ちるので props.raw から読む */
  var raw = props.raw || {};
  init.commuteTags = Array.isArray(raw.commuteTags) ? raw.commuteTags.slice() : [];
  init.note = raw.note || '';
  var f = useState(init), v = f[0], set = function (k, val) { var n = Object.assign({}, v); n[k] = val; f[1](n); };
  var del = useState(false);
  function save() {
    if (!v.title.trim()) return;
    props.store.setDay(props.date, function (d) {
      /* 保存したら「修正済み」(edited)。通勤のメモは通勤のときだけ持たせる */
      function commuteMemo(x) {
        if (v.cat === 'commute') { x.commuteTags = v.commuteTags.slice(); x.note = v.note.trim(); }
        else { delete x.commuteTags; delete x.note; }
        return x;
      }
      if (a) d.actuals.forEach(function (x) { if (x.id === a.id) { x.title = v.title.trim(); x.cat = v.cat; x.start = v.start; x.end = v.end; x.edited = true; commuteMemo(x); } });
      else {
        d.actuals.push(commuteMemo({ id: uid(), link: p ? p.key : null, title: v.title.trim(), cat: v.cat, start: v.start, end: v.end, edited: true }));
        if (p && p.src === 'task') d.tasks.forEach(function (t) { if (t.id === p.id) { t.done = true; t.doneAt = Date.now(); } });
      }
      return d;
    });
    props.toast('実績を保存しました'); props.onClose();
  }
  function remove() {
    props.store.setDay(props.date, function (d) {
      d.actuals = d.actuals.filter(function (x) { return x.id !== a.id; });
      if (a.link && a.link.indexOf('t:') === 0) d.tasks.forEach(function (t) { if ('t:' + t.id === a.link) { t.done = false; t.doneAt = null; } });
      if (a.link && AUTO_KEYS.indexOf(a.link) !== -1) d.autoOff = (Array.isArray(d.autoOff) ? d.autoOff : []).concat([a.link]); /* 消した仕事・通勤は自動で入れ直さない */
      return d;
    });
    props.toast('実績を削除しました'); props.onClose();
  }
  return html`<${Sheet} title="実績" onClose=${props.onClose}>
    <h2 class="h2" style="font-size:18px">${a ? '実績を編集' : '実績を記録'}</h2>
    ${p && html`<p class="muted" style="margin:0;font-size:12px">予定：${hm(p.start)}〜${hm(p.end)}</p>`}
    <label class="field" for="ac-title">何をしたか<input id="ac-title" class="input" value=${v.title} onInput=${function (e) { set('title', e.target.value); }} placeholder="例：資格講座" /></label>
    <div class="group"><div class="between"><span style="font-size:14px">実際の時間</span><span class="row" style="gap:6px">
      <label class="sr" for="ac-start">開始</label><input id="ac-start" type="time" class="timein" value=${v.start} onChange=${function (e) { if (e.target.value) set('start', e.target.value); }} />
      <span class="muted">〜</span>
      <label class="sr" for="ac-end">終了</label><input id="ac-end" type="time" class="timein" value=${v.end} onChange=${function (e) { if (e.target.value) set('end', e.target.value); }} />
    </span></div></div>
    <div class="stack"><span class="label">カテゴリ</span><${CatChips} settings=${settings} value=${v.cat} onChange=${function (c) { set('cat', c); }} /></div>
    ${v.cat === 'commute' && html`<div class="stack" style="gap:8px;border-top:1px solid var(--line-2);padding-top:10px">
      <span class="label">通勤のメモ</span>
      <div class="chips">${COMMUTE_TAGS.map(function (t) {
        var on = v.commuteTags.indexOf(t[0]) !== -1;
        return html`<button class="chip" aria-pressed=${String(on)} onClick=${function () { set('commuteTags', on ? v.commuteTags.filter(function (x) { return x !== t[0]; }) : v.commuteTags.concat([t[0]])); }}>${on && '✓ '}${t[1]}</button>`;
      })}</div>
      <label class="field" for="ac-note">メモ<input id="ac-note" class="input" value=${v.note} onInput=${function (e) { set('note', e.target.value); }} placeholder="例：コンビニに寄った" /></label>
    </div>`}
    <div class="btns"><button class="btn sub" onClick=${props.onClose}>キャンセル</button><button class="btn" style=${v.title.trim() ? '' : 'opacity:.5'} onClick=${save}>保存</button></div>
    ${a && (del[0] ? html`<div class="btns"><button class="btn sub" onClick=${function () { del[1](false); }}>やめる</button><button class="btn danger" onClick=${remove}>本当に削除する</button></div>` : html`<button class="btn danger" onClick=${function () { del[1](true); }}>この実績を削除</button>`)}
  </${Sheet}>`;
}

/* 睡眠の記録を直す（寝た〜起きたを何回でも） */
