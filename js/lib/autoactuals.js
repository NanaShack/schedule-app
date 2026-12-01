/* 仕事と通勤は、予定の終わりの時刻を過ぎたら予定どおりの時間で実績に入れる。
 * id は予定ごとに決まった名前(auto-<key>)なので、2台で同時に入れても重ならない。
 * 自分で直した実績(同じ link)があればそのまま。消した日は day.autoOff に覚えて入れ直さない */
import { hm2 } from './date.js';
import { planItems } from './plan.js';

export var AUTO_KEYS = ['work', 'c:go', 'c:back'];

/* now: その日の分(分)。過去の日は null(全部終わっている) */
export function applyAutoActuals(settings, day, now) {
  var d = JSON.parse(JSON.stringify(day));
  d.actuals = d.actuals || [];
  var off = Array.isArray(d.autoOff) ? d.autoOff : [];
  planItems(settings, d).forEach(function (it) {
    if (AUTO_KEYS.indexOf(it.key) === -1) return;
    if (now != null && it.end > now) return;
    if (off.indexOf(it.key) !== -1) return;
    if (d.actuals.some(function (a) { return a.link === it.key; })) return;
    d.actuals.push({ id: 'auto-' + it.key, link: it.key, title: it.title, cat: it.cat, start: hm2(it.start), end: hm2(it.end), auto: true });
  });
  return d;
}
