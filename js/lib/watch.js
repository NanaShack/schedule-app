import { toMin, hm } from './date.js';

/* ホームの「今日見るもの」:配信予定(小カテゴリも)のうち、時刻があってまだ終わっていないものを行にする。
 * 時刻はすべて「当日の0:00からの分」で持つ(前日は−1440、翌日は+1440ずらす) */
var LATE_END = 300; /* 翌日の4:59に始まるものまでを「今夜」とする */

function isWatch(cm, id) { return id === 'stream' || !!(cm[id] && cm[id].parent === 'stream'); } /* 表示名は変えられるので id で見る */
function tidy(s) { return s.replace(/^[\s、,]+|[\s、,]+$/g, ''); }

/* 「テレ朝 19時台 ○○ 21時台 △△」→ { place: 'テレ朝', slots: [{ hour: 19, who: '○○' }, { hour: 21, who: '△△' }] } */
function readMemo(memo) {
  var s = String(memo || '').replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); });
  var hits = Array.from(s.matchAll(/(\d+)時台/g));
  if (!hits.length) return { place: String(memo || '').trim(), slots: [] };
  return {
    place: tidy(s.slice(0, hits[0].index)),
    slots: hits.map(function (h, i) { return { hour: +h[1], who: tidy(s.slice(h.index + h[0].length, i + 1 < hits.length ? hits[i + 1].index : s.length)) }; })
  };
}
/* 出演の時間帯。start・end は番組の時刻(その予定の日の0:00から)。0時台と24時台は同じ。番組に入っていなければ番組全体 */
function slotRange(hour, start, end) {
  var at = hour < 30 ? [hour % 24 * 60, hour % 24 * 60 + 1440].filter(function (m) { return m < end && start < m + 60; })[0] : null;
  return at == null ? { from: start, to: end } : { from: Math.max(at, start), to: Math.min(at + 60, end) };
}

function rowOf(ev, day, now) {
  var off = day * 1440, start = toMin(ev.start), end = ev.end ? toMin(ev.end) : start;
  if (end < start) end += 1440; /* 日付をまたぐ */
  end = Math.max(end, start + 15); /* 終了がないものは時間割と同じく15分 */
  if (day === 1 && start >= LATE_END) return null;
  if (now >= end + off) return null;
  var memo = readMemo(ev.memo);
  var from = (day === 1 ? '今夜 ' : day === -1 ? '昨夜 ' : '') + hm(start) + 'から';
  var row = { key: day + ':' + ev.id, day: day, ev: ev, at: start + off, title: ev.title + (ev.ky && ev.maybe ? '(出場しそう)' : ''), when: from, place: memo.place, live: false, lines: [] };
  if (!memo.slots.length) {
    row.live = now >= start + off;
    if (row.live) row.when = '放送中・' + hm(end) + 'まで';
    return row;
  }
  var left = memo.slots.map(function (sl) {
    var r = slotRange(sl.hour, start, end);
    return { text: sl.hour + '時台に' + (sl.who ? ' ' + sl.who + ' ' : '') + '出演', live: now >= r.from + off, to: r.to + off };
  }).filter(function (sl) { return now < sl.to; });
  if (!left.length) return null;
  row.live = left.every(function (sl) { return sl.live; });
  if (row.live) {
    row.place = '';
    row.when = left.length === 1 ? '放送中・' + left[0].text : '放送中';
    if (left.length === 1) return row;
  }
  row.lines = left.map(function (sl) { return { text: (sl.live && !row.live ? '放送中・' : '') + sl.text, live: sl.live }; });
  return row;
}

/* o: { cm, now(分), prev, today, next(前日・当日・翌日の予定) } → [{ key, day(-1|0|1), ev, title, when, place, live, lines: [{ text, live }] }] */
export function watchRows(o) {
  var out = [];
  [[-1, o.prev], [0, o.today], [1, o.next]].forEach(function (p) {
    p[1].forEach(function (ev) {
      if (ev.allDay || !ev.start || !isWatch(o.cm, ev.cat)) return;
      var r = rowOf(ev, p[0], o.now);
      if (r) out.push(r);
    });
  });
  return out.sort(function (a, b) { return a.at - b.at; });
}
