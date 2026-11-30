
/* ---------- カテゴリと重なりルール ---------- */
export function catMap(settings) { var m = {}; settings.cats.forEach(function (c) { m[c.id] = c; }); return m; }
export function rootOf(cm, id) { var c = cm[id]; if (!c) return cm.other || { id: 'other', rule: 'any', allow: [], color: '#BDB7B0', name: 'その他' }; return c.parent && cm[c.parent] ? cm[c.parent] : c; }
export function colorOf(cm, id) { var c = cm[id]; return c ? c.color : '#BDB7B0'; }
export function catName(cm, id) { var c = cm[id]; if (!c) return 'その他'; return c.name; }
export function okFrom(x, yId) { if (x.rule === 'any') return true; if (x.rule === 'none') return false; return (x.allow || []).indexOf(yId) !== -1; }
export function canOverlap(cm, aId, bId) {
  var a = rootOf(cm, aId), b = rootOf(cm, bId);
  if (a.rule === 'always' || b.rule === 'always') return true;
  return okFrom(a, b.id) && okFrom(b, a.id);
}
export function isBand(cm, id) { return rootOf(cm, id).rule === 'always'; }
export function inkFor(hex) {
  var h = hex.replace('#', ''); if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
  var r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255;
  var f = function (v) { return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  var L = 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  return L > 0.3 ? '#1C2230' : '#FFFFFF';
}
