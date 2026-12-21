import { parse, addDays, todayStr, toMin, hm, hm2, dur, nowMin, uid } from '../lib/date.js';
import { catMap, rootOf, colorOf, isBand, inkFor } from '../lib/cats.js';
import { getDay, workApplies, planItems, actualItems, findConflicts, goalFor } from '../lib/plan.js';
import { segsOf, sleepBlocksFor, sleepFor, clockOf } from '../lib/sleep.js';
import { koyanagiEventsFor } from '../lib/koyanagi.js';
import { I, ART, Seg, DateNav } from '../ui/common.js';
import { isUneditedCommute } from '../lib/commute.js';
import { CommuteAnalysis } from './commute.js';
import { EveningCard } from '../ui/evening.js';
const { html, useState, useEffect, useRef } = window.htmPreact;

/* ---------- 時間割 ---------- */
var FAINT = '#9AA0A8'; /* マンスリーに出さない(時間割だけの)予定の色 */
export function layoutColumn(cm, items, opts) {
  // opts: left, width, pxPerMin, h0
  var bands = [], bases = [], rest = [];
  items.forEach(function (it) {
    if (isBand(cm, it.cat)) bands.push(it);
    else if (it.src === 'work' || (it.link === 'work')) bases.push(it);
    else rest.push(it);
  });
  var out = [];
  bases.forEach(function (b) { out.push({ it: b, role: 'base', left: opts.left, width: opts.width }); });
  rest.sort(function (a, b) { return a.start - b.start || b.end - a.end; });
  var clusters = [], cur = null;
  rest.forEach(function (it) {
    if (!cur || it.start >= cur.end) { cur = { items: [], end: it.end }; clusters.push(cur); }
    cur.items.push(it); cur.end = Math.max(cur.end, it.end);
  });
  clusters.forEach(function (cl) {
    var lanes = [];
    cl.items.forEach(function (it) {
      var li = lanes.findIndex(function (end) { return end <= it.start; });
      if (li === -1) { li = lanes.length; lanes.push(it.end); } else lanes[li] = it.end;
      it._lane = li;
    });
    var n = lanes.length;
    cl.items.forEach(function (it) {
      var inBase = bases.some(function (b) { return b.start < it.end && it.start < b.end; });
      var off = inBase ? opts.width * 0.16 : 0;
      var w = (opts.width - off) / n;
      var sameBase = inBase && bases.some(function (b) { return rootOf(cm, b.cat).id === rootOf(cm, it.cat).id; });
      out.push({ it: it, role: sameBase ? 'same' : (inBase ? 'inner' : ''), left: opts.left + off + w * it._lane, width: w - 2 });
    });
  });
  return { blocks: out, bands: bands };
}
export function Timeline(props) {
  // props: columns [{items, kind:'plan'|'act'|'both', label}], marks, now, cm, onBlock, compact
  var cm = props.cm;
  var all = [];
  props.columns.forEach(function (c) { all = all.concat(c.items); });
  var minS = all.length ? Math.min.apply(null, all.map(function (i) { return i.start; })) : 360;
  var maxE = all.length ? Math.max.apply(null, all.map(function (i) { return i.end; })) : 1440;
  (props.marks || []).forEach(function (mk) { minS = Math.min(minS, mk.min); maxE = Math.max(maxE, mk.min); });
  var h0 = Math.min(5, Math.floor(minS / 60)), h1 = Math.max(24, Math.ceil(maxE / 60));
  var PX = props.compact ? 0.5 : 0.7;
  var TOP = props.columns.length > 1 ? 30 : 16;
  var y = function (m) { return TOP + (m - h0 * 60) * PX; };
  var height = y(h1 * 60) + 16;
  var W = props.width || 340;
  var AREA_L = 50, AREA_W = W - AREA_L - 22;
  var colW = AREA_W / props.columns.length;
  var hours = [];
  for (var h = h0; h <= h1; h++) if (h % (props.compact ? 2 : 1) === 0) hours.push(h);
  var ref = useRef(null);
  var sz = useState(W);
  useEffect(function () {
    function measure() { if (ref.current) sz[1](ref.current.clientWidth); }
    measure(); window.addEventListener('resize', measure);
    return function () { window.removeEventListener('resize', measure); };
  }, []);
  W = sz[0] || W; AREA_W = W - AREA_L - 22; colW = AREA_W / props.columns.length;

  return html`<div class="tl" ref=${ref} style=${'height:' + height + 'px'}>
    ${props.columns.length > 1 && props.columns.map(function (c, i) { return html`<span style=${'position:absolute;top:8px;text-align:center;font-size:12px;font-weight:700;color:var(--fg-2);left:' + (AREA_L + colW * i) + 'px;width:' + colW + 'px'}>${c.label}</span>`; })}
    ${hours.map(function (h) { return html`<span class="hl" style=${'top:' + y(h * 60) + 'px'}>${(h % 24) + ':00'}</span><div class="hr" style=${'top:' + y(h * 60) + 'px'}></div>`; })}
    ${props.columns.length > 1 && html`<div style=${'position:absolute;top:28px;bottom:8px;border-left:1px solid var(--line);left:' + (AREA_L + colW - 1) + 'px'}></div>`}
    ${props.columns.map(function (col, ci) {
      var L = AREA_L + colW * ci + (props.columns.length > 1 ? 2 : 0);
      var CW = colW - (props.columns.length > 1 ? 14 : 4);
      var lay = layoutColumn(cm, col.items, { left: L, width: CW });
      var act = col.kind === 'act';
      return html`${lay.blocks.map(function (b) {
        var it = b.it, color = it.faint ? FAINT : it.color || colorOf(cm, it.cat); /* 時間割だけの予定はグレー */
        var top = y(it.start), hgt = Math.max(props.compact ? 14 : 26, (it.end - it.start) * PX - 2);
        var cls = 'blk ' + (b.role === 'base' ? 'base' : act ? 'act' : 'plan') + (b.role === 'same' ? ' same' : '') + (b.role === 'inner' ? ' inner' : '') + (props.dashed && !act ? ' dashed' : '');
        var z = b.role === 'base' ? 1 : 2;
        var warn = col.warn && col.warn[it.key];
        var style = (it.maybe ? 'opacity:.5;' : '') + '--c:' + color + ';--ink:' + inkFor(color) + ';top:' + top + 'px;height:' + hgt + 'px;left:' + b.left + 'px;width:' + Math.max(20, b.width) + 'px;z-index:' + z;
        return html`<button class=${cls} style=${style} onClick=${function () { props.onBlock && props.onBlock(it, col.kind); }} aria-label=${it.title + ' ' + hm(it.start) + '〜' + hm(it.end)}>
          <b>${it.title}${warn && I.warn}${it.done && ' ✓'}${it.unedited && html`<span class="unfix">未修正</span>`}</b>
          ${!props.compact && hgt >= 40 && html`<span>${hm(it.start)}–${hm(it.end)}</span>`}
        </button>`;
      })}
      ${lay.bands.map(function (it, bi) {
        var color = colorOf(cm, it.cat);
        var top = y(it.start), hgt = Math.max(8, (it.end - it.start) * PX);
        var x = L + CW + 4 + (bi % 2) * 0;
        return html`<button class="band" style=${(it.maybe ? 'opacity:.5;' : '') + '--c:' + color + ';top:' + top + 'px;height:' + hgt + 'px;left:' + x + 'px;z-index:4'} aria-label=${it.title + ' ' + hm(it.start) + '〜' + hm(it.end)} onClick=${function () { props.onBlock && props.onBlock(it, col.kind); }}></button>
          ${!props.compact && html`<span class="bandlabel" style=${'--c:' + color + ';top:' + top + 'px;right:' + (W - x + 4) + 'px;z-index:4'}>${it.title} ${hm(it.start)}</span>`}`;
      })}`;
    })}
    ${(props.marks || []).map(function (mk) {
      var ci = mk.col || 0;
      var left = props.columns.length > 1 ? AREA_L + colW * ci : 46;
      var width = props.columns.length > 1 ? colW - 4 : W - 46 - 8;
      return html`<div class=${'mark' + (mk.solid ? ' solid' : '')} style=${'top:' + y(mk.min) + 'px;left:' + left + 'px;width:' + width + 'px'}>${mk.label && (mk.tap && props.onMark ? html`<button class="marktap" aria-label=${mk.label + '(押すとこの日の睡眠の予定を変えられます)'} onClick=${function () { props.onMark(mk); }}>${mk.label} ✎</button>` : html`<span>${mk.label}</span>`)}</div>`;
    })}
    ${props.now != null && props.now >= h0 * 60 && props.now <= h1 * 60 && html`<div class="nowline" style=${'top:' + y(props.now) + 'px;left:40px;right:8px'}><span>いま ${hm(props.now)}</span></div>`}
  </div>`;
}

export function Timetable(props) {
  var s = props.store.state, settings = s.settings, cm = catMap(settings);
  var date = props.date, day = getDay(s.days, date);
  var showDay = Object.assign({}, day, { events: day.events.concat(koyanagiEventsFor(date, s.koyanagi)) }); /* 表示だけ。保存には使わない */
  var plan = planItems(settings, showDay), acts = actualItems(day);
  /* 予定の時刻のまま(直していない)通勤の実績に印 */
  /* 家事・ToDo のチェックで予定の時刻のまま入った実績にも同じ印(直すと消える) */
  acts.forEach(function (it) { var raw = day.actuals.filter(function (x) { return x.id === it.id; })[0]; if (raw && (isUneditedCommute(settings, day, raw) || (raw.link && raw.link.indexOf('t:') === 0 && raw.planStart && !raw.edited))) it.unedited = true; });
  var uneditedN = acts.filter(function (it) { return it.unedited && !(it.link || '').startsWith('t:'); }).length;
  var goal = goalFor(settings, date, s.days);
  var isToday = date === todayStr(), isPast = date < todayStr();
  var nm = isToday ? nowMin() : null;
  var warn = {};
  plan.forEach(function (it) { if (findConflicts(cm, it, plan).length) warn[it.key] = true; });
  var bedGoal = toMin(goal.bed); if (bedGoal < 12 * 60) bedGoal += 1440;
  var tick = useState(0);
  useEffect(function () { var t = setInterval(function () { tick[1](function (x) { return x + 1; }); }, 60000); return function () { clearInterval(t); }; }, []);

  var recorded = {};
  acts.forEach(function (a) { if (a.link) recorded[a.link] = true; });
  var pending = plan.filter(function (p) { return p.src !== 'task' && !recorded[p.key] && !isBand(cm, p.cat) && (isPast || (isToday && p.end <= nowMin())); });
  var prev = getDay(s.days, addDays(date, -1));

  function recordAsPlanned(p) {
    props.store.setDay(date, function (d) {
      if (d.actuals.some(function (a) { return a.link === p.key; })) return d;
      d.actuals.push({ id: uid(), link: p.key, title: p.title, cat: p.cat, start: hm2(p.start), end: hm2(p.end) });
      if (p.src === 'task') d.tasks.forEach(function (t) { if (t.id === p.id) { t.done = true; t.doneAt = Date.now(); } });
      return d;
    });
    props.toast('「' + p.title + '」を記録しました');
  }
  function recordAllAsPlanned() {
    var list = pending.slice();
    props.store.setDay(date, function (d) {
      list.forEach(function (p) {
        if (d.actuals.some(function (a) { return a.link === p.key; })) return;
        d.actuals.push({ id: uid(), link: p.key, title: p.title, cat: p.cat, start: hm2(p.start), end: hm2(p.end) });
      });
      return d;
    });
    props.toast(list.length + '件を記録しました');
  }
  var hiddenRoutines = [];
  var rtList = ((workApplies(settings, day) ? settings.routines.weekday : settings.routines.holiday) || []);
  rtList.forEach(function (r) { if (r && day.routine && day.routine[r.id] && day.routine[r.id].off) hiddenRoutines.push(r); });
  function restoreRoutine(id) {
    props.store.setDay(date, function (d) {
      d.routine = Object.assign({}, d.routine);
      d.routine[id] = Object.assign({}, d.routine[id], { off: false });
      return d;
    });
  }
  var sleepBlocks = sleepBlocksFor(s.days, date);

  function onBlock(it, kind) {
    if (it.src === 'sleep') { props.openSleep(it.sleepDate); return; }
    if (kind === 'act' || it.src === 'actual') props.openActual(date, it);
    else if (it.src === 'event') { var e = showDay.events.find(function (x) { return x.id === it.id; }); if (e) props.onEditEvent(date, e); }
    else if (it.src === 'task') { var t = day.tasks.find(function (x) { return x.id === it.id; }); if (t) props.openTask(date, t); }
    else if (it.src === 'work') props.openWork(date);
    else if (it.src === 'routine') props.openRoutine(date, it);
    else if (it.src === 'commute') props.openCommute(date);
  }

  var wakeMs = day.wake, bedMs = day.bed;
  /* 押すとその日だけの睡眠の予定を変えられる */
  var tag = goal.planned ? '（この日）' : '（目標）';
  var marksPlan = [{ min: toMin(goal.wake), label: '起床' + tag + goal.wake, tap: true }, { min: bedGoal, label: '就寝' + tag + goal.bed, tap: true }];
  var marksAct = [];
  var hasSegs = segsOf(day).length > 0, hasNextSegs = segsOf(getDay(s.days, addDays(date, 1))).length > 0;
  if (wakeMs && !hasSegs) marksAct.push({ min: clockOf(wakeMs), label: '起床 ' + hm(clockOf(wakeMs)), solid: true });
  if (bedMs && !hasNextSegs) { var bm = clockOf(bedMs); if (bm < 12 * 60) bm += 1440; marksAct.push({ min: bm, label: '就寝 ' + hm(bm), solid: true }); }

  var body;
  if (props.sub === 'plan') {
    body = html`
      ${!workApplies(settings, day) && settings.work.days.indexOf(parse(date).getDay()) !== -1 && html`<div class="banner">この日は仕事の定例予定を外しています。<button class="btn small ghost" style="margin-left:6px" onClick=${function () { props.store.setDay(date, function (d) { d.workOff = false; return d; }); }}>仕事を入れる</button></div>`}
      ${hiddenRoutines.length > 0 && html`<div class="banner">${hiddenRoutines.map(function (h) { return html`<span style="margin-right:8px">外した型：${h.title} <button class="btn small ghost" onClick=${function () { restoreRoutine(h.id); }}>戻す</button></span>`; })}</div>`}
      <${Timeline} cm=${cm} columns=${[{ items: plan, kind: 'plan', warn: warn }]} marks=${marksPlan} now=${nm} onBlock=${onBlock} onMark=${function () { props.openSleepPlan(date); }} />
      <p class="muted" style="font-size:11px;margin:0">⚠ はルール上、重ならないほうがよい予定です。予定をタップすると編集できます。</p>`;
  } else if (props.sub === 'commute') {
    body = html`<${CommuteAnalysis} store=${props.store} />`;
  } else if (props.sub === 'actual') {
    var sl = sleepFor(s.days, date);
    var segsHere = segsOf(day).filter(function (g) { return g.bed; }).sort(function (a, b) { return a.bed - b.bed; });
    body = html`
      ${uneditedN > 0 && html`<div class="banner">直していない通勤が${uneditedN}件あります。「未修正」の通勤を押して、実際に出た時刻と着いた時刻に直してください。</div>`}
      <button class="card tight" style="border:none;text-align:left;gap:6px" onClick=${function () { props.openSleep(date); }}>
        <span class="between"><span class="label">この日の睡眠（前の夜〜朝）</span><span style="font-size:12px;color:var(--accent);font-weight:700">${segsHere.length || sl ? '編集' : '手で入力'} ›</span></span>
        ${sl ? html`<span style="font-size:13px"><span class="num" style="font-size:18px;font-weight:600">${dur(sl.min)}</span>${sl.wakeUps ? html`<span class="muted" style="margin-left:8px">途中で起きた ${sl.wakeUps}回（${dur(sl.awake)}）</span>` : ''}</span>` : html`<span class="muted" style="font-size:12px">${segsHere.length ? '起きた時刻を記録すると計算されます' : 'まだ記録がありません'}</span>`}
        ${segsHere.length > 0 && html`<span class="stack" style="gap:2px">${segsHere.map(function (g, i) {
          return html`<span class="num" style="font-size:12px;color:var(--fg-2)">${i + 1}回目　${hm(clockOf(g.bed))} → ${g.wake ? hm(clockOf(g.wake)) + '（' + dur((g.wake - g.bed) / 60000) + '）' : '睡眠中'}</span>`;
        })}</span>`}
      </button>
      ${isPast && html`<${EveningCard} store=${props.store} date=${date} title="仕事のあと〜就寝" open=${true} openActual=${props.openActual} openSleep=${props.openSleep} />`}
      ${pending.length > 0 && html`<div class="card tight">
        <div class="between"><span class="label">まだ記録していない予定</span><button class="btn small" onClick=${recordAllAsPlanned}>すべて予定どおり</button></div>
        ${pending.map(function (p) {
          return html`<div class="row" style="gap:8px">
            <span style=${'width:4px;align-self:stretch;border-radius:2px;background:' + colorOf(cm, p.cat)}></span>
            <span class="stack" style="gap:0;flex-grow:1;min-width:0"><span style="font-size:13px;font-weight:700;overflow-wrap:anywhere">${p.title}</span><span class="num muted" style="font-size:11px">${hm(p.start)}–${hm(p.end)}</span></span>
            <button class="btn small" onClick=${function () { recordAsPlanned(p); }}>予定どおり</button>
            <button class="btn small sub" style="border:1.5px solid var(--line)" onClick=${function () { props.openActual(date, null, p); }}>時間を入れる</button>
          </div>`;
        })}
      </div>`}
      ${acts.length || sleepBlocks.length || marksAct.length ? html`<${Timeline} cm=${cm} columns=${[{ items: acts.concat(sleepBlocks), kind: 'act' }]} marks=${marksAct} now=${nm} onBlock=${onBlock} />`
        : html`<div class="card"><div class="empty">${ART.sleepy}<span>まだ実績はありません。右下の＋か「予定どおり」で記録できます。</span></div></div>`}`;
  } else {
    var sum = {};
    function add(list, k) { list.forEach(function (it) { var r = rootOf(cm, it.cat); if (r.rule === 'always') return; sum[r.id] = sum[r.id] || { plan: 0, act: 0, cat: r }; sum[r.id][k] += it.end - it.start; }); }
    // 仕事の枠は中の予定ぶんを引いて数える
    function adjusted(list) {
      var base = list.filter(function (x) { return x.src === 'work' || x.link === 'work'; });
      return list.map(function (it) {
        if (base.indexOf(it) === -1) return it;
        var inner = list.filter(function (o) { return base.indexOf(o) === -1 && rootOf(cm, o.cat).id !== rootOf(cm, it.cat).id && o.start < it.end && it.start < o.end; });
        var cut = inner.reduce(function (a, o) { return a + (Math.min(o.end, it.end) - Math.max(o.start, it.start)); }, 0);
        return Object.assign({}, it, { end: it.end - cut });
      });
    }
    add(adjusted(plan.filter(function (p) { return p.src !== 'task'; })), 'plan'); add(adjusted(acts), 'act');
    var rows = Object.keys(sum).map(function (k) { return sum[k]; });
    var sl2 = sleepFor(s.days, date);
    rows.push({ cat: { name: '睡眠', color: '#5A5FAA' }, plan: goal.min, act: sl2 ? sl2.min : 0, sleep: true, missing: !sl2 });
    var max = Math.max.apply(null, rows.map(function (r) { return Math.max(r.plan, r.act); }).concat([60]));
    var missing = plan.filter(function (p) { return p.src !== 'task' && !recorded[p.key] && !isBand(cm, p.cat) && (isPast || (isToday && p.end <= nowMin())); });
    body = html`
      <div class="card tight">
        <div class="between"><span class="h2" style="font-size:14px">カテゴリ別の時間</span>
          <span class="row" style="gap:10px;font-size:10px;color:var(--fg-2)"><span class="row" style="gap:4px"><span style="width:12px;height:6px;border-radius:3px;border:1.5px dashed var(--muted)"></span>予定</span><span class="row" style="gap:4px"><span style="width:12px;height:6px;border-radius:3px;background:var(--muted)"></span>実績</span></span></div>
        ${rows.map(function (r) {
          var d = r.act - r.plan;
          return html`<div style="display:grid;grid-template-columns:44px minmax(0,1fr) 104px;align-items:center;gap:8px">
            <span style="font-size:12px;font-weight:500">${r.cat.name}</span>
            <span class="stack" style="gap:3px"><span style=${'height:7px;border-radius:4px;border:1.5px dashed ' + r.cat.color + ';width:' + Math.max(2, r.plan / max * 100) + '%'}></span><span style=${'height:7px;border-radius:4px;background:' + r.cat.color + ';width:' + (r.act / max * 100) + '%'}></span></span>
            <span class="num" style="font-size:11px;text-align:right;white-space:nowrap">${r.missing ? '未記録' : dur(r.act)} ${!r.missing && html`<span style="font-weight:600" class=${d >= 0 ? 't-good' : 't-bad'}>${(d > 0 ? '+' : d < 0 ? '−' : '±') + Math.abs(Math.round(d))}分</span>`}</span>
          </div>`;
        })}
        ${missing.length > 0 && html`<span style="font-size:12px" class="t-bad">記録なし：${missing.map(function (p) { return p.title; }).join('、')}</span>`}
      </div>
      <${Timeline} cm=${cm} compact=${true} dashed=${true} columns=${[{ items: plan, kind: 'plan', label: '予定' }, { items: acts.concat(sleepBlocks), kind: 'act', label: '実績' }]}
        marks=${[{ min: toMin(goal.wake), col: 0 }].concat(wakeMs && !hasSegs ? [{ min: clockOf(wakeMs), col: 1, solid: true }] : [])} now=${nm} onBlock=${onBlock} />`;
  }

  return html`<div class="app">
    <${DateNav} date=${date} onChange=${props.setDate} onGear=${props.onGear} />
    <${Seg} label="表示" value=${props.sub} onChange=${props.setSub} options=${[['plan', '予定'], ['actual', '実績'], ['compare', '比較'], ['commute', '通勤']]} />
    ${body}
    ${props.sub !== 'compare' && props.sub !== 'commute' && html`<button class="fab" aria-label=${props.sub === 'plan' ? '予定を追加' : '実績を記録'} onClick=${function () { props.sub === 'plan' ? props.onNewEvent(date) : props.openActual(date, null, null); }}>${I.plus}</button>`}
  </div>`;
}

/* 実績の追加・編集 */
