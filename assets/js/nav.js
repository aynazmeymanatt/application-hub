import { requireAuth, signOut } from './auth.js';
import { h, fill } from './dom.js';

const ITEMS = [
  ['home', 'Home', 'index.html'],
  ['applications', 'Applications', 'pages/applications.html'],
  ['add', 'Add opportunity', 'pages/add-opportunity.html'],
  ['results', 'Results', 'pages/results.html'],
  ['import', 'Import CSV', 'pages/import.html'],
];
const ROOT = new URL('../../', import.meta.url);

/** Checks login, draws the top bar into <header id="topbar">. Returns the session (or null). */
export async function initTopbar(active) {
  const session = await requireAuth();
  if (!session) return null;
  const header = document.getElementById('topbar');
  header.className = 'topbar';
  fill(header, 
    h('span', { class: 'brand' }, 'Application Hub'),
    h('nav', { 'aria-label': 'Main' }, ITEMS.map(([id, label, path]) =>
      h('a', { href: new URL(path, ROOT).href, 'aria-current': id === active ? 'page' : null }, label))),
    h('div', { class: 'who' }, h('span', {}, session.user.email), h('button', { type: 'button', onclick: signOut }, 'Sign out')),
  );
  return session;
}
