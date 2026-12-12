import { h } from './dom.js';
import { flagUrl } from './fields.js';
import { STATUS_CLASS } from './format.js';

export const statusBadge = (s) => h('span', { class: `badge ${STATUS_CLASS[s] || ''}` }, s);
export const countryCell = (c) => h('span', { class: 'country-cell' },
  c ? h('img', { class: 'flag sm', src: flagUrl(c), alt: '', width: 20, height: 15 }) : null, c);
