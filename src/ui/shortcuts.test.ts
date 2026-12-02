import { describe, expect, it } from 'vitest';
import { actionFor, assign, comboFromEvent, DEFAULT_BINDINGS, formatCombo, hasModifier, reserved } from './shortcuts';

const ev = (code: string, mods: Partial<Record<'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey', boolean>> = {}) =>
  ({ code, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...mods });

describe('shortcuts', () => {
  it('opens boards and lessons with Shift+Tab by default', () => {
    expect(actionFor(DEFAULT_BINDINGS, comboFromEvent(ev('Tab', { shiftKey: true }))!)).toBe('boards');
  });

  it('reads key presses as combos, ignoring modifier keys on their own', () => {
    expect(comboFromEvent(ev('KeyB', { altKey: true }))).toBe('Alt+KeyB');
    expect(comboFromEvent(ev('KeyK', { shiftKey: true, metaKey: true, ctrlKey: true }))).toBe('Ctrl+Meta+Shift+KeyK');
    expect(comboFromEvent(ev('ShiftLeft', { shiftKey: true }))).toBeNull();
    expect(comboFromEvent(ev('AltRight', { altKey: true }))).toBeNull();
  });

  it('shows combos the way each computer writes them', () => {
    expect(formatCombo('Alt+KeyB', true)).toBe('⌥B');
    expect(formatCombo('Shift+Tab', true)).toBe('⇧Tab');
    expect(formatCombo('Alt+KeyB', false)).toBe('Alt+B');
    expect(formatCombo('Ctrl+Shift+Digit3', false)).toBe('Ctrl+Shift+3');
    expect(formatCombo('', true)).toBe('');
  });

  it('moves a combo off the action that had it', () => {
    const { next, took } = assign(DEFAULT_BINDINGS, 'tidy', 'Alt+KeyB');
    expect(next.tidy).toBe('Alt+KeyB');
    expect(took).toBeNull(); // Alt+B is free now that boards is Shift+Tab
    const again = assign(next, 'play', 'Alt+KeyB');
    expect(again.took).toBe('tidy');
    expect(again.next.tidy).toBe('');
    expect(actionFor(again.next, 'Alt+KeyB')).toBe('play');
  });

  it('keeps keys the board needs', () => {
    expect(reserved('KeyC')).not.toBeNull();
    expect(reserved('Slash')).not.toBeNull();
    expect(reserved('Tab')).not.toBeNull();
    expect(reserved('Meta+KeyZ')).not.toBeNull();
    expect(reserved('Shift+Tab')).toBeNull();
    expect(reserved('Alt+KeyC')).toBeNull();
  });

  it('knows which combos have Alt, Ctrl or ⌘', () => {
    expect(hasModifier('Alt+KeyB')).toBe(true);
    expect(hasModifier('Shift+Tab')).toBe(false);
    expect(hasModifier('KeyG')).toBe(false);
  });
});
