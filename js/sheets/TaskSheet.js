import { toMin, hm, hm2, jpDate, uid, todayStr, nowMin } from '../lib/date.js';
import { catMap } from '../lib/cats.js';
import { getDay, planItems, findConflicts } from '../lib/plan.js';
import { todayFreeSlots, placeChores } from '../lib/free.js';
import { completeTaskAt, taskMinutes } from '../lib/tasks.js';
import { ART, Sheet, Seg, Switch, CatChips, ConflictNote } from '../ui/common.js';
import { isOffDay, SLOTS } from '../lib/today.js';
const { html, useState } = window.htmPreact;

export function TaskSheet(props) {
  var settings = props.settings, cm = catMap(settings);
  var day = getDay(props.days, props.date);
  var editing = props.task;
  var offDay = isOffDay(props.date, day); /* 休日は時刻を決めずに入れるのが基本 */
  var kindS = useState(editing ? (editing.kind === 'chore' ? 'chore' : 'todo') : 'chore');
  var kind = kindS[0];
  function setKind(k) { kindS[1](k); if (!editing) timed[1](k === 'chore' && !offDay); }
  var picked = useState([]);
  var stepS = useState('pick'); /* 家事の複数登録:pick(選ぶ) → confirm(1件ずつ時刻を決めて登録) */
  var slotS = useState(editing ? (editing.slot || 'any') : 'any');
  var draft = useState(''), draftMin = useState(30), saveToList = useState(true);
  var timed = useState(editing ? !!editing.start : !offDay);
  var touched = useState(false);
  var doneEnd = useState(editing && editing.end ? editing.end : hm2(nowMin())), doneStart = useState(''), doneErr = useState('');
  var start = useState(editing && editing.start ? editing.start : '19:00');
  var todo = useState(editing ? { title: editing.title, cat: editing.cat, end: editing.end || '20:00' } : { title: '', cat: 'other', end: '20:00' });
  var del = useState(false);
  var dated = useState(true), due = useState('');
  function moveToInbox() {
    props.store.setDay(props.date, function (d) { d.tasks = d.tasks.filter(function (t) { return t.id !== editing.id; }); d.actuals = d.actuals.filter(function (a) { return a.link !== 't:' + editing.id; }); return d; });
    props.store.setInbox(function (items) { items.push({ id: uid(), title: todo[0].title.trim() || editing.title, cat: todo[0].cat, due: null, done: false, doneAt: null, createdAt: Date.now() }); return items; });
    props.toast('「いつかやる」に移しました'); props.onClose();
  }

  // 家事：空き時間の先頭へ選んだ順に仮置き。置けないものは start(19:00) から10分あけて並べる
  var plan = [];
  if (kind === 'chore' && !editing) {
    var slots = todayFreeSlots({ settings: settings, days: props.days, date: props.date, now: props.date === todayStr() ? nowMin() : null });
    var placed = touched[0] ? picked[0].map(function () { return null; }) : placeChores(picked[0], slots);
    var cursor = toMin(start[0]), usedFallback = false;
    picked[0].forEach(function (p, i) {
      var r = placed[i], s0, e0;
      if (p.start) { s0 = toMin(p.start); e0 = s0 + p.min; } /* 1件ずつ決めた開始 */
      else if (r) { s0 = r.start; e0 = r.end; }
      else { s0 = cursor + (usedFallback ? 10 : 0); e0 = s0 + p.min; cursor = e0; usedFallback = true; }
      plan.push({ name: p.name, min: p.min, start: s0, end: e0, i: i });
    });
  }
  var others = planItems(settings, day).filter(function (o) { return !(editing && o.key === 't:' + editing.id); });
  var conflicts = [];
  if (timed[0]) {
    if (kind === 'chore' && !editing) plan.forEach(function (p) { conflicts = conflicts.concat(findConflicts(cm, { key: 'n' + p.i, cat: 'house', start: p.start, end: p.end }, others)); });
    else { var ss = toMin(start[0]), ee = kind === 'chore' && editing ? ss + (editing.min || 30) : toMin(todo[0].end); if (ee <= ss) ee += 1440; conflicts = findConflicts(cm, { key: 'x', cat: editing && editing.kind === 'chore' ? 'house' : todo[0].cat, start: ss, end: ee }, others); }
  }
  var uniq = []; conflicts.forEach(function (c) { if (uniq.indexOf(c) === -1) uniq.push(c); }); conflicts = uniq;

  function togglePick(c) {
    var has = picked[0].some(function (p) { return p.name === c.name; });
    picked[1](has ? picked[0].filter(function (p) { return p.name !== c.name; }) : picked[0].concat([{ name: c.name, min: c.min }]));
  }
  function addCustom() {
    var t = draft[0].trim(); if (!t) return;
    if (!picked[0].some(function (p) { return p.name === t; })) picked[1](picked[0].concat([{ name: t, min: draftMin[0], custom: true }]));
    if (saveToList[0] && !settings.chores.some(function (c) { return c.name === t; })) props.store.setSettings(function (st) { st.chores.push({ name: t, min: draftMin[0] }); return st; });
    draft[1]('');
  }
  function adjust(i, d) { var n = picked[0].slice(); n[i] = Object.assign({}, n[i], { min: Math.max(5, n[i].min + d) }); picked[1](n); }
  function setPickStart(i, v) { var n = picked[0].slice(); n[i] = Object.assign({}, n[i], { start: v || null }); picked[1](n); }
  function setPickMin(i, v) { var m = parseInt(v, 10); if (!(m > 0)) return; var n = picked[0].slice(); n[i] = Object.assign({}, n[i], { min: Math.min(600, m) }); picked[1](n); }
  function save() {
    if (editing) {
      props.store.setDay(props.date, function (d) {
        d.tasks.forEach(function (t) {
          if (t.id !== editing.id) return;
          if (t.kind !== 'chore') { t.title = todo[0].title.trim() || t.title; t.cat = todo[0].cat; }
          if (timed[0]) { t.start = start[0]; t.end = t.kind === 'chore' ? hm2(toMin(start[0]) + (t.min || 30)) : todo[0].end; delete t.slot; } else { t.start = null; t.end = null; if (slotS[0] === 'any') delete t.slot; else t.slot = slotS[0]; }
        });
        return d;
      });
      props.toast('保存しました'); props.onClose(); return;
    }
    if (kind === 'chore') {
      if (!picked[0].length) return;
      props.store.setDay(props.date, function (d) {
        plan.forEach(function (p) {
          var tk = { id: uid(), kind: 'chore', title: p.name, cat: 'house', min: p.min, start: timed[0] ? hm2(p.start) : null, end: timed[0] ? hm2(p.end) : null, done: false, doneAt: null };
          if (!timed[0] && slotS[0] !== 'any') tk.slot = slotS[0];
          d.tasks.push(tk);
        });
        return d;
      });
      props.toast(plan.length + '件の家事を追加しました');
    } else {
      if (!todo[0].title.trim()) return;
      if (!dated[0]) {
        var dueV = due[0] || null;
        props.store.setInbox(function (items) { items.push({ id: uid(), title: todo[0].title.trim(), cat: todo[0].cat, due: dueV, done: false, doneAt: null, createdAt: Date.now() }); return items; });
        props.toast('「いつかやる」に追加しました'); props.onClose(); return;
      }
      var nt = { id: uid(), kind: 'todo', title: todo[0].title.trim(), cat: todo[0].cat, start: timed[0] ? start[0] : null, end: timed[0] ? todo[0].end : null, done: false, doneAt: null };
      if (!timed[0] && slotS[0] !== 'any') nt.slot = slotS[0];
      props.store.setDay(props.date, function (d) { d.tasks.push(nt); return d; });
      props.toast('ToDoを追加しました');
    }
    props.onClose();
  }
  function completeHere() {
    var r = { end: doneEnd[0] }; if (doneStart[0]) r.start = doneStart[0];
    if (taskMinutes(editing) == null && !r.start) { doneErr[1]('開始と終了の両方を入れてください'); return; }
    if (r.start && toMin(r.end) <= toMin(r.start)) { doneErr[1]('終了は開始より後の時刻にしてください'); return; }
    props.store.setDay(props.date, function (d) { return completeTaskAt(d, editing.id, r, Date.now()); });
    props.toast('完了にしました'); props.onClose();
  }
  function remove() {
    props.store.setDay(props.date, function (d) {
      d.tasks = d.tasks.filter(function (t) { return t.id !== editing.id; }); d.actuals = d.actuals.filter(function (a) { return a.link !== 't:' + editing.id; });
      if (editing.daily) d.dailyOff = (Array.isArray(d.dailyOff) ? d.dailyOff : []).concat([editing.daily]); /* 毎日のやることはこの日だけ外す */
      return d;
    });
    props.toast(editing.daily ? 'この日の「' + editing.title + '」を外しました' : '削除しました'); props.onClose();
  }
  var canSave = editing ? true : kind === 'chore' ? picked[0].length > 0 : !!todo[0].title.trim();
  var choreNew = !editing && kind === 'chore', confirmStep = choreNew && stepS[0] === 'confirm';
  var slotChips = html`<div class="stack" style="gap:6px"><span class="label">だいたいいつ(ホームの休日表示で、この枠に並びます)</span>
    <div class="seg" role="group" aria-label="枠">${SLOTS.map(function (sv) { return html`<button aria-pressed=${String(slotS[0] === sv[0])} onClick=${function () { slotS[1](sv[0]); }}>${sv[1]}</button>`; })}</div></div>`;

  return html`<${Sheet} title="追加" onClose=${props.onClose}>
    <div class="between"><div class="row" style="gap:10px">${ART.washer}<h2 class="h2" style="font-size:18px">${editing ? '編集する' : confirmStep ? '時間を決めて登録' : '追加する'}</h2></div><span class="muted" style="font-size:13px">${jpDate(props.date)}</span></div>
    ${!editing && !confirmStep && html`<${Seg} label="種類" value=${kind} onChange=${setKind} options=${[['chore', '家事'], ['todo', 'ToDo']]} />`}
    ${editing && editing.kind === 'chore' && html`<p style="margin:0;font-size:16px;font-weight:700">${editing.title}<span class="num muted" style="font-size:12px;margin-left:8px">${editing.min || 30}分</span></p>`}

    ${choreNew && !confirmStep && html`
      <div class="stack"><span class="label">家事リストから選ぶ（複数選べます・数字はかかる時間）</span>
        <div class="chips">${settings.chores.map(function (c) {
          var on = picked[0].some(function (p) { return p.name === c.name; });
          return html`<button class="chip" style="--c:#B08A6A" aria-pressed=${String(on)} onClick=${function () { togglePick(c); }}>${on && html`<span style="color:#8B5E3C;font-weight:700">✓</span>`}${c.name}<span class="min">${c.min}分</span></button>`;
        })}${picked[0].filter(function (p) { return p.custom; }).map(function (p) { return html`<button class="chip" style="--c:#B08A6A" aria-pressed="true" onClick=${function () { togglePick(p); }}>✓ ${p.name}<span class="min">${p.min}分</span></button>`; })}</div>
      </div>
      <div class="stack"><label class="label" for="cus">リストにないときは入力</label>
        <div class="row"><input id="cus" class="input" style="flex-grow:1" value=${draft[0]} onInput=${function (e) { draft[1](e.target.value); }} placeholder="例：換気扇の掃除" />
          <label class="sr" for="cus-min">かかる時間</label>
          <select id="cus-min" class="input" style="width:auto;flex:none" value=${String(draftMin[0])} onChange=${function (e) { draftMin[1](+e.target.value); }}>${[10, 15, 20, 30, 45, 60, 90, 120].map(function (n) { return html`<option value=${String(n)}>${n}分</option>`; })}</select>
          <button class="btn small" style="background:#B08A6A;color:#fff;padding:10px 14px;border-radius:10px;white-space:nowrap;flex:none" onClick=${addCustom}>追加</button></div>
        <label class="row" style="font-size:13px;color:var(--fg-2)"><input type="checkbox" checked=${saveToList[0]} onChange=${function (e) { saveToList[1](e.target.checked); }} style="width:18px;height:18px;accent-color:var(--accent)" />入力した家事を、かかる時間ごと家事リストに保存する</label>
      </div>`}

    ${confirmStep && html`<div class="stack" style="gap:10px">
      <div class="between"><span class="stack" style="gap:0"><span style="font-size:14px;font-weight:500">時間を決める</span><span class="muted" style="font-size:11px">${timed[0] ? '1件ずつ開始と所要時間を変えられます' : '時刻なしで登録します(あとから編集で決められます)'}</span></span><${Switch} label="時間を決める" on=${timed[0]} onChange=${timed[1]} /></div>
      ${timed[0] ? html`<div class="group">${plan.map(function (p) {
        return html`<div class="stack" style="gap:6px">
          <div class="between"><span style="font-size:15px;font-weight:700;min-width:0;overflow-wrap:anywhere">${p.name}</span><span class="num muted" style="font-size:12px;white-space:nowrap">〜${hm(p.end)}</span></div>
          <div class="row" style="gap:8px;flex-wrap:wrap">
            <label class="sr" for=${'cs-' + p.i}>${p.name}の開始</label>
            <input id=${'cs-' + p.i} type="time" class="timein" value=${hm2(p.start)} onChange=${function (e) { setPickStart(p.i, e.target.value); }} />
            <span class="row" style="gap:4px;margin-left:auto">
              <button class="stepper" aria-label=${p.name + 'を5分短くする'} onClick=${function () { adjust(p.i, -5); }}>−</button>
              <label class="sr" for=${'cm-' + p.i}>${p.name}の所要時間(分)</label>
              <input id=${'cm-' + p.i} class="timein" type="number" inputmode="numeric" min="5" style="width:64px;text-align:right" value=${p.min} onChange=${function (e) { setPickMin(p.i, e.target.value); }} /><span style="font-size:12px">分</span>
              <button class="stepper" aria-label=${p.name + 'を5分長くする'} onClick=${function () { adjust(p.i, 5); }}>+</button>
            </span>
          </div>
        </div>`;
      })}</div>
      <span class="muted" style="font-size:11px">はじめは空いている時間に選んだ順で並べています。開始を変えたものだけ、その時刻になります。</span>
      <${ConflictNote} cm=${cm} list=${conflicts} />` : slotChips}
    </div>`}

    ${(kind === 'todo' && !editing) || (editing && editing.kind !== 'chore') ? html`
      <label class="field" for="td-title">やること<input id="td-title" class="input" value=${todo[0].title} onInput=${function (e) { todo[1](Object.assign({}, todo[0], { title: e.target.value })); }} placeholder="例：市役所に書類を出す" /></label>
      <div class="stack"><span class="label">カテゴリ</span><${CatChips} settings=${settings} value=${todo[0].cat} onChange=${function (c) { todo[1](Object.assign({}, todo[0], { cat: c })); }} /></div>
      ${!editing && html`<div class="stack" style="border-top:1px solid var(--line-2);padding-top:12px;gap:10px">
        <div class="between"><span class="stack" style="gap:0"><span style="font-size:14px;font-weight:500">日付を決める</span><span class="muted" style="font-size:11px">${dated[0] ? jpDate(props.date) + 'のToDoに入れる' : '日付なしの「いつかやる」に入れる'}</span></span><${Switch} label="日付を決める" on=${dated[0]} onChange=${dated[1]} /></div>
        ${!dated[0] && html`<div class="between"><label for="td-due" style="font-size:13px;color:var(--fg-2)">期限（あれば）</label><span class="row" style="gap:6px"><input id="td-due" type="date" class="timein" value=${due[0]} onChange=${function (e) { due[1](e.target.value); }} />${due[0] && html`<button class="stepper" aria-label="期限を消す" onClick=${function () { due[1](''); }}>×</button>`}</span></div>`}
      </div>`}` : null}

    ${!choreNew && html`<div class="stack" style=${'border-top:1px solid var(--line-2);padding-top:12px;gap:10px;' + (!editing && kind === 'todo' && !dated[0] ? 'display:none' : '')}>
      <div class="between"><span style="font-size:14px;font-weight:500">時間を決める</span><${Switch} label="時間を決める" on=${timed[0]} onChange=${timed[1]} /></div>
      ${timed[0] ? html`<div class="row" style="flex-wrap:wrap;gap:10px">
        <label for="tk-start" style="font-size:13px;color:var(--fg-2)">開始</label>
        <input id="tk-start" type="time" class="timein" value=${start[0]} onChange=${function (e) { if (e.target.value) { start[1](e.target.value); touched[1](true); } }} />
        ${kind === 'todo' && !editing || (editing && editing.kind !== 'chore') ? html`<label for="tk-end" style="font-size:13px;color:var(--fg-2)">終了</label><input id="tk-end" type="time" class="timein" value=${todo[0].end} onChange=${function (e) { if (e.target.value) todo[1](Object.assign({}, todo[0], { end: e.target.value })); }} />`
        : html`<span style="font-size:13px;color:var(--fg-2)">→ 終了</span><span class="num" style="font-size:16px;font-weight:600;padding:6px 10px;border-radius:8px;background:var(--accent-soft);color:var(--accent)">${hm(toMin(start[0]) + (editing.min || 30))}</span><span class="muted" style="font-size:11px">自動</span>`}
      </div>` : slotChips}
      ${timed[0] && html`<${ConflictNote} cm=${cm} list=${conflicts} />`}
    </div>`}

    ${editing && !editing.done && html`<div class="stack" style="border-top:1px solid var(--line-2);padding-top:12px;gap:10px">
      <span style="font-size:14px;font-weight:500">終わった時刻を入れて完了</span>
      <div class="row" style="flex-wrap:wrap;gap:10px">
        <label for="tk-dstart" style="font-size:13px;color:var(--fg-2)">${editing && taskMinutes(editing) == null ? '開始' : '開始（任意）'}</label>
        <input id="tk-dstart" type="time" class="timein" value=${doneStart[0]} onChange=${function (e) { doneStart[1](e.target.value); }} />
        <label for="tk-dend" style="font-size:13px;color:var(--fg-2)">終了</label>
        <input id="tk-dend" type="time" class="timein" value=${doneEnd[0]} onChange=${function (e) { if (e.target.value) doneEnd[1](e.target.value); }} />
      </div>
      ${doneErr[0] && html`<span role="alert" style="font-size:12px;color:var(--bad, #C0392B)">${doneErr[0]}</span>`}
      <button class="btn sub" onClick=${completeHere}>この時刻で完了にする</button>
    </div>`}
    ${choreNew && !confirmStep ? html`<div class="btns"><button class="btn sub" onClick=${props.onClose}>キャンセル</button>
        <button class="btn" style=${canSave ? '' : 'opacity:.5'} onClick=${function () { if (canSave) stepS[1]('confirm'); }}>${picked[0].length ? '次へ(' + picked[0].length + '件)' : '次へ'}</button></div>`
      : html`<div class="btns"><button class="btn sub" onClick=${confirmStep ? function () { stepS[1]('pick'); } : props.onClose}>${confirmStep ? '戻る' : 'キャンセル'}</button>
        <button class="btn" style=${canSave ? '' : 'opacity:.5'} onClick=${save}>${editing ? '保存' : confirmStep ? picked[0].length + '件を登録' : '追加'}</button></div>`}
    ${editing && editing.kind !== 'chore' && html`<button class="btn sub" onClick=${moveToInbox}>日付なし（いつかやる）に移す</button>`}
    ${editing && (del[0] ? html`<div class="btns"><button class="btn sub" onClick=${function () { del[1](false); }}>やめる</button><button class="btn danger" onClick=${remove}>本当に削除する</button></div>` : html`<button class="btn danger" onClick=${function () { del[1](true); }}>削除</button>`)}
  </${Sheet}>`;
}


/* いつかやる（日付なし）の追加・編集 */
