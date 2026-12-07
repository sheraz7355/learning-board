// How big neat text should be when handwriting turns into text.
// The writing's height runs from the top of its tallest letter to the bottom of its lowest one, so the size
// depends on which letters it has. Measured on Excalifont at size 100: tall letters (b d f h k l t) reach 80,
// capitals and digits 65, small letters 42; tails (g j p q y) hang 37.5 below the line, other letters about 7.

export type TextSize = 'small' | 'medium' | 'same';
export const TEXT_SIZES: { id: TextSize; name: string; scale: number }[] = [
  { id: 'small', name: 'Smaller than my writing', scale: 0.6 },
  { id: 'medium', name: 'A little smaller', scale: 0.8 },
  { id: 'same', name: 'Same as my writing', scale: 1 },
];
export const scaleOf = (id: string | null | undefined) => TEXT_SIZES.find((s) => s.id === id)?.scale ?? TEXT_SIZES[0].scale;

/** The font size whose letters stand as tall as handwriting `height` units tall, times `scale`. */
export function fontSizeForWriting(text: string, height: number, scale = 1): number {
  const top = /[bdfhklt]/.test(text) ? 0.8 : /[A-Z0-9]/.test(text) ? 0.65 : 0.42;
  const bottom = /[gjpqy]/.test(text) ? 0.375 : 0.07;
  return Math.max(12, Math.min(160, Math.round((height / (top + bottom)) * scale)));
}
