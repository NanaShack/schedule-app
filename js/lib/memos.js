/* 物忘れ防止のメモ。別の文書(memos)に { items: [{ id, text, pinned, done, createdAt, doneAt }] } で持つ */
export function fillMemos(v) { v = v || {}; return { items: Array.isArray(v.items) ? v.items.filter(function (x) { return x && x.id; }) : [] }; }
/* 表示する順:固定したもの → 新しいもの。完了にしたものは出さない */
export function visibleMemos(m) {
  return fillMemos(m).items.filter(function (x) { return !x.done; }).sort(function (a, b) {
    return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.pinnedAt || 0) - (a.pinnedAt || 0) || (b.createdAt || 0) - (a.createdAt || 0);
  });
}
export function doneMemos(m) { return fillMemos(m).items.filter(function (x) { return x.done; }).sort(function (a, b) { return (b.doneAt || 0) - (a.doneAt || 0); }); }
