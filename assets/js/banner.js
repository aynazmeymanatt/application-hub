import { h, fill } from './dom.js';

/** Banner at the top of a page/dialog. show(kind, title, items) - items: [{ name, label, message }]. */
export function createBanner(el, onItemClick = () => {}) {
  const hide = () => { el.hidden = true; fill(el, ); };
  function show(kind, title, items = [], action = null) {
    el.className = `banner ${kind}`;
    fill(el, 
      h('div', { class: 'banner-head' }, h('strong', {}, title), h('span', { class: 'banner-actions' }, action ? h('button', { type: 'button', onclick: action.onClick }, action.label) : null, h('button', { type: 'button', onclick: hide }, 'Close'))),
      items.length ? h('ul', {}, items.map(({ name, label, message }) =>
        h('li', {}, h('a', { href: `#f-${name}`, onclick: (e) => { e.preventDefault(); onItemClick(name); } }, `${label}: ${message}`)))) : null,
    );
    el.hidden = false;
  }
  return { show, hide };
}
