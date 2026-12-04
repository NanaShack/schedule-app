import { toMin, uid } from '../lib/date.js';
import { PALETTE } from '../lib/settings.js';
import { catMap, canOverlap } from '../lib/cats.js';
import { getDay, planItems, findConflicts } from '../lib/plan.js';
import { ART, Sheet, Switch, CatChips, ConflictNote } from '../ui/common.js';
const { html, useState } = window.htmPreact;

/* ---------- 予定の追加・編集 ---------- */
export function EventSheet(props) {
  var settings = props.settings, cm = catMap(settings);
  var init = props.event || { id: null, title: '', cat: 'other', allDay: false, start: '10:00', end: '11:00', memo: '' };
  var f = useState({ date: props.date, title: init.title, cat: init.cat, allDay: !!init.allDay, start: init.start || '10:00', end: init.end || '11:00', memo: init.memo || '', tags: (init.tags || []).slice(), hideInMonth: !!init.hideInMonth });
  var v = f[0], set = function (k, val) { var n = Object.assign({}, v); n[k] = val; f[1](n); };
  var del = useState(false);
  var newTag = useState(null);
  function addTag() {
    var n = (newTag[0] || '').trim(); if (!n) return;
    var tags = settings.tags || [];
    var same = tags.find(function (t) { return t.name === n; });
    var id = same ? same.id : 'tag-' + uid();
    if (!same) {
      var used = tags.map(function (t) { return t.color; });
      var color = PALETTE.find(function (c) { return used.indexOf(c) === -1; }) || PALETTE[tags.length % PALETTE.length];
      props.store.setSettings(function (st) { st.tags = (st.tags || []).concat([{ id: id, name: n, color: color }]); return st; });
    }
    if (v.tags.indexOf(id) === -1) set('tags', v.tags.concat([id]));
    newTag[1](null);
  }
  var day = getDay(props.days, v.date);
  var others = planItems(settings, day).filter(function (o) { return !(o.src === 'event' && o.id === init.id); });
  var cand = { key: 'new', cat: v.cat, start: toMin(v.start), end: toMin(v.end) > toMin(v.start) ? toMin(v.end) : toMin(v.end) + 1440 };
  var conflicts = v.allDay ? [] : findConflicts(cm, cand, others);
  var overlapsOk = v.allDay ? [] : others.filter(function (o) { return o.start < cand.end && cand.start < o.end && canOverlap(cm, v.cat, o.cat); });
  function save() {
    if (!v.title.trim()) return;
    var ev = { id: init.id || uid(), title: v.title.trim(), cat: v.cat, allDay: v.allDay, start: v.allDay ? null : v.start, end: v.allDay ? null : v.end, memo: v.memo, tags: v.tags, hideInMonth: !!v.hideInMonth };
    if (init.id && props.date !== v.date) props.store.setDay(props.date, function (d) { d.events = d.events.filter(function (e) { return e.id !== init.id; }); return d; });
    props.store.setDay(v.date, function (d) {
      var i = d.events.findIndex(function (e) { return e.id === ev.id; });
      if (i >= 0) d.events[i] = ev; else d.events.push(ev);
      return d;
    });
    props.toast(init.id ? '予定を保存しました' : '予定を追加しました');
    props.onClose();
  }
  function remove() {
    props.store.setDay(props.date, function (d) { d.events = d.events.filter(function (e) { return e.id !== init.id; }); return d; });
    props.toast('予定を削除しました'); props.onClose();
  }
  return html`<${Sheet} title=${init.id ? '予定を編集' : '予定を追加'} onClose=${props.onClose}>
    <div class="row" style="gap:10px">${ART.calendar}<h2 class="h2" style="font-size:18px">${init.id ? '予定を編集' : '予定を追加'}</h2></div>
    <label class="field" for="ev-title">タイトル<input id="ev-title" class="input" value=${v.title} onInput=${function (e) { set('title', e.target.value); }} placeholder="例：歯医者" /></label>
    <div class="group">
      <div class="between"><label for="ev-date" style="font-size:14px">日付</label><input id="ev-date" type="date" class="timein" value=${v.date} onChange=${function (e) { if (e.target.value) set('date', e.target.value); }} /></div>
      <div class="between"><span style="font-size:14px">終日</span><${Switch} label="終日" on=${v.allDay} onChange=${function (x) { set('allDay', x); }} /></div>
      ${!v.allDay && html`<div class="between"><span style="font-size:14px">時間</span><span class="row" style="gap:6px">
        <label class="sr" for="ev-start">開始</label><input id="ev-start" type="time" class="timein" value=${v.start} onChange=${function (e) { if (e.target.value) set('start', e.target.value); }} />
        <span class="muted">〜</span>
        <label class="sr" for="ev-end">終了</label><input id="ev-end" type="time" class="timein" value=${v.end} onChange=${function (e) { if (e.target.value) set('end', e.target.value); }} />
      </span></div>`}
    </div>
    <div class="stack"><span class="label">カテゴリ</span><${CatChips} settings=${settings} value=${v.cat} onChange=${function (c) { set('cat', c); }} /></div>
    ${html`<div class="stack"><span class="label">タグ（カテゴリや時間に関係なく、いくつでもつけられます）</span>
      <div class="chips">${(settings.tags || []).map(function (t) {
        var on = v.tags.indexOf(t.id) !== -1;
        return html`<button class="chip" style=${'--c:' + t.color} aria-pressed=${String(on)} onClick=${function () { set('tags', on ? v.tags.filter(function (x) { return x !== t.id; }) : v.tags.concat([t.id])); }}>${on ? '✓ ' : '# '}${t.name}</button>`;
      })}${newTag[0] == null ? html`<button class="chip" style="border-style:dashed;color:var(--accent);font-weight:700" onClick=${function () { newTag[1](''); }}>＋ 新しいタグ</button>` : null}</div>
      ${newTag[0] != null && html`<div class="row" style="gap:8px">
        <label class="sr" for="ev-newtag">新しいタグの名前</label>
        <input id="ev-newtag" class="input" style="flex-grow:1" value=${newTag[0]} onInput=${function (e) { newTag[1](e.target.value); }} onKeyDown=${function (e) { if (e.key === 'Enter' && !e.isComposing) addTag(); }} placeholder="例：ライブ" />
        <button class="btn small sub" style="padding:10px 12px;border-radius:10px;white-space:nowrap;flex:none" onClick=${function () { newTag[1](null); }}>やめる</button>
        <button class="btn small" style="padding:10px 14px;border-radius:10px;white-space:nowrap;flex:none" onClick=${addTag}>追加</button>
      </div>`}
    </div>`}
    <${ConflictNote} cm=${cm} list=${conflicts} okText=${overlapsOk.length ? overlapsOk.map(function (o) { return '「' + o.title + '」'; }).join('、') + 'と時間が重なりますが、重なってOKの組み合わせです。' : ''} />
    <div class="between"><span class="stack" style="gap:0"><span style="font-size:14px">時間割だけに出す</span><span class="muted" style="font-size:11px">移動や食事など、マンスリーには出さない予定に</span></span><${Switch} label="時間割だけに出す" on=${v.hideInMonth} onChange=${function (x) { set('hideInMonth', x); }} /></div>
    <label class="field" for="ev-memo">場所・メモ<input id="ev-memo" class="input" value=${v.memo} onInput=${function (e) { set('memo', e.target.value); }} placeholder="例：会場名、持ち物" /></label>
    <div class="btns"><button class="btn sub" onClick=${props.onClose}>キャンセル</button><button class="btn" disabled=${!v.title.trim()} style=${v.title.trim() ? '' : 'opacity:.5'} onClick=${save}>${conflicts.length ? 'このまま保存' : '保存'}</button></div>
    ${init.id && (del[0] ? html`<div class="btns"><button class="btn sub" onClick=${function () { del[1](false); }}>やめる</button><button class="btn danger" onClick=${remove}>本当に削除する</button></div>`
      : html`<button class="btn danger" onClick=${function () { del[1](true); }}>この予定を削除</button>`)}
  </${Sheet}>`;
}
