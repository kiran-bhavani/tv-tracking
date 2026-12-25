const HIDDEN_KEY = 'bingepulse-hidden-comments';

export function getHiddenCommentIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(HIDDEN_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function hideCommentLocally(commentId: string) {
  const next = Array.from(new Set([...getHiddenCommentIds(), commentId])).slice(-500);
  localStorage.setItem(HIDDEN_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent('bp:comments-hidden'));
}

export function isCommentHidden(commentId: string, hiddenIds: string[] = getHiddenCommentIds()) {
  return hiddenIds.includes(commentId);
}
