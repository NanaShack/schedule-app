// hondana の本から「今日読む本」の候補を選ぶ(pure)。
// norm / VOL_RE / KANJI_VOL / baseSeries は hondana app.js から移したもの。
var norm = function (s) { return String(s == null ? '' : s).normalize('NFKC').toLowerCase().replace(/\s+/g, ''); };

// 「青のオーケストラ（13）」「呪術廻戦 16」「銀魂（第11巻）」「かがみの孤城 上」などから シリーズ名と巻 を取り出す
var VOL_RE = /^(.+?)\s*(?:[（(〈<＜\[【]\s*(?:第)?(\d+|[上中下])\s*(?:巻)?\s*[)）〉>＞\]】]|\s(\d+|[上中下])(?:巻)?(?=\s|$)|(\d+)\s*$)/;
var KANJI_VOL = { 上: 1, 中: 2, 下: 3 };

function baseSeries(b) {
  var t = String(b.title || '').normalize('NFKC').trim();
  var m = VOL_RE.exec(t);
  var vRaw = m ? (m[2] || m[3] || m[4]) : '';
  var kanji = !!KANJI_VOL[vRaw];
  var vol = kanji ? KANJI_VOL[vRaw] : (+vRaw || (!/[上中下]/.test(t) && +b.volume) || 0);
  // 古いスプシの「セット名」には巻数や副題が混ざっていることがあるので取り除く
  var sname = String(b.series || '').normalize('NFKC').trim();
  var sm = sname && VOL_RE.exec(sname);
  if (sm) sname = sm[1].trim();
  var own = norm(sname) === norm(t); // セット名＝タイトル(単巻扱い)
  var name = (!own && sname) || (m ? m[1].trim() : '') || '';
  return { key: name ? norm(name) : '', vol: vol };
}

export function seriesOf(book) { return baseSeries(book); }

function statusOf(b) { return b.status || '未読'; }
function youngest(list) {
  return list.reduce(function (a, b) { return seriesOf(b).vol < seriesOf(a).vol ? b : a; });
}

export function bookCandidates(books, opts) {
  var includeDone = !!(opts && opts.includeDone);
  var out = [];
  var groups = {};
  var order = [];
  (books || []).forEach(function (b) {
    if (b.kind === '雑誌') return;
    var k = seriesOf(b).key;
    if (!k) {
      var st = statusOf(b);
      if (st !== '読了' || includeDone) out.push({ i: order.length, b: b });
      order.push(null);
      return;
    }
    if (!groups[k]) { groups[k] = []; out.push({ i: order.length, g: k }); order.push(null); }
    groups[k].push(b);
  });
  var res = [];
  out.forEach(function (e) {
    if (e.b) { res.push(e.b); return; }
    var g = groups[e.g];
    var reading = g.filter(function (b) { return statusOf(b) === '読書中'; });
    var unread = g.filter(function (b) { return statusOf(b) === '未読'; });
    if (reading.length) res.push(youngest(reading));
    else if (unread.length) res.push(youngest(unread));
    else if (includeDone) res.push(youngest(g));
  });
  return res;
}

export function bookSuggestion(book, min) {
  var st = statusOf(book);
  var text = st === '読書中' ? '『' + book.title + '』の続きを読みませんか'
    : st === '読了' ? '『' + book.title + '』を読み返しませんか'
    : '『' + book.title + '』を読み始めませんか';
  return { key: 'b:' + book.id, text: text, min: min, cat: 'study', bookId: book.id, title: book.title };
}
