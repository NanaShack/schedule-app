import { addDays, todayStr, hm, jpDate, uid } from '../lib/date.js';
import { PALETTE } from '../lib/settings.js';
import { catMap, catName, inkFor } from '../lib/cats.js';
const { html, useState, useEffect } = window.htmPreact;

/* ---------- アイコン・イラスト ---------- */
export function safeUrl(u) { return /^https?:\/\//i.test(u || '') ? u : ''; }
export var I = {
  gear: html`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"></path></svg>`,
  back: html`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"></path></svg>`,
  plus: html`<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg>`,
  warn: html`<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--warn-icon)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none"><path d="M12 3 2 21h20z"></path><path d="M12 10v5M12 18h.01"></path></svg>`,
  ok: html`<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none"><circle cx="12" cy="12" r="9"></circle><path d="m8 12 3 3 5-6"></path></svg>`,
  home: html`<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"></path></svg>`,
  cal: html`<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"></rect><path d="M16 3v4M8 3v4M3 10h18"></path></svg>`,
  clock: html`<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg>`,
  heart: html`<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-9-9.2C1.7 7.6 3.8 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.2 0 5.3 3.1 4 6.3C19 15.6 12 20 12 20z"></path><path d="M7 12h2.5l1.5-2.5 2 5 1.5-2.5H17"></path></svg>`,
  list: html`<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11"></path><path d="m3 6 1.5 1.5L7 5M3 12l1.5 1.5L7 11"></path><circle cx="5" cy="18" r="1.5"></circle></svg>`,
  chat: html`<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-8l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"></path><path d="M8 10h8M8 13h5"></path></svg>`
};
export var ART = {
  sunrise: html`<svg width="104" height="64" viewBox="0 0 104 64" aria-hidden="true"><circle cx="66" cy="30" r="14" fill="#F6D77A"></circle><g fill="#F6D77A" opacity="0.6"><rect x="64.5" y="6" width="3" height="6" rx="1.5"></rect><rect x="84" y="28.5" width="6" height="3" rx="1.5"></rect><rect x="42" y="28.5" width="6" height="3" rx="1.5"></rect></g><path d="M0 64 Q26 30 56 46 T104 38 V64Z" fill="#CFE3D3"></path><path d="M0 64 Q40 44 74 56 T104 54 V64Z" fill="#A9D0B4"></path><g fill="#FFFFFF" opacity="0.9"><ellipse cx="22" cy="20" rx="12" ry="7"></ellipse><ellipse cx="31" cy="16" rx="9" ry="7"></ellipse></g></svg>`,
  night: html`<svg width="104" height="64" viewBox="0 0 104 64" aria-hidden="true"><path d="M62 10a18 18 0 1 0 18 25A15 15 0 0 1 62 10z" fill="#F3D27A"></path><path d="M30 14l1.3 3 3 1.3-3 1.3-1.3 3-1.3-3-3-1.3 3-1.3z" fill="#ACAFD4"></path><path d="M90 20l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1z" fill="#ACAFD4"></path><path d="M0 64 Q40 44 74 56 T104 54 V64Z" fill="#3F4466" opacity="0.5"></path></svg>`,
  moon: html`<svg width="34" height="30" viewBox="0 0 34 30" aria-hidden="true"><path d="M17 3a12 12 0 1 0 12 17A10 10 0 0 1 17 3z" fill="#F3D27A"></path><path d="M27 4l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1z" fill="#ACAFD4"></path><path d="M31 15l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7z" fill="#ACAFD4"></path></svg>`,
  clip: html`<svg width="30" height="32" viewBox="0 0 30 32" aria-hidden="true"><rect x="3" y="4" width="22" height="26" rx="4" fill="#EEE3D6"></rect><rect x="9" y="1" width="10" height="6" rx="2" fill="#B08A6A"></rect><path d="M8 15l3 3 6-6" fill="none" stroke="#8B5E3C" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"></path><rect x="8" y="22" width="12" height="2.4" rx="1.2" fill="#D4BFA8"></rect></svg>`,
  ticket: html`<svg width="40" height="34" viewBox="0 0 40 34" aria-hidden="true"><rect x="4" y="9" width="30" height="18" rx="3" fill="#FFFFFF" opacity="0.9" transform="rotate(-8 19 18)"></rect><circle cx="12" cy="19" r="2" fill="#5A5FAA" transform="rotate(-8 19 18)"></circle><rect x="17" y="15" width="13" height="2.4" rx="1.2" fill="#ACAFD4" transform="rotate(-8 19 18)"></rect><path d="M34 2l1.2 2.8 2.8 1.2-2.8 1.2-1.2 2.8-1.2-2.8-2.8-1.2 2.8-1.2z" fill="#F6D77A"></path></svg>`,
  sleepy: html`<svg width="96" height="62" viewBox="0 0 96 62" aria-hidden="true"><path d="M56 4a20 20 0 1 0 20 28A17 17 0 0 1 56 4z" fill="#F3D27A"></path><path d="M80 8l1.4 3.2 3.2 1.4-3.2 1.4-1.4 3.2-1.4-3.2-3.2-1.4 3.2-1.4z" fill="#ACAFD4"></path><path d="M28 14l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1z" fill="#ACAFD4"></path><g fill="#ACAFD4" opacity="0.45"><ellipse cx="34" cy="50" rx="20" ry="10"></ellipse><ellipse cx="54" cy="46" rx="16" ry="12"></ellipse><ellipse cx="72" cy="52" rx="14" ry="8"></ellipse></g></svg>`,
  notebook: html`<svg width="40" height="44" viewBox="0 0 40 44" aria-hidden="true" style="flex:none"><rect x="4" y="4" width="28" height="36" rx="4" fill="#FBF1D0"></rect><rect x="4" y="4" width="6" height="36" rx="3" fill="#E8C55A"></rect><rect x="14" y="13" width="13" height="2.4" rx="1.2" fill="#D9C27E"></rect><rect x="14" y="19" width="10" height="2.4" rx="1.2" fill="#D9C27E"></rect><path d="M30 30l7-7 3 3-7 7-4 1z" fill="#ACAFD4"></path></svg>`,
  trophy: html`<svg width="70" height="60" viewBox="0 0 70 60" aria-hidden="true"><path d="M22 8h26v14a13 13 0 0 1-26 0z" fill="#F6D77A"></path><path d="M22 12h-7a7 7 0 0 0 7 9M48 12h7a7 7 0 0 1-7 9" fill="none" stroke="#E8C55A" stroke-width="3"></path><rect x="32" y="34" width="6" height="10" fill="#E8C55A"></rect><rect x="24" y="44" width="22" height="7" rx="2" fill="#B08A6A"></rect><path d="M60 6l1.3 3 3 1.3-3 1.3-1.3 3-1.3-3-3-1.3 3-1.3z" fill="#ACAFD4"></path></svg>`,
  broom: html`<svg width="54" height="48" viewBox="0 0 54 48" aria-hidden="true"><rect x="10" y="20" width="16" height="22" rx="3" fill="#EEE3D6"></rect><path d="M13 20c0-6 10-6 10 0" fill="none" stroke="#B08A6A" stroke-width="2.4"></path><circle cx="38" cy="30" r="10" fill="#E1F0E6"></circle><path d="M33 30l3.5 3.5 6-7" fill="none" stroke="#3E8A5E" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"></path><path d="M44 8l1.3 3 3 1.3-3 1.3-1.3 3-1.3-3-3-1.3 3-1.3z" fill="#F6D77A"></path></svg>`,
  calendar: html`<svg width="42" height="40" viewBox="0 0 42 40" aria-hidden="true"><rect x="3" y="7" width="30" height="28" rx="5" fill="#EEEFF7"></rect><rect x="3" y="7" width="30" height="9" rx="4" fill="#ACAFD4"></rect><rect x="10" y="3" width="3" height="8" rx="1.5" fill="#5A5FAA"></rect><rect x="23" y="3" width="3" height="8" rx="1.5" fill="#5A5FAA"></rect><circle cx="13" cy="25" r="3" fill="#5A5FAA"></circle><path d="M36 22l1.3 3 3 1.3-3 1.3-1.3 3-1.3-3-3-1.3 3-1.3z" fill="#F6D77A"></path></svg>`,
  washer: html`<svg width="44" height="40" viewBox="0 0 44 40" aria-hidden="true"><rect x="4" y="14" width="26" height="22" rx="5" fill="#EEE3D6"></rect><circle cx="17" cy="25" r="6.5" fill="#FFFFFF"></circle><circle cx="17" cy="25" r="4" fill="#C8E3F0"></circle><path d="M34 6v22" stroke="#B08A6A" stroke-width="2.4" stroke-linecap="round"></path><path d="M30 28h8l2 8h-12z" fill="#E8C55A"></path></svg>`,
  sunmoon: html`<svg width="110" height="64" viewBox="0 0 110 64" aria-hidden="true"><path d="M8 58 Q55 -6 102 58" fill="none" stroke="#ACAFD4" stroke-opacity="0.5" stroke-width="2" stroke-dasharray="4 5"></path><path d="M24 18a12 12 0 1 0 12 17A10 10 0 0 1 24 18z" fill="#F3D27A"></path><circle cx="86" cy="30" r="10" fill="#F6D77A"></circle></svg>`
};

/* ---------- 共通部品 ---------- */
/* タグの追加・名前・色・削除 */
export function TagEditor(props) {
  var tags = props.settings.tags || [];
  var newName = useState(''), confirmDel = useState(null);
  function upd(fn) { props.store.setSettings(fn); }
  function add() {
    var n = newName[0].trim(); if (!n) return;
    if (tags.some(function (t) { return t.name === n; })) { props.toast && props.toast('同じ名前のタグがあります'); return; }
    var used = tags.map(function (t) { return t.color; });
    var color = PALETTE.find(function (c) { return used.indexOf(c) === -1; }) || PALETTE[tags.length % PALETTE.length];
    upd(function (st) { st.tags = (st.tags || []).concat([{ id: 'tag-' + uid(), name: n, color: color }]); return st; });
    newName[1](''); props.toast && props.toast('タグ「' + n + '」を追加しました');
  }
  return html`<div class="card" style="padding:0;gap:0">
    ${tags.map(function (t, i) {
      return html`<div class="row" style="gap:8px;padding:8px 14px;border-bottom:1px solid var(--line-2);flex-wrap:wrap">
        <label class="sr" for=${'tg-' + t.id}>タグの名前</label>
        <input id=${'tg-' + t.id} class="input" style="flex:1 1 120px;padding:6px 10px;font-size:14px" value=${t.name} onChange=${function (e) { var v = e.target.value.trim(); if (v) upd(function (st) { st.tags[i].name = v; return st; }); else e.target.value = t.name; }} />
        <div class="row" style="gap:4px;flex-wrap:wrap">${PALETTE.slice(0, 8).map(function (c) {
          return html`<button class="swatch" style=${'--c:' + c + ';width:22px;height:22px'} aria-label=${'色 ' + c} aria-pressed=${String(t.color === c)} onClick=${function () { upd(function (st) { st.tags[i].color = c; return st; }); }}></button>`;
        })}</div>
        ${confirmDel[0] === t.id
          ? html`<span class="row" style="gap:6px;flex-basis:100%;justify-content:flex-end"><span class="muted" style="font-size:12px">予定についた印も消えます</span><button class="btn small sub" onClick=${function () { confirmDel[1](null); }}>やめる</button><button class="btn small danger" onClick=${function () { upd(function (st) { st.tags = st.tags.filter(function (x) { return x.id !== t.id; }); return st; }); confirmDel[1](null); }}>削除</button></span>`
          : html`<button class="stepper" aria-label=${t.name + 'を削除'} style="color:var(--bad)" onClick=${function () { confirmDel[1](t.id); }}>×</button>`}
      </div>`;
    })}
    <div class="row" style="padding:10px 12px;gap:8px">
      <label class="sr" for="tg-new">新しいタグの名前</label>
      <input id="tg-new" class="input" style="flex-grow:1" value=${newName[0]} onInput=${function (e) { newName[1](e.target.value); }} onKeyDown=${function (e) { if (e.key === 'Enter' && !e.isComposing) add(); }} placeholder="タグを追加（例：ライブ）" />
      <button class="btn small" style="padding:10px 14px;border-radius:10px;white-space:nowrap;flex:none" onClick=${add}>追加</button>
    </div>
  </div>`;
}
export function TagSheet(props) {
  return html`<${Sheet} title="タグの編集" onClose=${props.onClose}>
    <h2 class="h2" style="font-size:18px">タグの編集</h2>
    <${TagEditor} settings=${props.settings} store=${props.store} toast=${props.toast} />
    <p class="muted" style="font-size:11px;margin:0">名前と色はすぐに保存されます。タグは予定の画面でつけられます。</p>
    <button class="btn" onClick=${props.onClose}>閉じる</button>
  </${Sheet}>`;
}
export function Sheet(props) {
  useEffect(function () {
    function onKey(e) { if (e.key === 'Escape') props.onClose(); }
    document.addEventListener('keydown', onKey);
    return function () { document.removeEventListener('keydown', onKey); };
  }, []);
  return html`<div>
    <button class="scrim" aria-label="閉じる" onClick=${props.onClose}></button>
    <div class="sheet" role="dialog" aria-modal="true" aria-label=${props.title}>
      <div class="grab"></div>
      ${props.children}
    </div>
  </div>`;
}
export function Seg(props) {
  return html`<div class="seg" role="group" aria-label=${props.label}>${props.options.map(function (o) {
    return html`<button aria-pressed=${String(props.value === o[0])} onClick=${function () { props.onChange(o[0]); }}>${o[1]}</button>`;
  })}</div>`;
}
export function Switch(props) {
  return html`<button class="switch" role="switch" aria-checked=${String(!!props.on)} aria-label=${props.label} onClick=${function () { props.onChange(!props.on); }}></button>`;
}
/* 保存しない仮のToDo(体重・歩数)。チェック欄は見た目だけで、記録すると自動でつく */
/* 仮のToDoを押したとき:体重・歩数はその場で入力、起床・就寝は睡眠の記録を開く */
export function openAuto(a, p) {
  if (a.id === 'auto:weight') p.openRecord('weight');
  else if (a.id === 'auto:steps') p.openRecord('steps');
  else p.onSleep();
}
export function AutoRow(props) {
  var a = props.a;
  return html`<div class=${'item' + (a.done ? ' done' : '')} style="--c:var(--accent)">
    <span class=${'box' + (a.done ? ' on' : '')} role="checkbox" aria-checked=${String(!!a.done)} aria-disabled="true" aria-label=${a.title + '(記録すると自動でつきます)'}>${a.done ? '✓' : ''}</span>
    <button class="grow" style="border:none;background:none;padding:0;text-align:left" onClick=${function () { props.onOpen(a); }}><span class="title">${a.title}</span><span class="sub">${a.done ? '記録ずみ' : '記録するとチェックがつきます'}</span></button>
  </div>`;
}
export function Gear(props) { return html`<button class="iconbtn" aria-label="設定" onClick=${props.onClick}>${I.gear}</button>`; }
export function DateNav(props) {
  var isToday = props.date === todayStr();
  return html`<div class="top">
    <div class="datenav">
      <button class="iconbtn plain" aria-label="前の日" onClick=${function () { props.onChange(addDays(props.date, -1)); }}>‹</button>
      <span class="title">${jpDate(props.date)}</span>
      <button class="iconbtn plain" aria-label="次の日" onClick=${function () { props.onChange(addDays(props.date, 1)); }}>›</button>
      ${!isToday && html`<button class="todaybtn" onClick=${function () { props.onChange(todayStr()); }}>今日</button>`}
    </div>
    <${Gear} onClick=${props.onGear} />
  </div>`;
}
export function CatChips(props) {
  var cm = catMap(props.settings);
  var tops = props.settings.cats.filter(function (c) { return !c.parent; });
  var cur = cm[props.value];
  var curRoot = cur ? (cur.parent || cur.id) : null;
  var subs = props.settings.cats.filter(function (c) { return c.parent && c.parent === curRoot; });
  return html`<div class="stack">
    <div class="chips">${tops.map(function (c) {
      return html`<button class="chip" style=${'--c:' + c.color} aria-pressed=${String(curRoot === c.id)} onClick=${function () {
        var s = props.settings.cats.filter(function (x) { return x.parent === c.id; });
        props.onChange(s.length ? s[0].id : c.id);
      }}><span class="dot"></span>${c.name}</button>`;
    })}</div>
    ${subs.length > 0 && html`<div class="stack" style="background:var(--surface-2);border-radius:12px;padding:10px">
      <span class="label">${cm[curRoot].name}の種類</span>
      <div class="chips">${subs.map(function (c) {
        return html`<button class="chip" style=${'--c:' + c.color} aria-pressed=${String(props.value === c.id)} onClick=${function () { props.onChange(c.id); }}><span class="dot"></span>${c.name}</button>`;
      })}</div>
    </div>`}
  </div>`;
}
export function ConflictNote(props) {
  if (!props.list || !props.list.length) {
    if (props.okText) return html`<div class="okbox">${I.ok}<span>${props.okText}</span></div>`;
    return null;
  }
  var cm = props.cm;
  return html`<div class="warnbox" role="alert">${I.warn}<span>${props.list.map(function (o) { return hm(o.start) + '〜' + hm(o.end) + ' の「' + o.title + '」（' + catName(cm, o.cat) + '）'; }).join('、')} と重なっています。このまま保存することもできます。</span></div>`;
}
export function Ring(props) {
  var circ = 2 * Math.PI * 23, frac = props.total ? props.done / props.total : 0;
  return html`<svg width="58" height="58" viewBox="0 0 58 58" role="img" aria-label=${props.total + '件中' + props.done + '件完了'}>
    <circle cx="29" cy="29" r="23" fill="none" stroke="var(--line-2)" stroke-width="7"></circle>
    ${frac > 0 && html`<circle cx="29" cy="29" r="23" fill="none" stroke="var(--accent)" stroke-width="7" stroke-linecap="round" stroke-dasharray=${(circ * frac) + ' ' + circ} transform="rotate(-90 29 29)"></circle>`}
    <text x="29" y="34" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="14" font-weight="600" fill="var(--fg)">${props.done}/${props.total}</text>
  </svg>`;
}

export function tagsOf(settings, ev) {
  var ids = (ev && ev.tags) || [];
  return (settings.tags || []).filter(function (t) { return ids.indexOf(t.id) !== -1; });
}
export function TagPills(props) {
  var list = tagsOf(props.settings, props.ev);
  if (!list.length) return null;
  return html`<span class="row" style="gap:4px;flex-wrap:wrap">${list.map(function (t) {
    return html`<span style=${'font-size:10px;font-weight:700;padding:1px 7px;border-radius:999px;background:' + t.color + ';color:' + inkFor(t.color)}>${t.name}</span>`;
  })}</span>`;
}
