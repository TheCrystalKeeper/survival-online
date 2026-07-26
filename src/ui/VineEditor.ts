import { CONFIG } from '../config';

export interface VineEditorApi {
  setVisible(visible: boolean): void;
  getColor(): string;
  getWidth(): number;
  setStatus(msg: string): void;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function mountVineEditor(root: HTMLElement): VineEditorApi {
  const panel = el('div', 'vine-editor hidden');
  panel.id = 'vine-editor';

  panel.append(el('div', 'hb-title', 'Vine Brush'));
  panel.append(
    el(
      'div',
      'hb-status',
      'Click 4 points: start → ctrl1 → ctrl2 → end. Esc cancel. RMB delete.',
    ),
  );

  const colorRow = el('div', 'hb-row');
  colorRow.append(el('label', 'hb-label', 'color'));
  const colorInput = el('input') as HTMLInputElement;
  colorInput.type = 'color';
  colorInput.value = CONFIG.defaultVineColor;
  colorInput.className = 'vine-color';
  colorRow.append(colorInput);
  const colorHex = el('span', 'hb-val', CONFIG.defaultVineColor);
  colorInput.addEventListener('input', () => {
    colorHex.textContent = colorInput.value;
  });
  colorRow.append(colorHex);
  panel.append(colorRow);

  const widthRow = el('div', 'hb-row');
  widthRow.append(el('label', 'hb-label', 'width'));
  const widthInput = el('input', 'hb-slider') as HTMLInputElement;
  widthInput.type = 'range';
  widthInput.min = '1';
  widthInput.max = '14';
  widthInput.step = '0.5';
  widthInput.value = String(CONFIG.defaultVineWidth);
  const widthVal = el('span', 'hb-val', CONFIG.defaultVineWidth.toFixed(1));
  widthInput.addEventListener('input', () => {
    widthVal.textContent = Number(widthInput.value).toFixed(1);
  });
  widthRow.append(widthInput, widthVal);
  panel.append(widthRow);

  const presets = el('div', 'hb-actions');
  const greens = [
    ['#2a392d', 'Deep'],
    ['#3a5c32', 'Moss'],
    ['#4e7a3e', 'Leaf'],
    ['#6b4a2e', 'Brown'],
    ['#1e3d28', 'Shade'],
  ] as const;
  for (const [hex, label] of greens) {
    const btn = el('button', 'hb-btn', label);
    btn.type = 'button';
    btn.addEventListener('click', () => {
      colorInput.value = hex;
      colorHex.textContent = hex;
    });
    presets.append(btn);
  }
  panel.append(presets);

  const status = el('div', 'hb-status', '');
  status.id = 'vine-status';
  panel.append(status);

  root.append(panel);

  return {
    setVisible(visible: boolean) {
      panel.classList.toggle('hidden', !visible);
    },
    getColor: () => colorInput.value,
    getWidth: () => Number(widthInput.value),
    setStatus(msg: string) {
      status.textContent = msg;
    },
  };
}
