/** Focus inside any of these means letter keys type text, so review shortcuts must not fire. */
const EDITABLE_SELECTOR = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';

export function isEditableTarget(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(EDITABLE_SELECTOR) !== null;
}

type ShortcutEvent = Pick<KeyboardEvent, 'key' | 'target' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'isComposing'>;

/** Returns 1 for J (next issue), -1 for K (previous issue), or null when the key press is not a review shortcut. */
export function reviewShortcutStep(event: ShortcutEvent): 1 | -1 | null {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.isComposing) return null;
  if (event.key !== 'j' && event.key !== 'k') return null;
  if (isEditableTarget(event.target)) return null;
  return event.key === 'j' ? 1 : -1;
}

/** Index of the next issue to select; with nothing selected, J starts at the first issue and K at the last. */
export function nextIssueIndex(current: number, step: 1 | -1, count: number): number {
  if (current < 0) return step === 1 ? 0 : count - 1;
  return (current + step + count) % count;
}
