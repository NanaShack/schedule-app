
/* ---------- 日付・時刻 ---------- */
export var DOW = ['日', '月', '火', '水', '木', '金', '土'];
export var HOLIDAYS = new Set([
  '2025-01-01','2025-01-13','2025-02-11','2025-02-23','2025-02-24','2025-03-20','2025-04-29','2025-05-03','2025-05-04','2025-05-05','2025-05-06','2025-07-21','2025-08-11','2025-09-15','2025-09-23','2025-10-13','2025-11-03','2025-11-23','2025-11-24',
  '2026-01-01','2026-01-12','2026-02-11','2026-02-23','2026-03-20','2026-04-29','2026-05-03','2026-05-04','2026-05-05','2026-05-06','2026-07-20','2026-08-11','2026-09-21','2026-09-22','2026-09-23','2026-10-12','2026-11-03','2026-11-23',
  '2027-01-01','2027-01-11','2027-02-11','2027-02-23','2027-03-21','2027-03-22','2027-04-29','2027-05-03','2027-05-04','2027-05-05','2027-07-19','2027-08-11','2027-09-20','2027-09-23','2027-10-11','2027-11-03','2027-11-23'
]);
export function pad(n) { return String(n).padStart(2, '0'); }
export function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
export function parse(s) { var a = s.split('-'); return new Date(+a[0], +a[1] - 1, +a[2]); }
export function addDays(s, n) { var d = parse(s); d.setDate(d.getDate() + n); return ymd(d); }
export function todayStr() { return ymd(new Date()); }
export function toMin(t) { if (!t) return null; var a = t.split(':'); return (+a[0]) * 60 + (+a[1]); }
export function hm(m) { m = Math.round(m); var mm = ((m % 1440) + 1440) % 1440; return Math.floor(mm / 60) + ':' + pad(mm % 60); }
export function hm2(m) { var mm = ((Math.round(m) % 1440) + 1440) % 1440; return pad(Math.floor(mm / 60)) + ':' + pad(mm % 60); }
export function dur(m) { m = Math.round(m); return Math.floor(m / 60) + 'h' + pad(m % 60) + 'm'; }
export function signed(m) { m = Math.round(m); if (m === 0) return '±0分'; var s = m > 0 ? '+' : '−'; var a = Math.abs(m); return s + (a >= 60 ? Math.floor(a / 60) + '時間' + (a % 60 ? (a % 60) + '分' : '') : a + '分'); }
export function isHoliday(s) { var d = parse(s).getDay(); return d === 0 || d === 6 || HOLIDAYS.has(s); }
export function isNatHoliday(s) { return HOLIDAYS.has(s); }
export function jpDate(s, withDow) { var d = parse(s); return (d.getMonth() + 1) + '月' + d.getDate() + '日' + (withDow === false ? '' : '（' + DOW[d.getDay()] + '）'); }
export function nowMin() { var d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
export function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
export function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
