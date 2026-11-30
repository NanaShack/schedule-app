/* 体重・歩数の「今日まだ」判定と、保存しない仮のToDo */
function hasSteps(day) { return !!day && typeof day.steps === 'number'; }
function hasWeight(okikae) { return !!okikae && typeof okikae.weight === 'number' && isFinite(okikae.weight); }

export function missingRecords(o) {
  var out = [];
  if (o.okikae && !hasWeight(o.okikae)) out.push('体重');
  if (!hasSteps(o.day)) out.push('歩数');
  return out;
}

export function autoTodos(settings, o) {
  var at = (settings && settings.autoTodos) || {}, out = [];
  if (at.weight && o.okikae) out.push({ id: 'auto:weight', title: '体重をはかる', done: hasWeight(o.okikae), auto: true });
  if (at.steps) out.push({ id: 'auto:steps', title: '歩数を入れる', done: hasSteps(o.day), auto: true });
  return out;
}

/* 今日の日付のものだけ使う(日付またぎで古い値を今日として扱わない) */
export function okikaeFor(okikae, date) { return okikae && okikae.date === date ? okikae : null; }
