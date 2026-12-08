export function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k === 'value' || k === 'checked') e[k] = v;
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c);
  return e;
}

export function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  const x = [...b].map((n) => n.toString(16).padStart(2, '0')).join('');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}

// Pinz symbol: a tilted pin with a pencil tip that draws a stroke (fixed string, no user input).
// The same drawing is in site/img/pinz-icon.svg.
export const pinIcon = (n = 20) => {
  const e = document.createElement('span');
  e.innerHTML = `<svg viewBox="0 0 24 24" width="${n}" height="${n}" aria-hidden="true" focusable="false"><g fill="currentColor"><path fill-rule="evenodd" transform="translate(10.8 20.6) rotate(20) scale(.86) translate(-12 -22)" d="M6.1 12.77A7 7 0 1 1 17.9 12.77L15.32 16.8H8.68zM12 6.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM9.64 18.3h4.72L12 22z"/><rect x="2.5" y="19.8" width="9.5" height="2.2" rx="1.1"/></g></svg>`;
  return e;
};
