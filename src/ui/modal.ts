// Modal sheets: confirm, text prompt, generic custom content. One at a time, focus-trapped loosely, Escape closes.
import { $, btn, clear, h, type Child } from './dom.ts';

let closeCurrent: (() => void) | null = null;

export function closeModal() {
  closeCurrent?.();
}

export function isModalOpen() {
  return closeCurrent !== null;
}

/** Show a sheet. `build` gets a `close` function; the returned promise resolves when the sheet closes. */
export function sheet(build: (close: () => void) => Child, opts: { dismissable?: boolean; label?: string } = {}): Promise<void> {
  closeModal();
  const root = $('#modals');
  return new Promise((resolve) => {
    const panel = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': opts.label ?? 'Dialog' });
    const backdrop = h('div', { class: 'backdrop' }, panel);
    const close = () => {
      if (closeCurrent !== close) return;
      closeCurrent = null;
      document.removeEventListener('keydown', onKey);
      backdrop.classList.add('out');
      setTimeout(() => backdrop.remove(), 180);
      resolve();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && opts.dismissable !== false) close();
    };
    closeCurrent = close;
    const content = build(close);
    if (content) panel.append(...(Array.isArray(content) ? (content.flat(9) as Node[]).filter(Boolean) : [content as Node]));
    backdrop.addEventListener('pointerdown', (e) => {
      if (e.target === backdrop && opts.dismissable !== false && !panel.classList.contains('arming')) close();
    });
    document.addEventListener('keydown', onKey);
    root.append(backdrop);
    // Ignore taps for a moment: the second half of a double tap must not hit the sheet's buttons.
    panel.classList.add('arming');
    setTimeout(() => panel.classList.remove('arming'), 380);
    const first = panel.querySelector<HTMLElement>('input, textarea, button');
    if (first && first.tagName !== 'BUTTON') setTimeout(() => first.focus(), 60);
  });
}

export function confirm(title: string, body: string, yes = 'Yes', no = 'Cancel', danger = false): Promise<boolean> {
  let answer = false;
  return sheet(
    (close) => [
      h('h2', { class: 'sheet-title' }, title),
      body ? h('p', { class: 'sheet-body' }, body) : null,
      h(
        'div',
        { class: 'sheet-actions' },
        btn(no, close, 'btn ghost'),
        btn(
          yes,
          () => {
            answer = true;
            close();
          },
          danger ? 'btn danger' : 'btn primary',
        ),
      ),
    ],
    { label: title },
  ).then(() => answer);
}

export interface Field {
  label: string;
  value?: string;
  max: number;
  placeholder?: string;
}

/** Text prompt with one or more fields. Resolves to the values, or null when cancelled. */
export function prompt(
  title: string,
  fields: Field[],
  ok = 'Save',
  validate?: (vals: string[]) => string | null,
  extra?: Child,
): Promise<string[] | null> {
  let result: string[] | null = null;
  return sheet(
    (close) => {
      const inputs = fields.map((f) =>
        h('input', {
          type: 'text',
          class: 'field',
          // Typed text is cut to f.max letters (graphemes) on save; UTF-16 maxlength would cut emoji at half.
          maxlength: String(f.max * 4),
          value: f.value ?? '',
          placeholder: f.placeholder ?? '',
          autocomplete: 'off',
          autocapitalize: 'sentences',
          spellcheck: 'false',
          enterkeyhint: 'done',
          'aria-label': f.label,
        }),
      );
      const err = h('p', { class: 'sheet-error', role: 'alert' });
      const submit = () => {
        const vals = inputs.map((i) => i.value);
        const problem = validate?.(vals) ?? null;
        if (problem) {
          clear(err);
          err.append(problem);
          return;
        }
        result = vals;
        close();
      };
      inputs.forEach((i, k) =>
        i.addEventListener('keydown', (e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          if (k < inputs.length - 1) inputs[k + 1].focus();
          else submit();
        }),
      );
      return [
        h('h2', { class: 'sheet-title' }, title),
        ...fields.map((f, k) => h('label', { class: 'field-label' }, h('span', null, f.label), inputs[k])),
        extra ?? null,
        err,
        h('div', { class: 'sheet-actions' }, btn('Cancel', close, 'btn ghost'), btn(ok, submit, 'btn primary')),
      ];
    },
    { label: title },
  ).then(() => result);
}

let toastTimer = 0;
export function toast(msg: string) {
  const root = $('#toast');
  clear(root);
  root.append(h('div', { class: 'toast', role: 'status' }, msg));
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => clear(root), 2400);
}
