import { afterEach, describe, expect, it } from 'vitest';
import { isEditableTarget, nextIssueIndex, reviewShortcutStep } from './review-shortcuts';

type Modifiers = Partial<Record<'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'isComposing', boolean>>;
const keydown = (key: string, target: EventTarget | null, modifiers: Modifiers = {}) =>
  ({ key, target, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, isComposing: false, ...modifiers });

afterEach(() => { document.body.replaceChildren(); });

describe('review shortcuts', () => {
  it('maps J to the next issue and K to the previous one outside form fields', () => {
    const button = document.body.appendChild(document.createElement('button'));
    expect(reviewShortcutStep(keydown('j', document.body))).toBe(1);
    expect(reviewShortcutStep(keydown('k', button))).toBe(-1);
    expect(reviewShortcutStep(keydown('x', document.body))).toBeNull();
  });

  it.each(['input', 'textarea', 'select'])('ignores J and K while a %s has focus', (tag) => {
    const field = document.body.appendChild(document.createElement(tag));
    expect(reviewShortcutStep(keydown('j', field))).toBeNull();
    expect(reviewShortcutStep(keydown('k', field))).toBeNull();
  });

  it('ignores J and K inside contenteditable content, including nested elements', () => {
    const editor = document.body.appendChild(document.createElement('div'));
    editor.setAttribute('contenteditable', 'true');
    const inner = editor.appendChild(document.createElement('span'));
    expect(reviewShortcutStep(keydown('j', inner))).toBeNull();
    editor.setAttribute('contenteditable', '');
    expect(isEditableTarget(inner)).toBe(true);
    editor.setAttribute('contenteditable', 'false');
    expect(isEditableTarget(inner)).toBe(false);
  });

  it.each(['altKey', 'ctrlKey', 'metaKey', 'shiftKey', 'isComposing'] as const)('ignores J when %s is set', (modifier) => {
    expect(reviewShortcutStep(keydown('j', document.body, { [modifier]: true }))).toBeNull();
  });

  it('treats a missing or non-element target as not editable', () => {
    expect(isEditableTarget(null)).toBe(false);
    expect(isEditableTarget(window)).toBe(false);
  });

  it('wraps through issues and starts K from the last issue when nothing is selected', () => {
    expect(nextIssueIndex(-1, 1, 3)).toBe(0);
    expect(nextIssueIndex(-1, -1, 3)).toBe(2);
    expect(nextIssueIndex(1, 1, 3)).toBe(2);
    expect(nextIssueIndex(2, 1, 3)).toBe(0);
    expect(nextIssueIndex(0, -1, 3)).toBe(2);
  });
});
