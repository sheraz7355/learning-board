import { describe, expect, it } from 'vitest';

// colorWheel touches HTMLInputElement at load, so test its hex helper with a minimal stand-in.
(globalThis as { HTMLInputElement?: unknown }).HTMLInputElement ??= class { set value(_v: string) { /* stub */ } };

describe('colour wheel', () => {
  it('turns whatever the hex box holds into a colour the picker accepts', async () => {
    const { toPickerHex } = await import('./colorWheel');
    expect(toPickerHex('1E1E1E')).toBe('#1e1e1e');
    expect(toPickerHex('#fed145')).toBe('#fed145');
    expect(toPickerHex('fff')).toBe('#ffffff');
    expect(toPickerHex('transparent')).toBe('#000000');
  });
});
