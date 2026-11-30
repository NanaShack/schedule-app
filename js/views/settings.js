import { DOW, todayStr, toMin, hm, dur, uid } from '../lib/date.js';
import { PALETTE, fillShopping } from '../lib/settings.js';
import { FB_READY } from '../store.js';
import { I, TagEditor, Sheet, Switch } from '../ui/common.js';
import { GoalSheet } from './sleeplog.js';
const { html, useState, useRef } = window.htmPreact;

/* ---------- 設定 ---------- */
export function Settings(props) {
  var store = props.store, s = store.state, settings = s.settings;
  var editCat = useState(null);
  var goalS = useState(false);
  var newChore = useState(''), newChoreMin = useState(30);
  var importS = useState(null);
  var fileRef = useRef(null);
  function upd(fn) { store.setSettings(fn); }
  var tops = settings.cats.filter(function (c) { return !c.parent; });
  function ruleText(c) {
    if (c.rule === 'always') return ['常にOK', 'good'];
    if (c.rule === 'any') return ['どれとでもOK', 'good'];
    if (c.rule === 'none') return ['重なりNG', 'bad'];
    var names = (c.allow || []).map(function (id) { var x = settings.cats.find(function (k) { return k.id === id; }); return x ? x.name : null; }).filter(Boolean);
    return [(names.length ? names.join('・') : 'なし') + 'とだけOK', 'part'];
  }
  function exportData() {
    var data = JSON.stringify({ app: 'schedule-book', version: 1, exportedAt: new Date().toISOString(), settings: settings, days: s.days, inbox: s.inbox || [], shopping: fillShopping(s.shopping) }, null, 2);
    try {
      var blob = new Blob([data], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'schedule-book-' + todayStr() + '.json';
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      props.toast('書き出しました');
    } catch (e) { props.toast('書き出せませんでした'); }
  }
  function onFile(e) {
    var f = e.target.files && e.target.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () { try { var d = JSON.parse(r.result); if (!d || d.app !== 'schedule-book') throw new Error(); importS[1](d); } catch (x) { props.toast('このファイルは読み込めません'); } };
    r.readAsText(f); e.target.value = '';
  }
  return html`<div class="app">
    <div class="top"><div class="row" style="gap:4px;margin-left:-10px"><button class="iconbtn plain" aria-label="戻る" onClick=${props.onBack}>${I.back}</button><h1 style="margin:0;font-size:20px">設定</h1></div></div>

    <span class="section-title">仕事の定例予定</span>
    <div class="card">
      <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px">
        ${[1, 2, 3, 4, 5, 6, 0].map(function (d) {
          var on = settings.work.days.indexOf(d) !== -1;
          return html`<button aria-pressed=${String(on)} aria-label=${DOW[d] + '曜日'} style=${'height:40px;border-radius:10px;font-weight:700;font-size:13px;border:1.5px solid ' + (on ? '#8A93A3' : 'var(--line)') + ';background:' + (on ? '#8A93A3' : 'var(--surface)') + ';color:' + (on ? '#1C2230' : 'var(--muted)')} onClick=${function () { upd(function (st) { st.work.days = on ? st.work.days.filter(function (x) { return x !== d; }) : st.work.days.concat([d]); return st; }); }}>${DOW[d]}</button>`;
        })}
      </div>
      <div class="row" style="flex-wrap:wrap">
        <label for="w-start" style="font-size:13px;color:var(--fg-2)">時間</label>
        <input id="w-start" type="time" class="timein" value=${settings.work.start} onChange=${function (e) { var v = e.target.value; if (v) upd(function (st) { st.work.start = v; return st; }); }} />
        <span class="muted">〜</span>
        <label class="sr" for="w-end">終了</label>
        <input id="w-end" type="time" class="timein" value=${settings.work.end} onChange=${function (e) { var v = e.target.value; if (v) upd(function (st) { st.work.end = v; return st; }); }} />
      </div>
      <div class="between"><span style="font-size:13px">祝日は仕事を入れない</span><${Switch} label="祝日は仕事を入れない" on=${settings.work.skipHoliday} onChange=${function (x) { upd(function (st) { st.work.skipHoliday = x; return st; }); }} /></div>
      <span class="muted" style="font-size:12px;line-height:1.6">選んだ曜日の時間割に自動で入ります。休みの日は、時間割で仕事をタップすると外せます。</span>
    </div>

    <span class="section-title">睡眠の目標</span>
    <div class="card" style="padding:0;gap:0">
      ${[['weekday', '平日'], ['holiday', '休日']].map(function (k, i) {
        var g = settings.goal[k[0]], m = toMin(g.wake) - toMin(g.bed); if (m <= 0) m += 1440;
        return html`<button class="between" style=${'border:none;background:none;padding:12px 14px;text-align:left;' + (i === 0 ? 'border-bottom:1px solid var(--line-2)' : '')} onClick=${function () { goalS[1](true); }}>
          <span style="font-size:13px;font-weight:700;width:36px">${k[1]}</span><span class="num" style="flex-grow:1;font-size:14px">${hm(toMin(g.bed))} → ${hm(toMin(g.wake))}</span>
          <span class="num" style="font-size:14px;font-weight:600;color:var(--accent)">${dur(m)}</span><span class="muted">›</span></button>`;
      })}
    </div>

    <span class="section-title">家事リストとかかる時間</span>
    <div class="card" style="padding:0;gap:0">
      ${settings.chores.map(function (c, i) {
        return html`<div class="row" style="gap:6px;padding:8px 12px;border-bottom:1px solid var(--line-2)">
          <span class="stack" style="gap:0">
            <button class="stepper" style="width:26px;height:20px;border-radius:6px;font-size:10px" aria-label=${c.name + 'を上へ'} disabled=${i === 0} onClick=${function () { upd(function (st) { var a = st.chores; var x = a[i]; a[i] = a[i - 1]; a[i - 1] = x; return st; }); }}>▲</button>
            <button class="stepper" style="width:26px;height:20px;border-radius:6px;font-size:10px" aria-label=${c.name + 'を下へ'} disabled=${i === settings.chores.length - 1} onClick=${function () { upd(function (st) { var a = st.chores; var x = a[i]; a[i] = a[i + 1]; a[i + 1] = x; return st; }); }}>▼</button>
          </span>
          <span style="flex-grow:1;font-size:14px;min-width:0;overflow-wrap:anywhere">${c.name}</span>
          <button class="stepper" aria-label=${c.name + 'を5分短くする'} onClick=${function () { upd(function (st) { st.chores[i].min = Math.max(5, st.chores[i].min - 5); return st; }); }}>−</button>
          <span class="num" style="font-size:13px;width:40px;text-align:center">${c.min}分</span>
          <button class="stepper" aria-label=${c.name + 'を5分長くする'} onClick=${function () { upd(function (st) { st.chores[i].min += 5; return st; }); }}>+</button>
          <button class="stepper" aria-label=${c.name + 'を削除'} style="color:var(--bad)" onClick=${function () { upd(function (st) { st.chores.splice(i, 1); return st; }); }}>×</button>
        </div>`;
      })}
      <div class="row" style="padding:10px 12px">
        <label class="sr" for="nc">家事の名前</label><input id="nc" class="input" style="flex-grow:1" value=${newChore[0]} onInput=${function (e) { newChore[1](e.target.value); }} placeholder="家事を追加" />
        <label class="sr" for="nc-min">かかる時間</label>
        <select id="nc-min" class="input" style="width:auto;flex:none" value=${String(newChoreMin[0])} onChange=${function (e) { newChoreMin[1](+e.target.value); }}>${[5, 10, 15, 20, 30, 45, 60, 90, 120].map(function (n) { return html`<option value=${String(n)}>${n}分</option>`; })}</select>
        <button class="btn small" style="padding:10px 14px;border-radius:10px;white-space:nowrap;flex:none" onClick=${function () { var t = newChore[0].trim(); if (!t) return; var mm = newChoreMin[0]; upd(function (st) { st.chores.push({ name: t, min: mm }); return st; }); newChore[1](''); }}>追加</button>
      </div>
    </div>

    <span class="section-title">カテゴリ・色・重なりのルール</span>
    <div class="card" style="padding:0;gap:0">
      ${tops.map(function (c) {
        var rt = ruleText(c);
        var subs = settings.cats.filter(function (x) { return x.parent === c.id; });
        return html`<button class="row" style="border:none;background:none;padding:10px 14px;border-bottom:1px solid var(--line-2);text-align:left;gap:10px" onClick=${function () { editCat[1](c.id); }}>
            <span style=${'width:16px;height:16px;border-radius:8px;flex:none;background:' + c.color}></span>
            <span style="flex-grow:1;font-size:14px;font-weight:500">${c.name}</span>
            <span class=${rt[1] === 'good' ? 'chip-good' : rt[1] === 'bad' ? 'chip-bad' : ''} style=${rt[1] === 'part' ? 'font-size:11px;padding:2px 8px;border-radius:999px;background:var(--accent-soft);color:var(--fg)' : 'font-size:11px;padding:2px 8px'}>${rt[0]}</span><span class="muted">›</span>
          </button>
          ${subs.map(function (sc) {
            return html`<button class="row" style="border:none;background:none;padding:8px 14px 8px 38px;border-bottom:1px solid var(--line-2);text-align:left;gap:10px" onClick=${function () { editCat[1](sc.id); }}>
              <span style=${'width:14px;height:14px;border-radius:7px;flex:none;background:' + sc.color}></span><span style="flex-grow:1;font-size:13px">${sc.name}</span><span class="muted" style="font-size:11px">${c.name}と同じ ›</span></button>`;
          })}`;
      })}
      <button style="border:none;background:none;padding:12px 14px;text-align:left;font-weight:700;color:var(--accent);font-size:14px" onClick=${function () { var id = 'c' + uid(); upd(function (st) { st.cats.push({ id: id, name: '新しいカテゴリ', color: '#7EC8E8', rule: 'any', allow: [] }); return st; }); editCat[1](id); }}>＋ カテゴリを追加</button>
    </div>
    <p class="muted" style="font-size:11px;margin:0">ルールは、重なった2つの予定のどちらから見てもOKなら警告しません。「常にOK」のカテゴリは相手に関係なく警告しません。</p>

    <span class="section-title">予定のタグ</span>
    <${TagEditor} settings=${settings} store=${store} toast=${props.toast} />
    <p class="muted" style="font-size:11px;margin:0">タグは重なりのルールとは関係ありません。予定に印をつけて、マンスリーで絞り込むためのものです。</p>

    <span class="section-title">そのほか</span>
    <div class="card" style="padding:0;gap:0">
      <div class="between" style="padding:12px 14px;border-bottom:1px solid var(--line-2)"><span style="font-size:14px">保存先</span><span class="muted" style="font-size:12px;text-align:right;overflow-wrap:anywhere">${s.mode === 'db' ? 'Googleアカウント' + (s.user && s.user.email ? '（' + s.user.email + '）' : '') : 'この端末だけ'}</span></div>
      ${s.mode === 'db' ? html`<button class="between" style="border:none;background:none;padding:12px 14px;text-align:left;border-bottom:1px solid var(--line-2)" onClick=${store.signOut}><span style="font-size:14px">ログアウト</span><span class="muted" style="font-size:12px">›</span></button>`
        : FB_READY && html`<button class="between" style="border:none;background:none;padding:12px 14px;text-align:left;border-bottom:1px solid var(--line-2)" onClick=${store.useCloud}><span style="font-size:14px">Googleアカウントに保存する</span><span class="muted" style="font-size:12px">PCとスマホで共有 ›</span></button>`}
      <button class="between" style="border:none;background:none;padding:12px 14px;text-align:left;border-bottom:1px solid var(--line-2)" onClick=${exportData}><span style="font-size:14px">データを書き出す</span><span class="muted" style="font-size:12px">JSONファイル ›</span></button>
      <button class="between" style="border:none;background:none;padding:12px 14px;text-align:left" onClick=${function () { fileRef.current && fileRef.current.click(); }}><span style="font-size:14px">データを読み込む</span><span class="muted" style="font-size:12px">書き出したファイルから ›</span></button>
      <label class="sr" for="imp">バックアップファイル</label><input id="imp" ref=${fileRef} type="file" accept="application/json,.json" class="sr" onChange=${onFile} />
    </div>
    <p class="muted" style="font-size:11px;margin:0">ダークモードは端末の設定に合わせて切り替わります。祝日は2025〜2027年に対応しています。</p>

    ${editCat[0] && html`<${CatSheet} settings=${settings} id=${editCat[0]} store=${store} toast=${props.toast} onClose=${function () { editCat[1](null); }} />`}
    ${goalS[0] && html`<${GoalSheet} settings=${settings} store=${store} toast=${props.toast} onClose=${function () { goalS[1](false); }} />`}
    ${importS[0] && html`<${Sheet} title="読み込み" onClose=${function () { importS[1](null); }}>
      <h2 class="h2" style="font-size:18px">データを読み込みますか？</h2>
      <p style="margin:0;font-size:14px;line-height:1.6">今のデータは、ファイルの内容（${Object.keys(importS[0].days || {}).length}日分）に置き換わります。</p>
      <div class="btns"><button class="btn sub" onClick=${function () { importS[1](null); }}>やめる</button><button class="btn danger" onClick=${function () { store.importAll(importS[0]); importS[1](null); props.toast('読み込みました'); }}>置き換える</button></div>
    </${Sheet}>`}
  </div>`;
}
export function CatSheet(props) {
  var settings = props.settings;
  var c = settings.cats.find(function (x) { return x.id === props.id; });
  var f = useState(c ? JSON.parse(JSON.stringify(c)) : null);
  var del = useState(false);
  var newSub = useState('');
  if (!c || !f[0]) return null;
  var v = f[0], set = function (k, val) { var n = Object.assign({}, v); n[k] = val; f[1](n); };
  var isSub = !!v.parent;
  var tops = settings.cats.filter(function (x) { return !x.parent; });
  var subs = settings.cats.filter(function (x) { return x.parent === v.id; });
  function save() {
    props.store.setSettings(function (st) { st.cats = st.cats.map(function (x) { return x.id === v.id ? v : x; }); return st; });
    props.toast('カテゴリを保存しました'); props.onClose();
  }
  function remove() {
    props.store.setSettings(function (st) {
      st.cats = st.cats.filter(function (x) { return x.id !== v.id && x.parent !== v.id; });
      st.cats.forEach(function (x) { if (x.allow) x.allow = x.allow.filter(function (a) { return a !== v.id; }); });
      return st;
    });
    props.toast('カテゴリを削除しました（使っていた予定は「その他」として表示されます）'); props.onClose();
  }
  function addSub() {
    var name = newSub[0].trim(); if (!name) return;
    var id = 'c' + uid();
    props.store.setSettings(function (st) { st.cats.push({ id: id, name: name, color: v.color, parent: v.id }); return st; });
    newSub[1]('');
  }
  return html`<${Sheet} title="カテゴリ" onClose=${props.onClose}>
    <h2 class="h2" style="font-size:18px">カテゴリを編集</h2>
    <label class="field" for="cat-name">名前<input id="cat-name" class="input" value=${v.name} onInput=${function (e) { set('name', e.target.value); }} /></label>
    <div class="stack"><span class="label">色</span>
      <div class="chips">${PALETTE.map(function (p) { return html`<button class="swatch" style=${'--c:' + p} aria-label=${'色 ' + p} aria-pressed=${String(v.color.toUpperCase() === p.toUpperCase())} onClick=${function () { set('color', p); }}></button>`; })}
        <label class="row" style="font-size:12px;color:var(--muted)">ほかの色<input type="color" value=${v.color} onInput=${function (e) { set('color', e.target.value.toUpperCase()); }} style="width:36px;height:30px;border:none;background:none;padding:0" /></label></div>
    </div>
    ${isSub ? html`<p class="muted" style="margin:0;font-size:13px">重なりのルールは「${(settings.cats.find(function (x) { return x.id === v.parent; }) || {}).name}」と同じです。</p>` : html`
      <fieldset style="border:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px">
        <legend class="label" style="padding:0;margin-bottom:6px">重なりのルール</legend>
        ${[['always', '常にOK', '相手のルールに関係なく、何と重なっても警告しない'], ['any', 'どれとでもOK', '自分からは警告しない（相手がNGなら警告）'], ['pick', '指定したカテゴリとだけOK', '選んだカテゴリ以外と重なると警告'], ['none', '重なりNG', '何と重なっても警告（「常にOK」のカテゴリは除く）']].map(function (r) {
          return html`<label class="row" style="align-items:flex-start;font-size:13px;line-height:1.5"><input type="radio" name="rule" checked=${v.rule === r[0]} onChange=${function () { set('rule', r[0]); }} style="margin-top:3px;accent-color:var(--accent)" />
            <span class="stack" style="gap:0"><span style="font-weight:500">${r[1]}</span><span class="muted" style="font-size:11px">${r[2]}</span></span></label>`;
        })}
      </fieldset>
      ${v.rule === 'pick' && html`<div class="stack" style="background:var(--surface-2);border-radius:10px;padding:10px">
        <span class="label">重なってOKなカテゴリ</span>
        <div class="chips">${tops.map(function (t) {
          var on = (v.allow || []).indexOf(t.id) !== -1;
          return html`<button class="chip" style=${'--c:' + t.color} aria-pressed=${String(on || t.rule === 'always')} disabled=${t.rule === 'always'} onClick=${function () { set('allow', on ? v.allow.filter(function (a) { return a !== t.id; }) : (v.allow || []).concat([t.id])); }}>${(on || t.rule === 'always') && '✓ '}${t.name}${t.rule === 'always' ? '（常にOK）' : ''}</button>`;
        })}</div>
      </div>`}
      <div class="stack"><span class="label">小カテゴリ</span>
        ${subs.length ? html`<div class="chips">${subs.map(function (sc) { return html`<span class="chip" style=${'--c:' + sc.color}><span class="dot"></span>${sc.name}</span>`; })}</div>` : html`<span class="muted" style="font-size:12px">なし</span>`}
        <div class="row"><label class="sr" for="sub-new">小カテゴリの名前</label><input id="sub-new" class="input" style="flex-grow:1" value=${newSub[0]} onInput=${function (e) { newSub[1](e.target.value); }} placeholder="小カテゴリを追加" /><button class="btn small" style="padding:10px 14px;border-radius:10px;white-space:nowrap;flex:none" onClick=${addSub}>追加</button></div>
      </div>`}
    <div class="btns"><button class="btn sub" onClick=${props.onClose}>キャンセル</button><button class="btn" onClick=${save}>保存</button></div>
    ${v.id !== 'other' && (del[0] ? html`<div class="btns"><button class="btn sub" onClick=${function () { del[1](false); }}>やめる</button><button class="btn danger" onClick=${remove}>本当に削除する</button></div>` : html`<button class="btn danger" onClick=${function () { del[1](true); }}>このカテゴリを削除</button>`)}
  </${Sheet}>`;
}
