import { DOW, ymd, parse, addDays, todayStr, toMin, hm, jpDate, uid } from '../lib/date.js';
import { catMap, colorOf, catName } from '../lib/cats.js';
import { getDay, taskStats } from '../lib/plan.js';
import { checkTask, uncheckTask } from '../lib/tasks.js';
import { clockOf, avg } from '../lib/sleep.js';
import { autoTodos } from '../lib/records.js';
import { I, ART, safeUrl, AutoRow, openAuto, Seg, Gear, DateNav, Ring } from '../ui/common.js';
import { Shopping } from './shopping.js';
import { toggleTask, linkedActual, openLinkedActual, actualBadge } from '../ui/tasks.js';
const { html, useState } = window.htmPreact;

var WISH_KINDS = { study: '勉強', read: '読書', move: '体を動かす', oshi: '推し活', other: 'その他' };

export function Todo(props) {
  var wishes = (Array.isArray(props.store.state.settings.wishes) ? props.store.state.settings.wishes : []).filter(function (w) { return w && w.name; });
  var s = props.store.state, settings = s.settings, cm = catMap(settings);
  var date = props.date, day = getDay(s.days, date);
  var st = taskStats(day);
  var showDone = useState(false);
  var inbox = s.inbox || [];
  var openInbox = inbox.filter(function (x) { return !x.done; }).sort(function (a, b) { return (a.due || '9999') < (b.due || '9999') ? -1 : (a.due || '9999') > (b.due || '9999') ? 1 : (a.createdAt || 0) - (b.createdAt || 0); });
  var doneInbox = inbox.filter(function (x) { return x.done; }).sort(function (a, b) { return (b.doneAt || 0) - (a.doneAt || 0); });
  function toggleInbox(x) {
    var on = !x.done;
    props.store.setInbox(function (items) { items.forEach(function (i) { if (i.id === x.id) { i.done = on; i.doneAt = on ? Date.now() : null; } }); return items; });
    if (on) props.toast('「' + x.title + '」を完了にしました');
  }
  function dueLabel(x) {
    if (!x.due) return { text: '期限なし', cls: '' };
    var diff = Math.round((parse(x.due) - parse(todayStr())) / 86400000);
    if (x.done) return { text: '完了 ' + (x.doneAt ? jpDate(ymd(new Date(x.doneAt)), false) : ''), cls: '' };
    if (diff < 0) return { text: '期限 ' + jpDate(x.due, false) + '（' + (-diff) + '日すぎています）', cls: 't-bad' };
    if (diff === 0) return { text: '期限 今日', cls: 't-bad' };
    return { text: '期限 ' + jpDate(x.due) + '（あと' + diff + '日）', cls: diff <= 3 ? 't-bad' : '' };
  }
  function inboxRow(x) {
    var color = colorOf(cm, x.cat), dl = dueLabel(x);
    return html`<div class=${'item' + (x.done ? ' done' : '')} style=${'--c:' + color}>
      <button class=${'box' + (x.done ? ' on' : '')} style="padding:0" aria-label=${x.title + (x.done ? 'を未完了に戻す' : 'を完了にする')} aria-pressed=${String(!!x.done)} onClick=${function () { toggleInbox(x); }}>${x.done ? '✓' : ''}</button>
      <button class="grow" style="border:none;background:none;padding:0;text-align:left" onClick=${function () { props.openInbox(date, x); }}><span class="title">${x.title}</span><span class=${'sub ' + dl.cls}>${x.done && x.doneAt ? '完了 ' + jpDate(ymd(new Date(x.doneAt)), false) : dl.text}</span></button>
      <span class="tag" style=${'--c:' + color}>${catName(cm, x.cat)}</span>
    </div>`;
  }
  function toggle(t) { toggleTask(props, date, t); }
  function postpone(t) {
    var next = addDays(date, 1);
    props.store.setDay(date, function (d) { d.tasks = d.tasks.filter(function (x) { return x.id !== t.id; }); if (t.daily) d.dailyOff = (Array.isArray(d.dailyOff) ? d.dailyOff : []).concat([t.daily]); return d; });
    if (!t.daily) props.store.setDay(next, function (d) { d.tasks.push(Object.assign({}, t, { id: uid(), start: null, end: null, done: false, doneAt: null })); return d; }); /* 毎日のやることは明日の分が別に入る */
    props.toast('「' + t.title + '」を明日に回しました');
  }
  function row(t) {
    var color = colorOf(cm, t.cat);
    var sub = t.done ? '完了' + (t.doneAt ? ' ' + hm(clockOf(t.doneAt)) : '') : t.start ? t.start + '–' + t.end : '時間なし';
    var act = linkedActual(day, t), badge = actualBadge(act);
    return html`<div class=${'item' + (t.done ? ' done' : '')} style=${'--c:' + color}>
      <button class=${'box' + (t.done ? ' on' : '')} style="padding:0" aria-label=${t.title + (t.done ? 'を未完了に戻す' : 'を完了にする')} aria-pressed=${String(!!t.done)} onClick=${function () { toggle(t); }}>${t.done ? '✓' : ''}</button>
      <span class="grow"><button class="plainbtn" onClick=${function () { props.openTask(date, t); }}><span class="title">${t.title}</span><span class="sub">${sub}</span></button>
        ${t.done && act && html`<button class="actline" aria-label=${t.title + 'の実績の時刻を直す'} onClick=${function () { openLinkedActual(props, date, act); }}><span class="num">実績 ${act.start}–${act.end}</span>${badge && html`<span class=${'abadge ' + badge.cls}>${badge.text}</span>`}<span class="edit">✎ 直す</span></button>`}</span>
      ${t.note && t.note.path && html`<button class="btn small sub" style="flex:none" onClick=${function () { props.openNote(t.note.path); }}>ノートを開く</button>`}
      <span class="tag" style=${'--c:' + color}>${catName(cm, t.cat)}</span>
    </div>`;
  }
  var chores = day.tasks.filter(function (t) { return t.kind === 'chore'; }).sort(function (a, b) { return (a.start || '99') < (b.start || '99') ? -1 : 1; });
  var todos = day.tasks.filter(function (t) { return t.kind !== 'chore'; }).sort(function (a, b) { return (a.start || '99') < (b.start || '99') ? -1 : 1; });
  var autos = date === todayStr() ? autoTodos(settings, { day: day, nextDay: s.days[addDays(date, 1)] }) : [];
  var body;
  if (props.sub === 'shop') { /* 下で作る */ }
  else if (props.sub === 'plan') {
    body = html`
      <div class="card" style="flex-direction:row;align-items:center;gap:14px">
        <${Ring} done=${st.done} total=${st.total} />
        <div class="stack" style="gap:2px;flex-grow:1"><span style="font-size:16px;font-weight:700">${st.total ? 'あと' + (st.total - st.done) + '件' : 'まだありません'}</span><span class="muted" style="font-size:12px">家事 ${st.choreDone}/${st.choreTotal}・ToDo ${st.todoDone}/${st.todoTotal}</span></div>
        ${ART.broom}
      </div>
      <span class="section-title">家事</span>
      <div class="stack">${chores.length ? chores.map(row) : html`<div class="card"><div class="empty">${ART.washer}<span>右下の＋から、家事リストを選んで追加できます。</span></div></div>`}</div>
      <span class="section-title">ToDo</span>
      <div class="stack">${autos.map(function (a) { return html`<${AutoRow} a=${a} onOpen=${function (x) { openAuto(x, props); }} />`; })}${todos.length ? todos.map(row) : !autos.length && html`<div class="card"><div class="empty"><span>ToDoはありません。</span></div></div>`}</div>
      <div class="between" style="margin-top:4px"><span class="section-title" style="margin:0">いつかやる（日付なし）</span>
        <button class="btn small ghost" style="padding:4px 12px" onClick=${function () { props.openInbox(date, null); }}>＋ 追加</button></div>
      <div class="stack">${openInbox.length ? openInbox.map(inboxRow) : html`<div class="card"><div class="empty"><span>日付を決めずに「どこかでやる」ことを入れておけます。</span></div></div>`}</div>
      <div class="between" style="margin-top:4px"><span class="section-title" style="margin:0">やりたいこと（何度でも）</span>
        <button class="btn small ghost" style="padding:4px 12px" onClick=${function () { props.openWish(null); }}>＋ 追加</button></div>
      <div class="stack">${wishes.length ? wishes.map(function (w) {
        return html`<div class="item" style="--c:var(--accent)">
          <button class="grow" style="border:none;background:none;padding:0;text-align:left" aria-label=${w.name + 'を編集'} onClick=${function () { props.openWish(w); }}><span class="title">${w.name}</span><span class="sub">${w.min}分・${(WISH_KINDS[w.kind] || 'その他') + (w.phoneFree ? '・スマホを置く' : '')}</span></button>
          ${safeUrl(w.link) && html`<a class="btn small sub" style="flex:none;text-decoration:none" href=${w.link} target="_blank" rel="noopener">開く</a>`}
          ${w.note && w.note.path && html`<button class="btn small sub" style="flex:none" onClick=${function () { props.openNote(w.note.path); }}>ノートを開く</button>`}
        </div>`;
      }) : html`<div class="card"><div class="empty"><span>空き時間に誘ってほしいことを入れておけます。</span></div></div>`}</div>
      ${doneInbox.length > 0 && html`<button style="border:none;background:none;padding:4px 0;text-align:left;font-size:12px;color:var(--accent);font-weight:700" onClick=${function () { showDone[1](!showDone[0]); }}>${showDone[0] ? '完了したものを隠す' : '完了したもの（' + doneInbox.length + '件）を表示'}</button>
        ${showDone[0] && html`<div class="stack">${doneInbox.map(inboxRow)}</div>`}`}
      <p class="muted" style="font-size:11px;margin:0">チェックすると、時間を決めたものは予定の時刻で、時間なしのものはチェックした時刻を終わりとして実績に入ります(「✎ 直す」で実際の時刻に直せます)。「いつかやる」は、どの日付を開いても同じリストが出ます。</p>`;
  } else {
    var week = [];
    for (var i = 6; i >= 0; i--) { var dd = addDays(date, -i), x = taskStats(getDay(s.days, dd)); week.push({ date: dd, pct: x.total ? Math.round(x.done / x.total * 100) : null }); }
    var vals = week.filter(function (w) { return w.pct != null; }).map(function (w) { return w.pct; });
    var wAvg = avg(vals);
    var done = day.tasks.filter(function (t) { return t.done; });
    var notDone = day.tasks.filter(function (t) { return !t.done; });
    body = html`
      <div class="card">
        <div class="between">
          <div class="stack" style="gap:2px"><span class="label">この日の達成</span>
            <span style="font-size:14px"><span class="big" style="font-size:28px">${st.done}</span>／${st.total}件<span class="num muted" style="font-size:14px;margin-left:8px">${st.total ? Math.round(st.done / st.total * 100) : 0}%</span></span>
            <span class="muted" style="font-size:12px">家事 ${st.choreDone}/${st.choreTotal}・ToDo ${st.todoDone}/${st.todoTotal}</span></div>
          ${ART.trophy}
        </div>
        <div class="stack" style="border-top:1px solid var(--line-2);padding-top:10px;gap:6px">
          <div class="between" style="font-size:12px"><span style="font-weight:700">この7日間の達成率</span><span class="muted">平均 <span class="num" style="font-weight:600;color:var(--fg)">${wAvg != null ? Math.round(wAvg) + '%' : '--'}</span></span></div>
          <div style="position:relative;height:80px;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));align-items:end;gap:8px;border-bottom:1px solid var(--line)">
            ${wAvg != null && html`<div style=${'position:absolute;left:0;right:0;border-top:1.5px solid var(--fg);bottom:' + (wAvg * 0.8) + 'px'}></div>`}
            ${week.map(function (w, j) { return html`<div style="display:flex;justify-content:center;align-items:flex-end;height:80px"><div style=${'width:100%;max-width:26px;border-radius:5px 5px 0 0;height:' + ((w.pct || 0) * 0.8) + 'px;background:' + (j === 6 ? 'var(--accent)' : '#ACAFD4')}></div></div>`; })}
          </div>
          <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px;text-align:center">
            ${week.map(function (w) { return html`<span class="stack" style="gap:0"><span style="font-size:11px;font-weight:500">${DOW[parse(w.date).getDay()]}</span><span class="num" style="font-size:10px;color:var(--fg-2)">${w.pct != null ? w.pct + '%' : '-'}</span></span>`; })}
          </div>
        </div>
      </div>
      <span class="section-title">終わったもの</span>
      <div class="stack">${done.length ? done.map(function (t) {
        var a = day.actuals.find(function (x) { return x.link === 't:' + t.id; });
        var diff = a && t.start ? (toMin(a.end) - toMin(a.start)) - (toMin(t.end) - toMin(t.start)) : null;
        return html`<div class="item" style=${'--c:' + colorOf(cm, t.cat)}>
          <span class="box on">✓</span>
          <span class="grow"><span class="title">${t.title}</span><span class="sub">${a && t.start ? '予定 ' + t.start + '–' + t.end + ' → 実際 ' + a.start + '–' + a.end : (t.doneAt ? hm(clockOf(t.doneAt)) + ' に完了' : '完了')}</span></span>
          ${diff != null && diff !== 0 && html`<span style="font-size:11px;font-weight:600" class=${diff > 0 ? 't-bad' : 't-good'}>${diff > 0 ? '+' : '−'}${Math.abs(diff)}分</span>`}
        </div>`;
      }) : html`<div class="card"><div class="empty"><span>まだ終わったものはありません。</span></div></div>`}</div>
      ${notDone.length > 0 && html`<span class="section-title">まだのもの</span>
      <div class="stack">${notDone.map(function (t) {
        return html`<div class="item" style="padding:8px 12px"><span style=${'width:8px;height:8px;border-radius:4px;background:' + colorOf(cm, t.cat)}></span>
          <span class="grow"><span style="font-size:13px">${t.title}</span></span>
          <button class="btn small sub" style="border:1.5px solid var(--line)" onClick=${function () { postpone(t); }}>明日に回す</button></div>`;
      })}</div>`}`;
  }
  if (props.sub === 'shop') body = html`<${Shopping} store=${props.store} toast=${props.toast} />`;
  return html`<div class="app">
    ${props.sub === 'shop' ? html`<div class="top"><span class="title" style="font-size:22px">買い物リスト</span><${Gear} onClick=${props.onGear} /></div>`
      : html`<${DateNav} date=${date} onChange=${props.setDate} onGear=${props.onGear} />`}
    <${Seg} label="表示" value=${props.sub} onChange=${props.setSub} options=${[['plan', '予定'], ['done', '実績'], ['shop', '買い物']]} />
    ${body}
    ${props.sub === 'plan' && html`<button class="fab" aria-label="家事・ToDoを追加" onClick=${function () { props.openTask(date, null); }}>${I.plus}</button>`}
  </div>`;
}

/* 家事・ToDoの追加 */
