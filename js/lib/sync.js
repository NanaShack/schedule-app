/* 保存するとき、変わった項目だけを取り出す。
 * まるごと上書きすると、ほかの端末で変えた別の項目まで古い内容に戻してしまうため。
 * 戻り値: { fields: 変わった項目名, data: 新しい値, removed: なくなった項目名 } */
export function changedFields(base, next) {
  var b = JSON.parse(JSON.stringify(base || {})), n = JSON.parse(JSON.stringify(next || {}));
  var data = {}, removed = [];
  Object.keys(n).forEach(function (k) { if (!(k in b) || JSON.stringify(b[k]) !== JSON.stringify(n[k])) data[k] = n[k]; });
  Object.keys(b).forEach(function (k) { if (!(k in n)) removed.push(k); });
  return { fields: Object.keys(data).concat(removed), data: data, removed: removed };
}
