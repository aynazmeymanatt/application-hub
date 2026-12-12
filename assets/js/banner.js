import { h } from './dom.js';

/** Banner at the top of a page/dialog. show(kind, title, items) - items: [{ name, label, message }]. */
export function createBanner(el, onItemClick = () => {}) {
  const hide = () => { el.hidden = true; el.replaceChildren(); };
  function show(kind, title, items = []) {
    el.className = `banner ${kind}`;
    el.replaceChildren(
      h('div', { class: 'banner-head' }, h('strong', {}, title), h('button', { type: 'button', onclick: hide }, 'Dismiss')),
      items.length ? h('ul', {}, items.map(({ name, label, message }) =>
        h('li', {}, h('a', { href: `#f-${name}`, onclick: (e) => { e.preventDefault(); onItemClick(name); } }, `${label}: ${message}`)))) : null,
    );
    el.hidden = false;
  }
  return { show, hide };
}
