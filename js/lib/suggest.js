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

export function suggestFor(o) {
  var len = o.slot.end - o.slot.start, last = o.last || {}, turn = o.turn || 0;
  var rnd = mulberry32(hashSeed(o.seed));
  var fits = (o.wishes || []).filter(function (w) { return w && w.min <= len; });
  var A = fits.filter(function (w) { return w.phoneFree; }).map(fromWish);
  var B = fits.filter(function (w) { return !w.phoneFree; }).map(fromWish)
    .concat((o.books || []).map(function (b) { return Object.assign({}, b, { min: Math.min(b.min, len) }); }));
  A = order(A, last, rnd);
  B = order(B, last, rnd);
  var out = [];
  if (B.length) out.push(B[turn % B.length]);
  if (A.length) out.push(A[turn % A.length]);
  return out;
}
