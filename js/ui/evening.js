/* 仕事のあと〜寝るまでの時間の使い方(ホームでは次の日に、時間割の「実績」ではその日に出す) */
import { addDays, hm, hm2 } from '../lib/date.js';
import { catMap, colorOf, catName } from '../lib/cats.js';
import { eveningUse } from '../lib/evening.js';
const { html } = window.htmPreact;

export function durJa(m) { m = Math.round(m); return m >= 60 ? Math.floor(m / 60) + '時間' + (m % 60 ? (m % 60) + '分' : '') : m + '分'; }

export function EveningCard(props) {
  var s = props.store.state, settings = s.settings, cm = catMap(settings), date = props.date;
  var r = eveningUse(settings, s.days, date);
  if (!r || r.total <= 0) return null;
  /* 記録なしの時間を押すと、その時間を入れた実績の入力を開く(0時すぎは翌日の分として保存) */
  function fill(g) {
    var d = date, st = g.start, en = g.end;
    if (st >= 1440) { d = addDays(date, 1); st -= 1440; en -= 1440; }
    props.openActual(d, null, { src: 'gap', key: null, title: '', cat: 'other', start: st, end: en });
  }
  function openSeg(g) { props.openActual(g.date, { src: 'actual', id: g.id, title: g.title, cat: g.cat, start: g.start - (g.date === date ? 0 : 1440), end: g.end - (g.date === date ? 0 : 1440) }, null); }
  var pct = Math.round((r.total - r.gapMin) / r.total * 100);
  return html`<section class="card" aria-label=${props.title}>
    <div class="stack" style="gap:0"><span class="h2">${props.title}</span><span class="muted" style="font-size:12px"><span class="num">${hm(r.start)} → ${hm(r.end)}</span>(${durJa(r.total)})</span></div>
    <div class="evbar" role="img" aria-label=${'記録あり ' + pct + '%'}>${r.segs.map(function (g) {
      return html`<span class=${g.gap ? 'gap' : ''} style=${'flex-grow:' + (g.end - g.start) + (g.gap ? '' : ';background:' + colorOf(cm, g.cat))}></span>`;
    })}</div>
    <div class="chips" style="gap:6px">
      ${r.byCat.map(function (c) { return html`<span class="evchip" style=${'--c:' + colorOf(cm, c.cat)}><span class="dot"></span>${catName(cm, c.cat)} ${durJa(c.min)}</span>`; })}
      ${r.gapMin > 0 && html`<span class="evchip gapchip"><span class="dot"></span>記録なし ${durJa(r.gapMin)}</span>`}
    </div>
    ${!r.endKnown && html`<div class="between" style="font-size:12px;gap:8px"><span class="t-bad">就寝が記録されていないので、目標の就寝 ${hm(r.end)} までで出しています。</span>
      ${props.openSleep && html`<button class="btn small ghost" style="flex:none" onClick=${function () { props.openSleep(addDays(date, 1)); }}>就寝を入れる</button>`}</div>`}
    <details class="evlist" open=${props.open}>
      <summary class="linkbtn">${props.open ? '時間ごとに見る' : '時間ごとに見る・記録なしを埋める'}</summary>
      ${r.segs.map(function (g) {
        if (g.gap) return html`<button class="evrow2 gap" aria-label=${hm(g.start) + '〜' + hm(g.end) + 'に何をしたか入れる'} onClick=${function () { fill(g); }}>
          <span class="num t">${hm(g.start)}–${hm(g.end)}</span><span class="grow muted">記録なし ${durJa(g.end - g.start)}</span><span class="add">＋ 入れる</span></button>`;
        return html`<button class="evrow2" style=${'--c:' + colorOf(cm, g.cat)} onClick=${function () { openSeg(g); }}>
          <span class="num t">${hm(g.start)}–${hm(g.end)}</span><span class="grow"><b>${g.title}</b> <span class="muted">${catName(cm, g.cat)}・${durJa(g.end - g.start)}</span></span></button>`;
      })}
    </details>
  </section>`;
}
