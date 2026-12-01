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
