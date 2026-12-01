/* 考えごとノート(Markdown の箇条書き)の解析と、Claude とのやりとり用の文面。純粋関数のみ */

var TODO_RE = /^([ \t]*)- \[( |x|X)\] ?(.*)$/;

export function parseNote(md) {
  var lines = String(md || '').split('\n');
  var title = '';
  var todos = [];
  var gotTitle = false;
  for (var i = 0; i < lines.length; i++) {
    var ln = lines[i].replace(/\r$/, '');
    if (!gotTitle && ln.indexOf('# ') === 0) { title = ln.slice(2).trim(); gotTitle = true; continue; }
    var m = TODO_RE.exec(ln);
    if (m) todos.push({ line: i, text: m[3].trim(), checked: m[2] !== ' ', depth: Math.floor(m[1].replace(/\t/g, '  ').length / 2) });
  }
  return { title: title, todos: todos };
}

export function normalizePaste(text, fallbackTitle) {
  var s = String(text || '').replace(/\r\n?/g, '\n');
  var lines = s.split('\n').map(function (l) { return l.replace(/\s+$/, ''); });
  while (lines.length && lines[0] === '') lines.shift();
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  // 前後の ``` のかこみを外す
  if (lines.length && /^```/.test(lines[0])) {
    lines.shift();
    if (lines.length && /^```\s*$/.test(lines[lines.length - 1])) lines.pop();
  }
  lines = lines.map(function (l) {
    l = l.replace(/\t/g, '  ');
    return l.replace(/^( *)(?:[*+] |・ ?)/, '$1- ');
  });
  while (lines.length && lines[0] === '') lines.shift();
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  if (!lines.some(function (l) { return l.indexOf('# ') === 0; })) lines.unshift('# ' + fallbackTitle);
  return lines.join('\n');
}

export function claudeRequest(md) {
  return '以下は考えごとのメモです。箇条書きの入れ子のまま、続きを考えて書き足してください。迷っている枝も消さずに残してください。次にやることは「- [ ] 」の行にしてください。返事はMarkdownの箇条書き(先頭の「# タイトル」行を含む)だけにしてください。\n\n' + md;
}

/* 書きなぐりメモ:1日1枚(notes/d-YYYY-MM-DD.md)。書いた行はそれぞれ箇条書きにして、その日のノートの下に足す */
export function dailyNotePath(date) { return 'notes/d-' + date + '.md'; }
export function appendJot(md, text, title) {
  var lines = String(text || '').split('\n').map(function (l) { return l.trim().replace(/^[-*・]\s*/, ''); }).filter(Boolean);
  if (!lines.length) return md;
  var add = lines.map(function (l) { return '- ' + l; }).join('\n');
  if (md == null || !String(md).trim()) return '# ' + title + '\n' + add;
  return String(md).replace(/\s+$/, '') + '\n' + add;
}

/* 1日分の覚え書きの行(タイトルと箇条書きの記号を除く) */
export function jotLines(md) {
  return String(md || '').split('\n').filter(function (l) { return l.trim() && !/^#\s/.test(l); })
    .map(function (l) { return l.trim().replace(/^[-*]\s+/, ''); });
}
/* 1日1枚の覚え書き(notes/d-YYYY-MM-DD.md)を新しい日付順に */
export function recentDailyNotes(notes, limit) {
  return (notes || []).map(function (n) { var m = /^notes\/d-(\d{4}-\d{2}-\d{2})\.md$/.exec(n.path); return m ? Object.assign({}, n, { date: m[1] }) : null; })
    .filter(Boolean).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; }).slice(0, limit);
}
