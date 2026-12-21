import { DOW, ymd, parse, todayStr, toMin, isNatHoliday, jpDate } from '../lib/date.js';
import { catMap, colorOf, catName } from '../lib/cats.js';
import { getDay } from '../lib/plan.js';
import { todayTaskList } from '../lib/tasks.js';
import { TaskRow, QuickAdd, addQuickTodo, linkedActual } from '../ui/tasks.js';
import { koyanagiEventsFor, sortKoyanagi, slotText, slotTypeName, calendarEvents } from '../lib/koyanagi.js';
import { I, ART, safeUrl, TagSheet, Seg, Gear, tagsOf, TagPills } from '../ui/common.js';
const { html, useState, useEffect } = window.htmPreact;

/* ---------- マンスリー ---------- */
export function monthCells(y, m) {
  var first = new Date(y, m, 1), start = new Date(y, m, 1 - first.getDay());
  var cells = [];
  for (var i = 0; i < 42; i++) { var d = new Date(start); d.setDate(start.getDate() + i); cells.push({ date: ymd(d), out: d.getMonth() !== m, dow: d.getDay(), n: d.getDate() }); }
  if (cells.slice(35).every(function (c) { return c.out; })) cells = cells.slice(0, 35);
  return cells;
}
export function Monthly(props) {
  var s = props.store.state, settings = s.settings, cm = catMap(settings);
  var sel = props.selDate, setSel = props.setSelDate;
  var ym = useState(function () { var d = parse(sel); return [d.getFullYear(), d.getMonth()]; });
  var y = ym[0][0], m = ym[0][1];
  function move(n) { var d = new Date(y, m + n, 1); ym[1]([d.getFullYear(), d.getMonth()]); }
  var cells = monthCells(y, m);
  var t = todayStr();
  var kyItems = s.koyanagi || [];
  /* 「時間割だけに出す」予定(移動・食事など)はマンスリーに出さない */
  function evsOf(date) { var d = s.days[date]; return (d ? d.events : []).filter(function (e) { return !e.hideInMonth; }).concat(koyanagiEventsFor(date, kyItems).filter(function (e) { return !e.kyServer; })); } /* 大型鯖はイベント一覧にまとめ、マンスリーには出さない */
  var day = getDay(s.days, sel);
  var dayEvs = evsOf(sel);
  var dayTasks = todayTaskList(day.tasks);
  var dayDue = (s.inbox || []).filter(function (x) { return x && x.due === sel; }); /* 期限がこの日の「いつかやる」 */
  var sub = props.sub === 'actual' ? 'diary' : props.sub;
  var ymKey = y + '-' + String(m + 1).padStart(2, '0');
  var monthNote = (settings.monthNotes || {})[ymKey] || '';
  var sumState = useState(null); var editingSum = sumState[0], setEditingSum = sumState[1];
  useEffect(function () { setEditingSum(null); }, [ymKey]);
  var diaryDays = Object.keys(s.days).filter(function (k) { return k.slice(0, 7) === ymKey && s.days[k].note && s.days[k].note.trim(); }).sort();
  var noteState = useState(null); var editingNote = noteState[0], setEditingNote = noteState[1];
  var tagFilter = useState(null);
  function passTag(e) { return !tagFilter[0] || ((e.tags || []).indexOf(tagFilter[0]) !== -1); }
  var allTags = settings.tags || [];
  var tagSheet = useState(false);
  useEffect(function () { if (tagFilter[0] && !allTags.some(function (t) { return t.id === tagFilter[0]; })) tagFilter[1](null); }, [allTags]);

  return html`<div class="app">
    <div class="top">
      <div class="datenav">
        <button class="iconbtn plain" aria-label="前の月" onClick=${function () { move(-1); }}>‹</button>
        <span class="title" style="font-size:22px">${y}年 ${m + 1}月</span>
        <button class="iconbtn plain" aria-label="次の月" onClick=${function () { move(1); }}>›</button>
      </div>
      <${Gear} onClick=${props.onGear} />
    </div>
    <${Seg} label="表示" value=${sub} onChange=${props.setSub} options=${[['plan', '予定'], ['diary', '日記'], ['summary', 'まとめ'], ['events', 'イベント']]} />
    ${sub === 'plan' && html`<div class="chips" role="group" aria-label="タグで絞り込む">
      ${allTags.length > 0 && html`<button class="chip" aria-pressed=${String(!tagFilter[0])} onClick=${function () { tagFilter[1](null); }}>すべて</button>`}
      ${allTags.map(function (t) { return html`<button class="chip" style=${'--c:' + t.color} aria-pressed=${String(tagFilter[0] === t.id)} onClick=${function () { tagFilter[1](tagFilter[0] === t.id ? null : t.id); }}><span class="dot"></span>${t.name}</button>`; })}
      <button class="chip" style="border-style:dashed;color:var(--accent);font-weight:700" onClick=${function () { tagSheet[1](true); }}>${allTags.length ? '✎ タグを編集' : '＋ タグを作る'}</button>
    </div>`}
    ${sub === 'events' ? html`<div class="card">
      <div class="between"><span class="h2" style="font-size:14px">小柳イベント帳</span><span class="muted" style="font-size:12px">${kyItems.length}件</span></div>
      ${sortKoyanagi(kyItems).map(function (ev) {
        return html`<div><button class="evrow" style=${'--c:#ACAFD4' + (ev.status === 'maybe' ? ';opacity:.7' : '')} onClick=${function () { props.openKoyanagi(ev.id); }}>
          <span class="body" style="gap:2px"><span class="between" style="gap:8px"><b>${ev.name}</b><span class="chip" aria-pressed=${String(ev.status !== 'maybe')} style="pointer-events:none;font-size:11px;padding:2px 8px">${ev.status === 'maybe' ? '出場しそう' : '出場決定'}</span></span>
            ${(ev.slots || []).slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }).map(function (sl, i) { return html`<span class="kyslot" style=${'display:grid;grid-template-columns:5.4em minmax(0,1fr);gap:6px;padding:6px 0;' + (i === 0 ? 'margin-top:4px;' : '') + 'border-top:1px solid var(--line)'}><span style="font-weight:700;white-space:nowrap">${slotTypeName(sl.type)}</span><span style="overflow-wrap:anywhere">${slotText(sl)}</span></span>`; })}</span>
        </button>${safeUrl(ev.link) && html`<a class="btn small sub" style="text-decoration:none;margin:2px 0 6px 12px;display:inline-block" href=${ev.link} target="_blank" rel="noopener">開く</a>`}</div>`;
      })}
      ${!kyItems.length && html`<div class="empty">${ART.calendar}<span>イベントはまだありません。</span></div>`}
      <button class="btn" onClick=${function () { props.openKoyanagi(null, sel); }}>＋ イベントを追加</button>
    </div>` : null}
    ${sub === 'events' ? null : sub === 'summary' ? html`
    <div class="card" style="flex-direction:row;align-items:flex-start;gap:12px">
      ${ART.notebook}
      <div class="stack" style="flex-grow:1;min-width:0;gap:6px">
        <span class="h2" style="font-size:14px">${m + 1}月の出来事まとめ</span>
        ${editingSum != null ? html`<label class="sr" for="sum-input">今月の出来事まとめ</label>
          <textarea id="sum-input" class="input" style="min-height:160px" value=${editingSum} onInput=${function (e) { setEditingSum(e.target.value); }} placeholder=${'例：\n・推しのライブに行った\n・新しいカフェを見つけた'}></textarea>
          <div class="btns"><button class="btn sub" onClick=${function () { setEditingSum(null); }}>キャンセル</button>
          <button class="btn" onClick=${function () { var v = editingSum; props.store.setSettings(function (st) { st.monthNotes = st.monthNotes || {}; if (v.trim()) st.monthNotes[ymKey] = v; else delete st.monthNotes[ymKey]; return st; }); setEditingSum(null); props.toast('まとめを保存しました'); }}>保存</button></div>`
        : html`<span style="font-size:13px;line-height:1.7;color:var(--fg-2);white-space:pre-wrap;overflow-wrap:anywhere">${monthNote || 'まだ書いていません。下の日記を見ながら、今月あったことをまとめられます。'}</span>
          <button class="btn small ghost" style="align-self:flex-start" onClick=${function () { setEditingSum(monthNote); }}>${monthNote ? 'まとめを編集' : 'まとめを書く'}</button>`}
      </div>
    </div>
    <div class="card">
      <div class="between"><span class="h2" style="font-size:14px">今月の日記</span><span class="muted" style="font-size:12px">${diaryDays.length}日分</span></div>
      ${diaryDays.length ? diaryDays.map(function (k) {
        return html`<button class="evrow" style="--c:#E8C55A" onClick=${function () { setSel(k); props.setSub('diary'); }}>
          <span class="time">${parse(k).getDate()}日（${DOW[parse(k).getDay()]}）</span>
          <span class="body"><span style="white-space:pre-wrap;overflow-wrap:anywhere;color:var(--fg)">${s.days[k].note.trim()}</span></span>
        </button>`;
      }) : html`<div class="empty">${ART.notebook}<span>この月の日記はまだありません。「日記」から書けます。</span></div>`}
    </div>` : html`
    <div class="cal">
      <div class="cal-head">${DOW.map(function (d) { return html`<span>${d}</span>`; })}</div>
      <div class="cal-grid">${cells.map(function (c) {
        var d = s.days[c.date];
        var cls = 'cell' + (c.date === sel ? ' sel' : '') + (c.date === t ? ' today' : '') + (c.out ? ' out' : '');
        var dcls = 'd' + (c.dow === 0 || isNatHoliday(c.date) ? ' sun' : c.dow === 6 ? ' sat' : '');
        var body;
        if (sub === 'plan') {
          /* 出場決定の小柳の本番(大会・ライブなど)を先頭に★つきで。小柳のスクリム・告知・出場しそうはマスには出さない(下の一覧には出る) */
          var evs = calendarEvents(evsOf(c.date).filter(passTag));
          body = html`${evs.slice(0, 2).map(function (e) { var tg = tagsOf(settings, e); return html`<span class="ev" style=${'--c:' + colorOf(cm, e.cat) + (e.kyMain ? ';font-weight:700' : '')}>${e.kyMain ? html`<span style="margin-right:1px">★</span>` : tg.length > 0 && html`<span style=${'color:' + tg[0].color + ';margin-right:1px'}>●</span>`}${e.title}</span>`; })}${evs.length > 2 && html`<span class="more">ほか${evs.length - 2}件</span>`}`;
        } else {
          body = html`${d && d.note && html`<span class="note">${d.note.split('\n')[0]}</span>`}`;
        }
        var left = sub === 'plan' && d ? (d.tasks || []).filter(function (x) { return !x.done; }).length : 0; /* まだのToDo・家事の数 */
        return html`<button class=${cls} aria-label=${jpDate(c.date) + (left ? '・まだのToDo ' + left + '件' : '')} onClick=${function () { setSel(c.date); if (c.out) { var dd = parse(c.date); ym[1]([dd.getFullYear(), dd.getMonth()]); } }}><span class="row" style="gap:2px;justify-content:space-between"><span class=${dcls}>${c.n}</span>${left > 0 && html`<span class="tcount" aria-hidden="true">${left}</span>`}</span>${body}</button>`;
      })}</div>
    </div>`}

    ${sub === 'summary' || sub === 'events' ? null : sub === 'plan' ? html`<div class="card">
      <div class="between"><span class="h2">${jpDate(sel)}${isNatHoliday(sel) ? '・祝日' : ''}</span>
        <button class="btn small ghost" onClick=${function () { props.onTimetable(sel); }}>時間割を見る</button></div>
      ${dayEvs.filter(passTag).length ? dayEvs.filter(passTag).sort(function (a, b) { return (a.allDay ? -1 : toMin(a.start)) - (b.allDay ? -1 : toMin(b.start)); }).map(function (e) {
        return html`<button class="evrow" style=${'--c:' + colorOf(cm, e.cat) + (e.maybe ? ';opacity:.5' : '')} onClick=${function () { props.onEditEvent(sel, e); }}>
          <span class="time">${e.allDay ? '終日' : e.start + '–' + (e.end || '')}</span>
          <span class="body"><b>${e.title}</b><span>${catName(cm, e.cat)}${e.memo ? '／' + e.memo : ''}</span><${TagPills} settings=${settings} ev=${e} /></span>
        </button>`;
      }) : html`<span class="muted" style="font-size:12px">予定はありません。</span>`}
      <button class="linkbtn" style="align-self:flex-start" onClick=${function () { props.onNewEvent(sel); }}>＋ この日に予定を追加</button>
      <div class="stack" style="gap:0;border-top:1px solid var(--line);padding-top:8px">
        <span class="h2" style="font-size:14px">ToDo・家事${dayTasks.length ? html`<span class="muted" style="font-size:12px;font-weight:500;margin-left:6px">${dayTasks.filter(function (x) { return x.done; }).length}/${dayTasks.length} 完了</span>` : ''}</span>
        ${dayTasks.map(function (x) { return html`<${TaskRow} x=${x} date=${sel} cm=${cm} p=${props} actual=${linkedActual(day, x)} />`; })}
        ${dayDue.map(function (x) { return html`<${TaskRow} x=${x} date=${sel} cm=${cm} p=${props} due=${true} />`; })}
        ${!dayTasks.length && !dayDue.length && html`<span class="muted" style="font-size:12px;padding:4px 0">この日のToDoはありません。</span>`}
      </div>
      <${QuickAdd} id="month-todo" label="この日のToDo" placeholder=${(parse(sel).getMonth() + 1) + '/' + parse(sel).getDate() + 'のToDoを書く'} onAdd=${function (title) { addQuickTodo(props, sel, title, null); }} />
      <button class="linkbtn" style="align-self:flex-start" onClick=${function () { props.openTask(sel, null); }}>＋ 家事リストから選ぶ・時間を決めて追加</button>
    </div>` : html`<div class="card" style="flex-direction:row;align-items:flex-start;gap:12px">
      ${ART.notebook}
      <div class="stack" style="flex-grow:1;min-width:0;gap:6px">
        <span class="h2" style="font-size:14px">${jpDate(sel)}の日記</span>
        ${editingNote != null ? html`<label class="sr" for="note-input">日記</label>
          <textarea id="note-input" class="input" style="min-height:140px" value=${editingNote} onInput=${function (e) { setEditingNote(e.target.value); }} placeholder="例：駅前の新しいカフェに行った。ケーキがおいしかった"></textarea>
          <div class="btns"><button class="btn sub" onClick=${function () { setEditingNote(null); }}>キャンセル</button>
          <button class="btn" onClick=${function () { var v = editingNote; props.store.setDay(sel, function (d) { d.note = v; return d; }); setEditingNote(null); props.toast('日記を保存しました'); }}>保存</button></div>`
        : html`<span style="font-size:13px;line-height:1.7;color:var(--fg-2);white-space:pre-wrap;overflow-wrap:anywhere">${day.note || 'まだ書いていません。'}</span>
          <button class="btn small ghost" style="align-self:flex-start" onClick=${function () { setEditingNote(day.note || ''); }}>${day.note ? '日記を編集' : '日記を書く'}</button>`}
      </div>
    </div>`}
    ${tagSheet[0] && html`<${TagSheet} settings=${settings} store=${props.store} toast=${props.toast} onClose=${function () { tagSheet[1](false); }} />`}
    ${sub === 'plan' && html`<button class="fab" aria-label="予定を追加" onClick=${function () { props.onNewEvent(sel); }}>${I.plus}</button>`}
  </div>`;
}
