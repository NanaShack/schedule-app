import { todayStr, nowMin, addDays } from './lib/date.js';
import { getDay } from './lib/plan.js';
import { lateReminder } from './lib/records.js';
import { applyAutoActuals } from './lib/autoactuals.js';
import { applyDailyTasks } from './lib/tasks.js';
import { useStore } from './store.js';
import { I, ART } from './ui/common.js';
import { Home } from './views/home.js';
import { Monthly } from './views/monthly.js';
import { EventSheet } from './sheets/EventSheet.js';
import { Timetable } from './views/timetable.js';
import { ActualSheet } from './sheets/ActualSheet.js';
import { SleepSheet } from './sheets/SleepSheet.js';
import { WorkSheet } from './sheets/WorkSheet.js';
import { RoutineDaySheet } from './sheets/RoutineDaySheet.js';
import { CommuteSheet } from './sheets/CommuteSheet.js';
import { Todo } from './views/todo.js';
import { TaskSheet } from './sheets/TaskSheet.js';
import { InboxSheet } from './sheets/InboxSheet.js';
import { KoyanagiSheet } from './sheets/KoyanagiSheet.js';
import { WishSheet } from './sheets/WishSheet.js';
import { RecordSheet } from './sheets/RecordSheet.js';
import { SleepPlanSheet } from './sheets/SleepPlanSheet.js';
import { SleepLog } from './views/sleeplog.js';
import { Health } from './views/health.js';
import { Thinking } from './views/thinking.js';
import { Settings } from './views/settings.js';
import { Login } from './views/login.js';
const { html, render, useState, useEffect, useRef } = window.htmPreact;

/* ---------- アプリ全体 ---------- */
function readPref() { try { return JSON.parse(localStorage.getItem('schedule-book-ui') || '{}'); } catch (e) { return {}; } }
function writePref(v) { try { localStorage.setItem('schedule-book-ui', JSON.stringify(v)); } catch (e) { /* なし */ } }

function App() {
  var store = useStore();
  var pref = readPref();
  var tabS = useState(pref.tab || 'home'), tab = tabS[0];
  var viewS = useState(null), view = viewS[0]; // 'settings' | 'sleep'
  var dateS = useState(todayStr());
  var monthSel = useState(todayStr());
  var subs = useState({ monthly: pref.monthly || 'plan', time: pref.time || 'plan', todo: pref.todo || 'plan', health: pref.health && pref.health !== 'diet' ? pref.health : 'summary' });
  var sheet = useState(null);
  var noteS = useState(null); // 考えごとタブで開くノートのパス
  var toastS = useState(null);
  var toastTimer = useRef(null);
  var tickS = useState(0); // 日付またぎ用の再描画
  useEffect(function () {
    function bump() { tickS[1](function (n) { return n + 1; }); }
    function onVis() { if (document.visibilityState === 'visible') bump(); }
    document.addEventListener('visibilitychange', onVis);
    var iv = setInterval(bump, 60000);
    return function () { document.removeEventListener('visibilitychange', onVis); clearInterval(iv); };
  }, []);
  /* 仕事・通勤は終わったら予定どおりの時間で実績に入れる(今日と昨日の分だけ。足りないときだけ書く) */
  useEffect(function () {
    var st = store.state;
    if (st.mode !== 'db' && st.mode !== 'local') return;
    if (st.mode === 'db' && !st.fresh) return; /* 古い控えをもとに書くと、ほかの端末の変更を消してしまう */
    var t = todayStr();
    /* 毎日のやること(夕飯など)を今日のやることに入れる */
    var today = getDay(st.days, t);
    if (applyDailyTasks(st.settings, today).tasks.length !== (today.tasks || []).length) store.setDay(t, function (d) { return applyDailyTasks(st.settings, d); });
    [[t, nowMin()], [addDays(t, -1), null]].forEach(function (p) {
      var cur = getDay(st.days, p[0]);
      if (applyAutoActuals(st.settings, cur, p[1]).actuals.length === (cur.actuals || []).length) return;
      store.setDay(p[0], function (d) { return applyAutoActuals(st.settings, d, p[1]); });
    });
  }, [tickS[0], store.state.mode, store.state.days, store.state.settings, store.state.fresh]);
  /* 送れていない・最新を確認できていない状態が5秒続いたら知らせる */
  var lag = store.state.mode !== 'db' ? '' : store.state.pending ? 'send' : !store.state.fresh ? 'recv' : '';
  var lagS = useState('');
  useEffect(function () {
    if (!lag) { lagS[1](''); return; }
    var tm = setTimeout(function () { lagS[1](lag); }, 5000);
    return function () { clearTimeout(tm); };
  }, [lag]);
  /* action: { label, run } を渡すと、ボタンつきで少し長く出す(例:チェックした直後に「時刻を直す」) */
  function toast(msg, action) { toastS[1]({ msg: msg, action: action || null }); clearTimeout(toastTimer.current); toastTimer.current = setTimeout(function () { toastS[1](null); }, action ? 5000 : 2400); }
  useEffect(function () { writePref({ tab: tab, monthly: subs[0].monthly, time: subs[0].time, todo: subs[0].todo, health: subs[0].health }); }, [tab, subs[0]]);
  useEffect(function () { window.scrollTo(0, 0); }, [tab, view]);
  function setSub(k, v) { var n = Object.assign({}, subs[0]); n[k] = v; subs[1](n); }
  function go(t) { viewS[1](null); tabS[1](t); }

  var s = store.state;
  var banner = s.mode === 'local' && html`<div class="banner">この端末だけに保存しています。PCとスマホで共有するには、設定から「Googleアカウントに保存する」を選んでください。</div>`;
  var errBanner = s.error && s.mode === 'db' && html`<div class="banner" role="alert">${s.error} <button class="btn small sub" onClick=${store.clearError}>閉じる</button></div>`;

  var lagBanner = lag && lagS[0] && html`<div class="banner" role="status">${lag === 'send' ? 'まだ送れていない変更があります。このまま開いて、通信がつながるのを待ってください。' : 'ほかの端末の最新の変更をまだ確認できていません。通信を確認してください。'}</div>`;
  var topBanner = banner || errBanner || lagBanner;

  var common = {
    store: store, toast: toast,
    onGear: function () { viewS[1]('settings'); },
    onSleep: function () { setSub('health', 'sleep'); go('health'); },
    onDiet: function () { setSub('health', 'record'); go('health'); },
    onHealth: function () { setSub('health', 'summary'); go('health'); },
    onShopping: function () { setSub('todo', 'shop'); go('todo'); },
    onEditEvent: function (date, ev) { if (ev && ev.ky) sheet[1]({ type: 'koyanagi', id: ev.ky.eventId }); else sheet[1]({ type: 'event', date: date, event: ev }); },
    openKoyanagi: function (id, date) { sheet[1]({ type: 'koyanagi', id: id || null, date: date || null }); },
    onNewEvent: function (date) { sheet[1]({ type: 'event', date: date, event: null }); },
    openTask: function (date, t) { sheet[1]({ type: 'task', date: date, task: t }); },
    openInbox: function (date, item) { sheet[1]({ type: 'inbox', date: date, item: item }); },
    openWish: function (item) { sheet[1]({ type: 'wish', item: item }); },
    openActual: function (date, a, p) { sheet[1]({ type: 'actual', date: date, actual: a && a.src === 'actual' ? a : null, fromPlan: p || null }); },
    openSleep: function (date, opts) { sheet[1]({ type: 'sleep', date: date, opts: opts || {} }); },
    openWork: function (date) { sheet[1]({ type: 'work', date: date }); },
    openSleepPlan: function (date) { sheet[1]({ type: 'sleepplan', date: date }); },
    openRecord: function (kind, date) { sheet[1]({ type: 'record', kind: kind, date: date || todayStr() }); },
    openRoutine: function (date, item) { sheet[1]({ type: 'routine', date: date, item: item }); },
    openNote: function (path) { noteS[1](path); viewS[1](null); tabS[1]('thinking'); },
    openCommute: function (date) { sheet[1]({ type: 'commute', date: date }); }
  };

  var page;
  if (s.mode === 'loading') page = html`<div class="app"><div class="card"><div class="empty">${ART.calendar}<span>データを読み込んでいます…</span></div></div></div>`;
  else if (s.mode === 'signin' || s.mode === 'unconfigured') page = html`<${Login} store=${store} />`;
  else if (view === 'settings') page = html`<${Settings} ...${common} onBack=${function () { viewS[1](null); }} />`;
  else if (view === 'sleep') page = html`<${SleepLog} ...${common} onBack=${function () { viewS[1](null); }} />`;
  else if (tab === 'home') page = html`<${Home} ...${common} banner=${topBanner} onTodo=${function () { dateS[1](todayStr()); go('todo'); }} />`;
  else if (tab === 'monthly') page = html`<${Monthly} ...${common} sub=${subs[0].monthly} setSub=${function (v) { setSub('monthly', v); }} selDate=${monthSel[0]} setSelDate=${monthSel[1]} onTimetable=${function (d) { dateS[1](d); setSub('time', 'plan'); go('time'); }} />`;
  else if (tab === 'time') page = html`<${Timetable} ...${common} sub=${subs[0].time} setSub=${function (v) { setSub('time', v); }} date=${dateS[0]} setDate=${dateS[1]} />`;
  else if (tab === 'health') page = html`<${Health} ...${common} sub=${subs[0].health} setSub=${function (v) { setSub('health', v); }} />`;
  else if (tab === 'thinking') page = html`<${Thinking} ...${common} openPath=${noteS[0]} clearOpenPath=${function () { noteS[1](null); }} />`;
  else page = html`<${Todo} ...${common} sub=${subs[0].todo} setSub=${function (v) { setSub('todo', v); }} date=${dateS[0]} setDate=${dateS[1]} />`;

  var sh = sheet[0], close = function () { sheet[1](null); };
  var sheetEl = null;
  if (sh && s.mode !== 'loading') {
    if (sh.type === 'event') sheetEl = html`<${EventSheet} key=${'ev' + (sh.event ? sh.event.id : 'new') + sh.date} settings=${s.settings} days=${s.days} date=${sh.date} event=${sh.event} store=${store} toast=${toast} onClose=${close} />`;
    else if (sh.type === 'inbox') sheetEl = html`<${InboxSheet} key=${'ib' + (sh.item ? sh.item.id : 'new')} settings=${s.settings} date=${sh.date} item=${sh.item} store=${store} toast=${toast} onClose=${close} />`;
    else if (sh.type === 'koyanagi') sheetEl = html`<${KoyanagiSheet} key=${'ky' + (sh.id || 'new')} item=${(s.koyanagi || []).filter(function (x) { return x.id === sh.id; })[0]} date=${sh.date} store=${store} toast=${toast} onClose=${close} />`;
    else if (sh.type === 'sleepplan') sheetEl = html`<${SleepPlanSheet} key=${'sp' + sh.date} settings=${s.settings} days=${s.days} date=${sh.date} store=${store} toast=${toast} onClose=${close} />`;
    else if (sh.type === 'record') sheetEl = html`<${RecordSheet} key=${'rc' + sh.kind + sh.date} kind=${sh.kind} days=${s.days} date=${sh.date} store=${store} toast=${toast} onClose=${close} />`;
    else if (sh.type === 'wish') sheetEl = html`<${WishSheet} key=${'ws' + (sh.item ? sh.item.id : 'new')} item=${sh.item} store=${store} toast=${toast} onClose=${close} />`;
    else if (sh.type === 'task') sheetEl = html`<${TaskSheet} key=${'tk' + (sh.task ? sh.task.id : 'new')} settings=${s.settings} days=${s.days} date=${sh.date} task=${sh.task} store=${store} toast=${toast} onClose=${close} />`;
    else if (sh.type === 'actual') sheetEl = html`<${ActualSheet} settings=${s.settings} date=${sh.date} actual=${sh.actual} raw=${sh.actual ? ((s.days[sh.date] || {}).actuals || []).filter(function (x) { return x.id === sh.actual.id; })[0] : null} fromPlan=${sh.fromPlan} store=${store} toast=${toast} onClose=${close} />`;
    else if (sh.type === 'sleep') sheetEl = html`<${SleepSheet} key=${'sl' + sh.date} days=${s.days} date=${sh.date} opts=${sh.opts} store=${store} toast=${toast} onClose=${close} />`;
    else if (sh.type === 'work') sheetEl = html`<${WorkSheet} settings=${s.settings} date=${sh.date} store=${store} toast=${toast} onClose=${close} />`;
    else if (sh.type === 'routine') sheetEl = html`<${RoutineDaySheet} key=${'rd' + sh.item.key + sh.date} date=${sh.date} item=${sh.item} store=${store} toast=${toast} onClose=${close} />`;
    else if (sh.type === 'commute') sheetEl = html`<${CommuteSheet} settings=${s.settings} days=${s.days} date=${sh.date} store=${store} toast=${toast} onClose=${close} />`;
  }

  /* 22時を過ぎても記録が残っているとき、どの画面でも上に細長く出す(アプリを開いているあいだだけ) */
  var ready = s.mode === 'db' || s.mode === 'local';
  var late = ready ? lateReminder(s.settings, { day: getDay(s.days, todayStr()), now: nowMin() }) : [];
  function openLate(m) { if (m === '体重') common.openRecord('weight'); else if (m === '歩数') common.openRecord('steps'); else common.openSleep(todayStr()); }
  var lateBar = late.length > 0 && html`<div class="latebar" role="alert">
    <span>まだ記録していません:</span>
    ${late.map(function (m, i) { return html`${i > 0 && html`<span aria-hidden="true">・</span>`}<button onClick=${function () { openLate(m); }}>${m}</button>`; })}
  </div>`;

  var tabs = [['home', 'ホーム', I.home], ['monthly', 'マンスリー', I.cal], ['time', '時間割', I.clock], ['todo', 'ToDo', I.list], ['thinking', '考えごと', I.chat], ['health', 'ヘルス', I.heart]];
  return html`<div>
    ${lateBar}
    ${tab !== 'home' && !view && topBanner && html`<div style="max-width:520px;margin:0 auto;padding:12px max(16px,env(safe-area-inset-right,0px)) 0 max(16px,env(safe-area-inset-left,0px))">${topBanner}</div>`}
    ${page}
    ${s.mode !== 'signin' && s.mode !== 'unconfigured' && html`<nav class="nav" aria-label="メイン"><div class="nav-inner">${tabs.map(function (t) {
      return html`<button aria-current=${!view && tab === t[0] ? 'page' : null} onClick=${function () { if (t[0] === 'time' || t[0] === 'todo') { if (tab !== t[0]) dateS[1](todayStr()); } go(t[0]); }}>${t[2]}${t[1]}</button>`;
    })}</div></nav>`}
    ${sheetEl}
    ${toastS[0] && html`<div class=${'toast' + (toastS[0].action ? ' act' : '')} role="status"><span>${toastS[0].msg}</span>${toastS[0].action && html`<button onClick=${function () { var a = toastS[0].action; toastS[1](null); a.run(); }}>${toastS[0].action.label}</button>`}</div>`}
  </div>`;
}

render(html`<${App} />`, document.getElementById('app'));
