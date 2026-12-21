import { DOW, todayStr, toMin, hm, dur, uid, jpDate } from '../lib/date.js';
import { PALETTE, fillShopping } from '../lib/settings.js';
import { FB_READY } from '../store.js';
import { I, TagEditor, Sheet, Switch, Seg, CatChips } from '../ui/common.js';
import * as NG from '../notes-github.js';
import { parseBulk, applyBulk } from '../lib/bulk.js';
import { APP_VERSION } from '../version.js';
import { GoalSheet } from './sleeplog.js';
const { html, useState, useRef, useEffect } = window.htmPreact;

/* ---------- 設定 ---------- */
export function Settings(props) {
  var store = props.store, s = store.state, settings = s.settings;
  var editCat = useState(null);
  var goalS = useState(false);
  var newChore = useState(''), newChoreMin = useState(30);
  var importS = useState(null);
  var bulkS = useState(null); // 予定をまとめて追加 { text, parsed }
  /* 今動いているアプリの版(sw.js のキャッシュ名)。古いままかどうか見分けるため */
  var appVer = useState('');
  useEffect(function () {
    try { if (window.caches) caches.keys().then(function (ks) { var v = ks.filter(function (k) { return k.indexOf('schedule-book-') === 0; }).sort(function (x, y) { return (parseInt(x.replace(/\D/g, ''), 10) || 0) - (parseInt(y.replace(/\D/g, ''), 10) || 0); }).pop(); if (v) appVer[1](v.replace('schedule-book-', '')); }); } catch (e) { /* なし */ }
  }, []);
  var rtKind = useState('weekday'), editRt = useState(null);
  var newLink = useState({ name: '', url: '' });
  var fileRef = useRef(null);
  var ntCfg = useState(NG.loadCfg());
  function ntSet(k, v) { var n = Object.assign({}, ntCfg[0]); n[k] = v; ntCfg[1](n); }
  function ntSave() {
    var c = ntCfg[0];
    if (!c.owner.trim() || !c.repo.trim() || !c.branch.trim() || !c.token.trim()) { props.toast('ユーザー名・リポジトリ名・ブランチ・トークンを入れてください'); return; }
    NG.saveCfg({ owner: c.owner.trim(), repo: c.repo.trim(), branch: c.branch.trim(), token: c.token.trim() });
    props.toast('同期しています…');
    NG.sync().then(function (r) { props.toast(r.ok ? '同期しました' : (r.error || '同期できませんでした')); });
  }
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
    var data = JSON.stringify({ app: 'schedule-book', version: 1, exportedAt: new Date().toISOString(), settings: settings, days: s.days, inbox: s.inbox || [], koyanagi: s.koyanagi || [], shopping: fillShopping(s.shopping), staples: s.staples || null, memos: s.memos || null }, null, 2);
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

    <span class="section-title">本の提案</span>
    <div class="card">
      <div class="between"><span style="font-size:13px">本の提案に読了した本も含める</span><${Switch} label="本の提案に読了した本も含める" on=${settings.bookIncludeDone} onChange=${function (x) { upd(function (st) { st.bookIncludeDone = x; return st; }); }} /></div>
    </div>

    <span class="section-title">記録のToDo</span>
    <div class="card">
      <div class="between"><span style="font-size:13px">体重をはかる を毎日のToDoに出す</span><${Switch} label="体重をはかる を毎日のToDoに出す" on=${settings.autoTodos.weight} onChange=${function (x) { upd(function (st) { st.autoTodos.weight = x; return st; }); }} /></div>
      <div class="between"><span style="font-size:13px">歩数を入れる を毎日のToDoに出す</span><${Switch} label="歩数を入れる を毎日のToDoに出す" on=${settings.autoTodos.steps} onChange=${function (x) { upd(function (st) { st.autoTodos.steps = x; return st; }); }} /></div>
      <div class="between"><span style="font-size:13px">起床を記録する を毎日のToDoに出す</span><${Switch} label="起床を記録する を毎日のToDoに出す" on=${settings.autoTodos.wake} onChange=${function (x) { upd(function (st) { st.autoTodos.wake = x; return st; }); }} /></div>
      <div class="between"><span style="font-size:13px">就寝を記録する を毎日のToDoに出す</span><${Switch} label="就寝を記録する を毎日のToDoに出す" on=${settings.autoTodos.bed} onChange=${function (x) { upd(function (st) { st.autoTodos.bed = x; return st; }); }} /></div>
      <span class="muted" style="font-size:12px;line-height:1.6">記録すると自動でチェックがつきます。体重と歩数は、ホームの「今日まだ」やToDoを押すとその場で入力できます。</span>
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

    <span class="section-title">通勤</span>
    <div class="card">
      ${[['car', '車'], ['train', '電車・徒歩']].map(function (m) {
        return html`<div class="row" style="flex-wrap:wrap;gap:8px">
          <span style="font-size:13px;font-weight:700;width:84px">${m[1]}</span>
          ${(m[0] === 'train' ? [['go', '行き(電車)'], ['back', '帰り(徒歩)']] : [['go', '行き'], ['back', '帰り']]).map(function (w) {
            var id = 'cm-' + m[0] + '-' + w[0];
            return html`<label for=${id} style="font-size:13px;color:var(--fg-2)">${w[1]}</label>
              <input id=${id} type="number" min="0" step="5" class="input" style="width:76px" value=${String(settings.commute[m[0]][w[0]])} onChange=${function (e) { var n = Math.max(0, Math.round(+e.target.value) || 0); upd(function (st) { st.commute[m[0]][w[0]] = n; return st; }); }} /><span class="muted" style="font-size:12px">分</span>`;
          })}
        </div>`;
      })}
      <${Seg} label="ふだんの通勤" value=${settings.commute.default} onChange=${function (v) { upd(function (st) { st.commute.default = v; return st; }); }} options=${[['car', 'ふだんは車'], ['train', 'ふだんは電車・徒歩']]} />
      <span class="muted" style="font-size:12px;line-height:1.6">仕事がある日の時間割に、仕事の前後の通勤が入ります。「電車・徒歩」は行きが電車、帰りが徒歩です。日ごとの通勤は、ホームか時間割の通勤をタップすると変えられます。</span>
      <div class="stack" style="gap:6px;border-top:1px solid var(--line-2);padding-top:10px">
        <span style="font-size:13px;font-weight:700">通勤の分析</span>
        <div class="between"><label for="ca-arrive" style="font-size:13px">目標の到着時刻</label><input id="ca-arrive" type="time" class="timein" value=${settings.commuteAnalysis.arriveBy} onChange=${function (e) { var v = e.target.value; if (v) upd(function (st) { st.commuteAnalysis.arriveBy = v; return st; }); }} /></div>
        <div class="between"><label for="ca-ratio" style="font-size:13px">間に合わせたい日の割合</label><select id="ca-ratio" class="input" style="width:auto" value=${String(settings.commuteAnalysis.ratio)} onChange=${function (e) { var v = +e.target.value; upd(function (st) { st.commuteAnalysis.ratio = v; return st; }); }}>${[0.8, 0.9, 0.95].map(function (r) { return html`<option value=${String(r)} selected=${settings.commuteAnalysis.ratio === r}>${Math.round(r * 100)}%</option>`; })}</select></div>
        <span class="muted" style="font-size:11px;line-height:1.6">時間割の「通勤」で、「この時刻までに出れば○%の日は○時に間に合う」を出すときに使います。</span>
      </div>
    </div>

    <span class="section-title">毎日のやること</span>
    <div class="card" style="gap:8px">
      ${(settings.dailyTasks || []).map(function (x, i) {
        return html`<div class="row" style="gap:6px">
          <label class="sr" for=${'dt-t' + i}>名前</label>
          <input id=${'dt-t' + i} class="input" style="flex:1;min-width:0" value=${x.title} onChange=${function (e) { var v = e.target.value.trim(); if (!v) return; upd(function (st) { st.dailyTasks[i].title = v; return st; }); }} />
          <label class="sr" for=${'dt-m' + i}>かかる時間(分)</label>
          <input id=${'dt-m' + i} type="number" min="5" step="5" class="input" style="width:70px" value=${String(x.min || 30)} onChange=${function (e) { var n = Math.max(5, Math.round(+e.target.value) || 30); upd(function (st) { st.dailyTasks[i].min = n; return st; }); }} /><span class="muted" style="font-size:12px">分</span>
          <button class="stepper" aria-label=${x.title + 'を毎日のやることから外す'} onClick=${function () { upd(function (st) { st.dailyTasks.splice(i, 1); return st; }); }}>×</button>
        </div>`;
      })}
      <button class="btn small ghost" onClick=${function () { upd(function (st) { st.dailyTasks = (st.dailyTasks || []).concat([{ id: uid(), title: '新しいやること', min: 30, cat: 'life' }]); return st; }); }}>＋ 追加</button>
      <span class="muted" style="font-size:12px;line-height:1.6">ここに入れたものは、毎日「やること」に出ます。チェックすると、チェックした時刻からかかる時間ぶんさかのぼって実績に入ります。その日だけいらないときは、やることから開いて削除してください。</span>
    </div>

    <span class="section-title">毎日の型</span>
    <div class="card" style="padding:0;gap:0">
      <div style="padding:10px 12px"><${Seg} label="型の種類" value=${rtKind[0]} onChange=${rtKind[1]} options=${[['weekday', '平日（仕事がある日）'], ['holiday', '休日']]} /></div>
      ${settings.routines[rtKind[0]].map(function (r) {
        return html`<button class="row" style="border:none;background:none;padding:10px 14px;border-top:1px solid var(--line-2);text-align:left;gap:10px" onClick=${function () { editRt[1]({ kind: rtKind[0], id: r.id }); }}>
          <span style=${'width:4px;align-self:stretch;border-radius:2px;background:' + ((settings.cats.find(function (c) { return c.id === r.cat; }) || {}).color || '#BDB7B0')}></span>
          <span style="flex-grow:1;font-size:14px;overflow-wrap:anywhere">${r.title}</span>
          <span class="num muted" style="font-size:12px">${r.start} / ${r.min}分</span><span class="muted">›</span></button>`;
      })}
      <button style="border:none;border-top:1px solid var(--line-2);background:none;padding:12px 14px;text-align:left;font-weight:700;color:var(--accent);font-size:14px" onClick=${function () { var id = 'r' + uid(); editRt[1]({ kind: rtKind[0], id: id, draft: { id: id, title: '', start: '07:00', min: 30, cat: 'life' } }); }}>＋ 項目を追加</button>
    </div>
    <p class="muted" style="font-size:11px;margin:0">時間割に毎日自動で入ります。その日だけ変えたいときは、時間割で項目をタップしてください。</p>

    <span class="section-title">アプリへのリンク</span>
    <div class="card" style="padding:0;gap:0">
      ${settings.links.map(function (l, i) {
        return html`<div class="row" style="gap:6px;padding:8px 12px;border-bottom:1px solid var(--line-2)">
          <label class="sr" for=${'ln-n' + i}>名前</label><input id=${'ln-n' + i} class="input" style="width:35%;flex:none" value=${l.name} onChange=${function (e) { var v = e.target.value; upd(function (st) { st.links[i].name = v; return st; }); }} />
          <label class="sr" for=${'ln-u' + i}>URL</label><input id=${'ln-u' + i} class="input" style="flex-grow:1;min-width:0" value=${l.url} onChange=${function (e) { var v = e.target.value; upd(function (st) { st.links[i].url = v; return st; }); }} />
          <button class="stepper" aria-label=${l.name + 'を削除'} style="color:var(--bad)" onClick=${function () { upd(function (st) { st.links.splice(i, 1); return st; }); }}>×</button>
        </div>`;
      })}
      <div class="row" style="padding:10px 12px;gap:6px">
        <label class="sr" for="nl-n">リンクの名前</label><input id="nl-n" class="input" style="width:35%;flex:none" placeholder="名前" value=${newLink[0].name} onInput=${function (e) { newLink[1](Object.assign({}, newLink[0], { name: e.target.value })); }} />
        <label class="sr" for="nl-u">リンクのURL</label><input id="nl-u" class="input" style="flex-grow:1;min-width:0" placeholder="https://" value=${newLink[0].url} onInput=${function (e) { newLink[1](Object.assign({}, newLink[0], { url: e.target.value })); }} />
        <button class="btn small" style="padding:10px 14px;border-radius:10px;white-space:nowrap;flex:none" onClick=${function () { var n = newLink[0].name.trim(), u = newLink[0].url.trim(); if (!n || !u) return; upd(function (st) { st.links.push({ name: n, url: u }); return st; }); newLink[1]({ name: '', url: '' }); }}>追加</button>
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

    <span class="section-title">考えごとノートの同期</span>
    <div class="card">
      <label class="field" for="nt-owner">GitHub のユーザー名<input id="nt-owner" class="input" autocapitalize="off" autocomplete="off" value=${ntCfg[0].owner} onInput=${function (e) { ntSet('owner', e.target.value); }} /></label>
      <label class="field" for="nt-repo">リポジトリ名<input id="nt-repo" class="input" autocapitalize="off" autocomplete="off" value=${ntCfg[0].repo} onInput=${function (e) { ntSet('repo', e.target.value); }} /></label>
      <label class="field" for="nt-branch">ブランチ<input id="nt-branch" class="input" autocapitalize="off" autocomplete="off" value=${ntCfg[0].branch} onInput=${function (e) { ntSet('branch', e.target.value); }} /></label>
      <label class="field" for="nt-token">アクセストークン（fine-grained token）<input id="nt-token" class="input" type="password" autocomplete="off" placeholder="github_pat_..." value=${ntCfg[0].token} onInput=${function (e) { ntSet('token', e.target.value); }} /></label>
      <button class="btn" onClick=${ntSave}>保存して同期</button>
      ${NG.isConfigured() && html`<button class="btn sub" onClick=${function () { NG.clearCfg(); ntCfg[1](NG.loadCfg()); props.toast('同期をやめました。ノートはこの端末に残っています'); }}>同期をやめる</button>`}
      <details>
        <summary style="font-weight:700;font-size:13px;cursor:pointer">設定のしかた（はじめての方）</summary>
        <ol style="font-size:12px;line-height:1.7;color:var(--fg-2);padding-left:20px;margin:8px 0 0">
          <li>GitHub で新しいリポジトリ <b>thinking-notes-data</b> を作る（公開範囲は <b>Private</b> がおすすめ）</li>
          <li>GitHub の Settings → Developer settings → Personal access tokens → <b>Fine-grained tokens</b> → Generate new token</li>
          <li>Repository access で「Only select repositories」→ 作ったリポジトリだけを選ぶ</li>
          <li>Permissions → Repository permissions → <b>Contents を「Read and write」</b> にする</li>
          <li>有効期限を決めて生成し、表示されたトークン（github_pat_…）を上の欄に貼って「保存して同期」</li>
          <li>スマホでも同じ設定を入れれば、同じノートが見られます</li>
        </ol>
      </details>
      <span class="muted" style="font-size:11px;line-height:1.6">トークンはこの端末のブラウザ内にだけ保存され、GitHub 以外には送信されません。データの書き出しにも入りません。共用の端末では使わないでください。</span>
    </div>

    <span class="section-title">そのほか</span>
    <div class="card" style="padding:0;gap:0">
      <div class="between" style="padding:12px 14px;border-bottom:1px solid var(--line-2)"><span style="font-size:14px">保存先</span><span class="muted" style="font-size:12px;text-align:right;overflow-wrap:anywhere">${s.mode === 'db' ? 'Googleアカウント' + (s.user && s.user.email ? '（' + s.user.email + '）' : '') : 'この端末だけ'}</span></div>
      ${s.mode === 'db' ? html`<button class="between" style="border:none;background:none;padding:12px 14px;text-align:left;border-bottom:1px solid var(--line-2)" onClick=${store.signOut}><span style="font-size:14px">ログアウト</span><span class="muted" style="font-size:12px">›</span></button>`
        : FB_READY && html`<button class="between" style="border:none;background:none;padding:12px 14px;text-align:left;border-bottom:1px solid var(--line-2)" onClick=${store.useCloud}><span style="font-size:14px">Googleアカウントに保存する</span><span class="muted" style="font-size:12px">PCとスマホで共有 ›</span></button>`}
      <button class="between" style="border:none;background:none;padding:12px 14px;text-align:left;border-bottom:1px solid var(--line-2)" onClick=${function () { bulkS[1]({ text: '', parsed: null }); }}><span style="font-size:14px">予定をまとめて追加</span><span class="muted" style="font-size:12px">文面を貼り付け ›</span></button>
      <button class="between" style="border:none;background:none;padding:12px 14px;text-align:left;border-bottom:1px solid var(--line-2)" onClick=${exportData}><span style="font-size:14px">データを書き出す</span><span class="muted" style="font-size:12px">JSONファイル ›</span></button>
      <button class="between" style="border:none;background:none;padding:12px 14px;text-align:left" onClick=${function () { fileRef.current && fileRef.current.click(); }}><span style="font-size:14px">データを読み込む</span><span class="muted" style="font-size:12px">書き出したファイルから ›</span></button>
      <label class="sr" for="imp">バックアップファイル</label><input id="imp" ref=${fileRef} type="file" accept="application/json,.json" class="sr" onChange=${onFile} />
    </div>
    <p class="muted" style="font-size:11px;margin:0">ダークモードは端末の設定に合わせて切り替わります。祝日は2025〜2027年に対応しています。</p>
    <p class="muted" style="font-size:11px;margin:0">アプリの版:${APP_VERSION}${appVer[0] && appVer[0] !== APP_VERSION ? '(保存されている版 ' + appVer[0] + ')' : ''}</p>
    ${appVer[0] && appVer[0] !== APP_VERSION && html`<div class="warnbox" role="alert"><span>古いファイルと新しいファイルが混ざっているかもしれません。アプリを一度閉じて、開き直してください。</span></div>`}

    ${bulkS[0] && (function () {
      var b = bulkS[0], p = b.parsed;
      function close() { bulkS[1](null); }
      function check() { bulkS[1]({ text: b.text, parsed: parseBulk(b.text) }); }
      /* 確認画面で1件ずつ「時間割だけ/マンスリーにも出す」を切り替える */
      function setAllMonth(hide) { bulkS[1]({ text: b.text, parsed: Object.assign({}, p, { events: p.events.map(function (x) { return Object.assign({}, x, { hideInMonth: hide }); }) }) }); }
      function toggleMonth(e) { bulkS[1]({ text: b.text, parsed: Object.assign({}, p, { events: p.events.map(function (x) { return x === e ? Object.assign({}, x, { hideInMonth: !x.hideInMonth }) : x; }) }) }); }
      function addAll() {
        var dates = [];
        p.events.forEach(function (e) { if (dates.indexOf(e.date) === -1) dates.push(e.date); });
        p.workOff.forEach(function (d) { if (dates.indexOf(d) === -1) dates.push(d); });
        dates.sort().forEach(function (d) {
          var evs = p.events.filter(function (e) { return e.date === d; });
          store.setDay(d, function (day) { return applyBulk(day, evs, p.workOff.indexOf(d) !== -1); });
        });
        props.toast(p.events.length + '件の予定を追加しました'); close();
      }
      var byDate = {};
      if (p) p.events.forEach(function (e) { (byDate[e.date] = byDate[e.date] || []).push(e); });
      return html`<${Sheet} title="予定をまとめて追加" onClose=${close}>
        <h2 class="h2" style="font-size:18px">予定をまとめて追加</h2>
        ${!p ? html`
          <label class="field" for="bulk-text">用意された文面を貼り付けてください<textarea id="bulk-text" class="input" rows="8" value=${b.text} onInput=${function (e) { bulkS[1]({ text: e.target.value, parsed: null }); }}></textarea></label>
          <span class="muted" style="font-size:11px;line-height:1.6">次の画面で中身を確かめてから追加します。予定ごとに「時間割だけ」(マンスリーには出さない)か「マンスリーにも出す」かも、次の画面で押して切り替えられます。今ある予定や日記は変わりません。同じ予定がもうあれば足しません。</span>
          <div class="btns"><button class="btn sub" onClick=${close}>やめる</button><button class="btn" style=${b.text.trim() ? '' : 'opacity:.5'} onClick=${function () { if (b.text.trim()) check(); }}>確認する</button></div>`
        : html`
          ${p.errors.length > 0 && html`<div class="warnbox" role="alert"><span>${p.errors.map(function (x) { return html`<span style="display:block">${x}</span>`; })}</span></div>`}
          ${p.events.length > 1 && html`<div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn small sub" onClick=${function () { setAllMonth(true); }}>すべて時間割だけにする</button><button class="btn small sub" onClick=${function () { setAllMonth(false); }}>すべてマンスリーにも出す</button></div>`}
          ${Object.keys(byDate).sort().map(function (d) {
            return html`<div class="stack" style="gap:4px"><span class="h2" style="font-size:14px">${jpDate(d)}${p.workOff.indexOf(d) !== -1 ? '・仕事なしにする' : ''}</span>
              ${byDate[d].map(function (e) { return html`<div style="display:grid;grid-template-columns:7.2em minmax(0,1fr);gap:6px;padding:6px 0;border-top:1px solid var(--line-2);font-size:13px"><span class="num">${e.start}〜${e.end}</span><span><b>${e.title}</b>${e.memo && html`<span class="muted" style="display:block;font-size:12px">${e.memo}</span>`}
                <span style="display:block"><button class="chip" aria-pressed=${String(!e.hideInMonth)} aria-label=${e.title + (e.hideInMonth ? 'をマンスリーにも出す' : 'を時間割だけにする')} style="margin-top:4px;font-size:11px;padding:2px 10px" onClick=${function () { toggleMonth(e); }}>${e.hideInMonth ? '時間割だけ' : 'マンスリーにも出す'}</button></span></span></div>`; })}
            </div>`;
          })}
          <div class="btns"><button class="btn sub" onClick=${function () { bulkS[1]({ text: b.text, parsed: null }); }}>戻る</button><button class="btn" style=${p.events.length ? '' : 'opacity:.5'} onClick=${function () { if (p.events.length) addAll(); }}>${p.events.length}件を追加</button></div>`}
      </${Sheet}>`;
    })()}
    ${editCat[0] && html`<${CatSheet} settings=${settings} id=${editCat[0]} store=${store} toast=${props.toast} onClose=${function () { editCat[1](null); }} />`}
    ${editRt[0] && html`<${RoutineSheet} settings=${settings} kind=${editRt[0].kind} id=${editRt[0].id} draft=${editRt[0].draft} store=${store} toast=${props.toast} onClose=${function () { editRt[1](null); }} />`}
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

export function RoutineSheet(props) {
  var settings = props.settings;
  var r = settings.routines[props.kind].find(function (x) { return x.id === props.id; });
  var isNew = !r && !!props.draft;
  if (isNew) r = props.draft;
  var f = useState(r ? JSON.parse(JSON.stringify(r)) : null);
  if (!r || !f[0]) return null;
  var v = f[0], set = function (k, val) { var n = Object.assign({}, v); n[k] = val; f[1](n); };
  function save() {
    var title = (v.title || '').trim();
    if (!title || !v.start) { props.toast('名前と開始時刻を入れてください'); return; }
    var item = { id: v.id, title: title, start: v.start, min: Math.max(5, +v.min || 30), cat: v.cat || 'life' };
    props.store.setSettings(function (st) { st.routines[props.kind] = isNew ? st.routines[props.kind].concat([item]) : st.routines[props.kind].map(function (x) { return x.id === v.id ? item : x; }); return st; });
    props.toast('保存しました'); props.onClose();
  }
  function remove() {
    props.store.setSettings(function (st) { st.routines[props.kind] = st.routines[props.kind].filter(function (x) { return x.id !== v.id; }); return st; });
    props.toast('削除しました'); props.onClose();
  }
  return html`<${Sheet} title="毎日の型" onClose=${props.onClose}>
    <h2 class="h2" style="font-size:18px">${props.kind === 'weekday' ? '平日' : '休日'}の型を編集</h2>
    <label class="field" for="rt-title">名前<input id="rt-title" class="input" value=${v.title} onInput=${function (e) { set('title', e.target.value); }} /></label>
    <div class="row" style="flex-wrap:wrap">
      <label for="rt-start" style="font-size:13px;color:var(--fg-2)">開始</label>
      <input id="rt-start" type="time" class="timein" value=${v.start} onChange=${function (e) { set('start', e.target.value); }} />
      <label for="rt-min" style="font-size:13px;color:var(--fg-2)">時間(分)</label>
      <input id="rt-min" type="number" min="5" step="5" class="input" style="width:90px" value=${String(v.min)} onInput=${function (e) { set('min', e.target.value); }} />
    </div>
    <div class="stack"><span class="label">カテゴリ</span><${CatChips} settings=${settings} value=${v.cat} onChange=${function (c) { set('cat', c); }} /></div>
    <div class="btns"><button class="btn sub" onClick=${props.onClose}>キャンセル</button><button class="btn" onClick=${save}>保存</button></div>
    ${!isNew && html`<button class="btn danger" onClick=${remove}>この項目を削除</button>`}
  </${Sheet}>`;
}
