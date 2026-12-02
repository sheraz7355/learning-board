// "Pick any colour…" under the Hex code box in every Excalidraw colour popover (stroke, background, canvas):
// it opens the computer's own colour picker (a colour square, hue slider and eyedropper) and types the colour
// into the hex box, so Excalidraw applies it exactly as if you had typed it.

const MARK = 'lbWheel';
const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;

/** "#rrggbb" for the native picker, from what the hex box holds ("fff", "1e1e1e", "transparent", …). */
export function toPickerHex(v: string): string {
  const h = v.trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{6}$/.test(h)) return `#${h}`;
  if (/^[0-9a-f]{3}$/.test(h)) return `#${h.split('').map((c) => c + c).join('')}`;
  return '#000000';
}

function addTo(row: HTMLElement) {
  const box = row.querySelector<HTMLInputElement>('input.color-picker-input');
  const parent = row.parentElement;
  if (!box || !parent || parent.dataset[MARK]) return;
  parent.dataset[MARK] = '1';
  const label = document.createElement('label');
  label.className = 'lb-wheel';
  label.title = 'Choose any colour on a colour square';
  const input = document.createElement('input');
  input.type = 'color';
  input.value = toPickerHex(box.value);
  const text = document.createElement('span');
  text.textContent = 'Pick any colour…';
  label.append(input, text);
  // Live while dragging in the picker: type the colour into Excalidraw's hex box.
  input.addEventListener('input', () => {
    const hex = input.value.replace(/^#/, '');
    setValue.call(box, hex);
    box.dispatchEvent(new Event('input', { bubbles: true }));
  });
  // Keep the swatch in step when a palette colour is clicked.
  label.addEventListener('pointerdown', () => { input.value = toPickerHex(box.value); });
  parent.append(label);
}

/** Watch for colour popovers and add the picker to each; returns a function that stops watching. */
export function installColorWheel(): () => void {
  const scan = (root: ParentNode) => root.querySelectorAll<HTMLElement>('.color-picker__input-label').forEach(addTo);
  scan(document);
  const obs = new MutationObserver((records) => {
    for (const r of records) for (const n of r.addedNodes) if (n instanceof HTMLElement) {
      if (n.matches('.color-picker__input-label')) addTo(n);
      else scan(n);
    }
  });
  obs.observe(document.body, { childList: true, subtree: true });
  return () => obs.disconnect();
}
