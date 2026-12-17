// Tiny DOM builder. Strings always become text nodes, so player-typed text can never become markup.
// There is deliberately no way to set innerHTML or a style attribute through it (CSP forbids inline styles).

export type Child = Node | string | number | null | undefined | false | Child[];

type Handler = (e: Event) => void;
export interface Props {
  class?: string;
  style?: Record<string, string>;
  on?: Partial<Record<keyof HTMLElementEventMap, Handler>>;
  data?: Record<string, string>;
  [attr: string]: unknown;
}

function append(el: Element, kids: Child[]) {
  for (const k of kids) {
    if (k === null || k === undefined || k === false) continue;
    if (Array.isArray(k)) append(el, k);
    else if (k instanceof Node) el.appendChild(k);
    else el.appendChild(document.createTextNode(String(k)));
  }
}

function apply(el: Element, props: Props | null | undefined) {
  if (!props) return;
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.setAttribute('class', String(v));
    else if (k === 'style') {
      const st = (el as HTMLElement).style;
      for (const [sk, sv] of Object.entries(v as Record<string, string>)) {
        if (sk.startsWith('--')) st.setProperty(sk, sv);
        else (st as unknown as Record<string, string>)[sk] = sv;
      }
    }
    else if (k === 'on') for (const [ev, fn] of Object.entries(v as Record<string, Handler>)) el.addEventListener(ev, fn);
    else if (k === 'data') for (const [dk, dv] of Object.entries(v as Record<string, string>)) (el as HTMLElement).dataset[dk] = dv;
    else if (/^on/i.test(k) || /^(innerhtml|outerhtml|srcdoc|href|src|xlink:href|action|formaction)$/i.test(k)) throw new Error(`dom: refusing ${k}`);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, String(v));
  }
}

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Props | null, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  apply(el, props);
  append(el, kids);
  return el;
}

const SVGNS = 'http://www.w3.org/2000/svg';
export function s<K extends keyof SVGElementTagNameMap>(tag: K, props?: Props | null, ...kids: Child[]): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVGNS, tag);
  apply(el, props);
  append(el, kids);
  return el;
}

/** Append children, skipping null/false. */
export function put(el: Element, ...kids: Child[]) {
  append(el, kids);
}

export function clear(el: Element) {
  while (el.firstChild) el.removeChild(el.firstChild);
}

export function $(sel: string, root: ParentNode = document): HTMLElement {
  const el = root.querySelector<HTMLElement>(sel);
  if (!el) throw new Error(`missing ${sel}`);
  return el;
}

/** Button with a press sound/haptic hook installed by the app. */
export let onPress: () => void = () => {};
export function setPressHook(f: () => void) {
  onPress = f;
}

export function btn(label: Child, action: () => void, cls = 'btn', extra: Props = {}): HTMLButtonElement {
  return h(
    'button',
    {
      type: 'button',
      class: cls,
      ...extra,
      on: {
        click: () => {
          onPress();
          action();
        },
      },
    },
    label,
  );
}

export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
