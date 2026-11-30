/* 空き時間の誘い(ルールだけで選ぶ。乱数は seed から作るので、描画のたびに変わらない) */

function hashSeed(str) { // FNV-1a
  var h = 2166136261;
  str = String(str == null ? '' : str);
  for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry32(a) {
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    var t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function wishText(w) { return w.prompt ? w.prompt : w.name + 'を' + w.min + '分やりませんか'; }
export function catOfKind(kind) { return kind === 'study' || kind === 'read' ? 'study' : 'other'; }

function fromWish(w) {
  return { key: 'w:' + w.id, text: wishText(w), min: w.min, cat: catOfKind(w.kind), wishId: w.id };
}

// last が古い順(一度も無いものが先)。同じなら seed の乱数で混ぜる
function order(list, last, rnd) {
  var tagged = list.map(function (x) { return { x: x, r: rnd() }; });
  tagged.sort(function (a, b) {
    var la = last[a.x.key] || '', lb = last[b.x.key] || '';
    if (la !== lb) return la < lb ? -1 : 1;
    return a.r - b.r;
  });
  return tagged.map(function (t) { return t.x; });
}

/* 空き時間に合う候補を2つの列に分けて並べる(A=スマホを置く系、B=それ以外と本)。最近やっていないものが先 */
function lists(o) {
  var len = o.slot.end - o.slot.start, last = o.last || {};
  var rnd = mulberry32(hashSeed(o.seed));
  var fits = (o.wishes || []).filter(function (w) { return w && w.min <= len; });
  var A = fits.filter(function (w) { return w.phoneFree; }).map(fromWish);
  var B = fits.filter(function (w) { return !w.phoneFree; }).map(fromWish)
    .concat((o.books || []).map(function (b) { return Object.assign({}, b, { min: Math.min(b.min, len) }); }));
  return { A: order(A, last, rnd), B: order(B, last, rnd) };
}
export function suggestFor(o) {
  var l = lists(o), turn = o.turn || 0, out = [];
  if (l.B.length) out.push(l.B[turn % l.B.length]);
  if (l.A.length) out.push(l.A[turn % l.A.length]);
  return out;
}

/* まとまった空き時間(60分以上)のうち一番長いもの。なければ null */
export var BIG_SLOT_MIN = 60;
export function bigSlot(slots) {
  var best = null;
  (slots || []).forEach(function (s) { var len = s.end - s.start; if (len >= BIG_SLOT_MIN && (!best || len > best.end - best.start)) best = Object.assign({}, s); });
  return best;
}

/* 1日1つだけ出す誘い。勉強などとスマホを置く系を交互に並べ、「ほかの」(turn)で順に替わる */
export function pickOne(o) {
  var l = lists(o), list = [], ex = o.exclude || [];
  for (var i = 0; i < Math.max(l.A.length, l.B.length); i++) { if (l.B[i]) list.push(l.B[i]); if (l.A[i]) list.push(l.A[i]); }
  list = list.filter(function (sg) { return ex.indexOf(sg.key) === -1; }); /* 今日もう選んだものは出さない */
  return list.length ? list[(o.turn || 0) % list.length] : null;
}

/* 今日「やる」にしたおすすめ(時間なしのToDo)の分を空き時間から引く。まだ60分以上残っていれば次のおすすめを出す */
export function remainingSlot(big, tasks) {
  if (!big) return null;
  var used = (tasks || []).filter(function (t) { return t && (t.wish || t.book) && !t.start; })
    .reduce(function (a, t) { return a + (+t.min || 30); }, 0);
  var r = { start: big.start + used, end: big.end };
  return r.end - r.start >= BIG_SLOT_MIN ? r : null;
}
/* 今日もう選んだおすすめの key(w:<id> / b:<id>) */
export function takenKeys(tasks) {
  return (tasks || []).filter(function (t) { return t && (t.wish || t.book); }).map(function (t) { return t.wish ? 'w:' + t.wish : 'b:' + t.book; });
}
