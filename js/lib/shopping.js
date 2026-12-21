/* 買い物リスト:急ぎの印(item.urgent)がついていて、まだ買っていないものがあるときだけホームで知らせる */
export function urgentNames(sh) {
  return ((sh && sh.items) || []).filter(function (x) { return x && x.urgent && !x.done; }).map(function (x) { return x.name; });
}
export function shoppingHint(sh, works) {
  var n = urgentNames(sh);
  if (!n.length) return null;
  var list = n.slice(0, 3).join('・') + (n.length > 3 ? ' ほか' + (n.length - 3) + '件' : '');
  return (works ? '帰りに買い物があります' : '急ぎの買い物があります') + '(' + list + ')';
}
export function sortShopping(items) {
  return (items || []).map(function (x, i) { return { x: x, i: i }; })
    .sort(function (a, b) { return (b.x.urgent ? 1 : 0) - (a.x.urgent ? 1 : 0) || a.i - b.i; })
    .map(function (o) { return o.x; });
}

/* ---------- 繰り返し買うもの(なくなったら買う) ----------
 * 別の文書(staples)に { items: [{ id, name, cat }], cats: [{ id, name }] } で持つ。
 * 押すと買うもの(shopping.items)に { staple: id, cat } つきで入り、買ってチェックすると買うものからは消える(登録は残る) */
export var DEFAULT_SHOP_CATS = [{ id: 'food', name: '食料品' }, { id: 'daily', name: '日用品' }];
export function fillStaples(v) {
  v = v || {};
  return {
    items: Array.isArray(v.items) ? v.items.filter(function (x) { return x && x.id && x.name; }) : [],
    cats: Array.isArray(v.cats) && v.cats.length ? v.cats : JSON.parse(JSON.stringify(DEFAULT_SHOP_CATS))
  };
}
/* 買うものに入っていて、まだ買っていない登録品の id */
export function stapleIdsInList(sh) {
  return ((sh && sh.items) || []).filter(function (x) { return x && x.staple && !x.done; }).map(function (x) { return x.staple; });
}
/* 登録品を買うものに入れる(もう入っていれば何もしない)。sh は書きかえてよいコピー */
export function addStaple(sh, staple, newId, nowMs) {
  if (stapleIdsInList(sh).indexOf(staple.id) !== -1) return sh;
  sh.items.push({ id: newId, name: staple.name, memo: '', urgent: false, done: false, doneAt: null, createdAt: nowMs, staple: staple.id, cat: staple.cat || null });
  return sh;
}
/* チェック:登録品は買うものから消す。単発のものは今まで通り「買ったもの」に移す(もう一度押すと戻る) */
export function toggleBought(sh, id, nowMs) {
  var x = sh.items.filter(function (i) { return i.id === id; })[0];
  if (!x) return sh;
  if (x.staple && !x.done) { sh.items = sh.items.filter(function (i) { return i.id !== id; }); return sh; }
  x.done = !x.done; x.doneAt = x.done ? nowMs : null;
  return sh;
}
/* 絞り込み:'all' すべて / 'single' 単発(登録品でないもの) / それ以外はカテゴリの id */
export function passShopFilter(item, filter) {
  if (!filter || filter === 'all') return true;
  if (filter === 'single') return !item.staple;
  return item.cat === filter;
}
