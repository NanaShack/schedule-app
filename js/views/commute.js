import { hm, toMin, todayStr } from '../lib/date.js';
import { analyzeCommute, COMMUTE_TAGS } from '../lib/commute.js';
import { Seg } from '../ui/common.js';
const { html, useState } = window.htmPreact;

/* ---------- 通勤の分析(時間割の「通勤」) ---------- */
var DOT = { normal: 'var(--accent)', delay: '#E8833A', weather: '#3B82C4', detour: '#9AA0A8' };
function dotKind(tags) { return tags.indexOf('weather') !== -1 ? 'weather' : tags.indexOf('delay') !== -1 ? 'delay' : tags.indexOf('detour') !== -1 ? 'detour' : 'normal'; }
function mins(m) { return m == null ? '--' : Math.round(m) + '分'; }

/* 散布図:横=出発時刻、縦=所要時間 */
function Scatter(props) {
  var pts = props.points, W = 320, H = 170, L = 34, B = 22, T = 8, R = 16;
  var deps = pts.map(function (p) { return p.dep; }), durs = pts.map(function (p) { return p.dur; });
  var x0 = Math.floor((Math.min.apply(null, deps) - 15) / 15) * 15, x1 = Math.ceil((Math.max.apply(null, deps) + 15) / 15) * 15;
  if (x1 - x0 < 60) x1 = x0 + 60;
  var y1 = Math.max(30, Math.ceil(Math.max.apply(null, durs) * 1.15 / 10) * 10);
  var xs = function (m) { return L + (m - x0) / (x1 - x0) * (W - L - R); };
  var ys = function (d) { return T + (1 - d / y1) * (H - T - B); };
  var xstep = x1 - x0 > 180 ? 60 : 30, xt = [];
  for (var t = Math.ceil(x0 / xstep) * xstep; t <= x1; t += xstep) xt.push(t);
  var ystep = y1 > 60 ? 20 : 10, yt = [];
  for (var d = 0; d <= y1; d += ystep) yt.push(d);
  return html`<svg viewBox=${'0 0 ' + W + ' ' + H} style="width:100%;height:auto;display:block" role="img" aria-label=${props.label + 'の出発時刻と所要時間の散布図'}>
    ${yt.map(function (v) { return html`<g><line x1=${L} x2=${W - R} y1=${ys(v)} y2=${ys(v)} stroke="var(--line-2)" stroke-width="1"></line><text x=${L - 4} y=${ys(v) + 3} text-anchor="end" style="font-size:9px;fill:var(--muted)">${v}分</text></g>`; })}
    ${xt.map(function (v) { return html`<text x=${xs(v)} y=${H - 6} text-anchor=${xs(v) > W - 24 ? 'end' : 'middle'} style="font-size:9px;fill:var(--muted)">${hm(v)}</text>`; })}
    ${pts.map(function (p) { var k = dotKind(p.tags); return html`<circle cx=${xs(p.dep)} cy=${ys(p.dur)} r="4" fill=${DOT[k]} fill-opacity="0.85" stroke="var(--surface)" stroke-width="1"><title>${p.date} ${hm(p.dep)}発 ${p.dur}分${p.note ? ' ' + p.note : ''}</title></circle>`; })}
  </svg>`;
}

export function CommuteAnalysis(props) {
  var s = props.store.state;
  var period = useState('1m'), detour = useState(false), noDelay = useState(false), noWeather = useState(false);
  var r = analyzeCommute(s.settings, s.days, { period: period[0], today: todayStr(), includeDetour: detour[0], excludeDelay: noDelay[0], excludeWeather: noWeather[0] });
  function toggle(st, label) { return html`<label class="row" style="gap:6px;font-size:13px"><input type="checkbox" checked=${st[0]} onChange=${function (e) { st[1](e.target.checked); }} style="width:18px;height:18px;accent-color:var(--accent)" />${label}</label>`; }
  return html`<div class="stack" style="gap:12px">
    <div class="card tight" style="gap:8px">
      <${Seg} label="期間" value=${period[0]} onChange=${period[1]} options=${[['1m', '直近1か月'], ['3m', '3か月'], ['all', '全期間']]} />
      <div class="row" style="flex-wrap:wrap;gap:4px 14px">${toggle(detour, '寄り道も含める')}${toggle(noDelay, '渋滞・遅延を除く')}${toggle(noWeather, '雪・悪天候を除く')}</div>
      <div class="row" style="flex-wrap:wrap;gap:4px 12px;font-size:11px;color:var(--fg-2)">
        <span class="row" style="gap:4px"><span style=${'width:9px;height:9px;border-radius:50%;background:' + DOT.normal}></span>ふだん</span>
        ${COMMUTE_TAGS.map(function (t) { return html`<span class="row" style="gap:4px"><span style=${'width:9px;height:9px;border-radius:50%;background:' + DOT[t[0]]}></span>${t[1]}</span>`; })}
      </div>
      ${r.unedited > 0 && html`<span class="t-bad" style="font-size:12px">直していない通勤が${r.unedited}件あります(分析には入りません)。時間割の「実績」で実際の時刻に直してください。</span>`}
    </div>
    ${r.groups.length ? r.groups.map(function (g) {
      var st = g.stats;
      return html`<div class="card" style="gap:8px">
        <div class="between"><span class="h2">${g.label}</span><span class="row" style="gap:6px"><span class="muted" style="font-size:12px">${st.n}件</span>${g.low && html`<span class="chip-bad">データが少なめ</span>`}</span></div>
        <span style="font-size:13px">所要時間 平均<b>${mins(st.mean)}</b>・最短${mins(st.min)}・最長${mins(st.max)}・ばらつき±${mins(st.sd)}</span>
        ${g.dir === 'go' && g.departBy != null && html`<div class="warnbox" style="background:var(--accent-soft);color:var(--fg)"><span><b>${hm(g.departBy)}</b>までに出れば、${Math.round(r.ratio * 100)}%の日は${hm(toMin(r.arriveBy))}に間に合う${g.low ? '(データが少なめなので目安です)' : ''}</span></div>`}
        ${g.dir === 'back' && g.guide && html`<div class="stack" style="gap:2px"><span class="label">何時に出たら何時ごろ着くか</span>
          <span style="font-size:13px">${g.guide.map(function (x) { return hm(x.dep) + '発→' + hm(x.arr) + 'ごろ'; }).join(' / ')}</span></div>`}
        <${Scatter} points=${g.points} label=${g.label} />
      </div>`;
    }) : html`<div class="card"><div class="empty"><span>この期間の修正済みの通勤の記録はまだありません。時間割の「実績」で、通勤を実際の時刻に直して保存すると、ここに出ます。</span></div></div>`}
    <p class="muted" style="font-size:11px;margin:0">対象は、カテゴリ「通勤」で直して保存した(修正済みの)実績です。目標の到着時刻(${hm(toMin(r.arriveBy))})と割合(${Math.round(r.ratio * 100)}%)は、設定の「通勤」で変えられます。</p>
  </div>`;
}
