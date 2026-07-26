import {
  getHitboxPreset,
  hitboxesToJson,
  loadHitboxPresets,
  resetHitboxPreset,
  saveHitboxPresets,
  setHitboxCircle,
  type HitCircleDef,
} from '../data/hitboxes';
import type { ObjectTypeId } from '../data/objectTypes';
import { OBJECT_TYPE_ORDER, getObjectType } from '../data/objectTypes';

export interface HitboxEditorApi {
  syncFromPreset(type: ObjectTypeId): void;
  setVisible(visible: boolean): void;
  getEditingType(): ObjectTypeId;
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

function sliderRow(
  label: string,
  min: number,
  max: number,
  step: number,
  value: number,
  onInput: (v: number) => void,
): { row: HTMLElement; input: HTMLInputElement; valueEl: HTMLElement } {
  const row = el('div', 'hb-row');
  const lab = el('label', 'hb-label', label);
  const input = el('input', 'hb-slider') as HTMLInputElement;
  input.type = 'range';
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(value);
  const valueEl = el('span', 'hb-val', value.toFixed(1));
  input.addEventListener('input', () => {
    const v = Number(input.value);
    valueEl.textContent = v.toFixed(1);
    onInput(v);
  });
  row.append(lab, input, valueEl);
  return { row, input, valueEl };
}

export function mountHitboxEditor(
  root: HTMLElement,
  onChange: () => void,
): HitboxEditorApi {
  loadHitboxPresets();

  let editingType: ObjectTypeId = 'tree';
  const panel = el('div', 'hitbox-editor hidden');
  panel.id = 'hitbox-editor';

  const title = el('div', 'hb-title', 'Hitbox Presets');
  const typeRow = el('div', 'hb-types');
  const typeButtons = new Map<ObjectTypeId, HTMLButtonElement>();

  const fields: {
    circle: 0 | 1;
    key: keyof HitCircleDef;
    input: HTMLInputElement;
    valueEl: HTMLElement;
  }[] = [];

  const circleBlocks: HTMLElement[] = [];

  for (const id of OBJECT_TYPE_ORDER) {
    const btn = el('button', 'hb-type-btn', getObjectType(id).label);
    btn.type = 'button';
    btn.addEventListener('click', () => {
      editingType = id;
      syncFromPreset(id);
      onChange();
    });
    typeButtons.set(id, btn);
    typeRow.append(btn);
  }

  for (const circle of [0, 1] as const) {
    const block = el('div', 'hb-circle');
    block.append(el('div', 'hb-circle-title', `Circle ${circle + 1}`));
    for (const key of ['ox', 'oy', 'radius'] as const) {
      const range =
        key === 'radius'
          ? { min: 2, max: 60, step: 0.5 }
          : { min: -50, max: 50, step: 0.5 };
      const { row, input, valueEl } = sliderRow(
        key,
        range.min,
        range.max,
        range.step,
        0,
        (v) => {
          setHitboxCircle(editingType, circle, { [key]: v });
          onChange();
        },
      );
      fields.push({ circle, key, input, valueEl });
      block.append(row);
    }
    circleBlocks.push(block);
  }

  const actions = el('div', 'hb-actions');
  const saveBtn = el('button', 'hb-btn', 'Save');
  saveBtn.type = 'button';
  saveBtn.addEventListener('click', () => {
    saveHitboxPresets();
    status.textContent = 'Saved to localStorage';
  });
  const resetBtn = el('button', 'hb-btn', 'Reset type');
  resetBtn.type = 'button';
  resetBtn.addEventListener('click', () => {
    resetHitboxPreset(editingType);
    syncFromPreset(editingType);
    onChange();
    status.textContent = `Reset ${editingType}`;
  });
  const copyBtn = el('button', 'hb-btn', 'Copy JSON');
  copyBtn.type = 'button';
  copyBtn.addEventListener('click', async () => {
    const json = hitboxesToJson(editingType);
    try {
      await navigator.clipboard.writeText(json);
      status.textContent = 'Copied preset JSON';
    } catch {
      status.textContent = json;
    }
  });
  actions.append(saveBtn, resetBtn, copyBtn);
  const status = el('div', 'hb-status', 'H toggles this panel · edit live');

  panel.append(title, typeRow, ...circleBlocks, actions, status);
  root.append(panel);

  function syncFromPreset(type: ObjectTypeId): void {
    editingType = type;
    const [a, b] = getHitboxPreset(type);
    const boxes = [a, b];
    for (const f of fields) {
      const v = boxes[f.circle][f.key];
      f.input.value = String(v);
      f.valueEl.textContent = v.toFixed(1);
    }
    for (const [id, btn] of typeButtons) {
      btn.classList.toggle('active', id === type);
    }
  }

  syncFromPreset('tree');

  return {
    syncFromPreset,
    setVisible(visible: boolean) {
      panel.classList.toggle('hidden', !visible);
    },
    getEditingType: () => editingType,
  };
}
