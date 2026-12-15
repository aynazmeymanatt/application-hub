import { h, fill } from './dom.js';
import { GROUPS, isMonthly, groupCounts } from './results-chart-model.js';

const COLORS = ['#168181', '#6876d5', '#cc8235', '#bc5b90', '#498dc4', '#719c45', '#b95b59', '#8272aa'];
function svg(tag, attributes = {}, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  node.append(...children);
  return node;
}

export function initResultsChart(host) {
  let rows = [], loading = true, failed = false;
  const grouping = h('select', {id: 'chart-group'}, GROUPS.map(([value, label]) => h('option', {value}, label)));
  const type = h('select', {id: 'chart-type'},
    h('option', {value: 'bar'}, 'Bar'), h('option', {value: 'donut'}, 'Donut'),
    h('option', {value: 'line', disabled: true}, 'Line (monthly views)'));
  const title = h('h2', {id: 'chart-title'}, 'Count by country');
  const subtitle = h('p', {class: 'hint', id: 'chart-subtitle'});
  const plot = h('div', {id: 'results-chart', class: 'results-chart', 'aria-live': 'polite'});
  const data = h('div', {class: 'chart-data table-wrap'});
  const details = h('details', {class: 'chart-data-details'}, h('summary', {}, 'View chart values'), data);
  fill(host, h('div', {class: 'chart-header'}, h('div', {}, title, subtitle),
    h('div', {class: 'chart-controls'},
      h('div', {class: 'field'}, h('label', {for: 'chart-group'}, 'Group by'), grouping),
      h('div', {class: 'field'}, h('label', {for: 'chart-type'}, 'Chart type'), type))), plot, details);

  function render() {
    const key = grouping.value;
    type.querySelector('option[value="line"]').disabled = !isMonthly(key);
    if (type.value === 'line' && !isMonthly(key)) type.value = 'bar';
    title.textContent = `Count by ${GROUPS.find(([value]) => value === key)[1].toLowerCase()}`;
    host.setAttribute('aria-busy', String(loading));
    if (loading) {
      subtitle.textContent = 'Updating chart for the current slicers…';
      fill(plot, h('p', {class: 'hint'}, 'Loading chart…')); fill(data); details.hidden = true;
      return;
    }
    if (failed) {
      subtitle.textContent = 'Chart unavailable';
      fill(plot, h('p', {class: 'hint'}, 'Data could not be loaded. Use Try again below.'));
      fill(data); details.hidden = true;
      return;
    }
    const buckets = groupCounts(rows, key);
    subtitle.textContent = `${rows.length.toLocaleString()} matching records · all pages · each record counted once`;
    if (key === 'application_month') subtitle.append(' · missing application dates appear as Not specified');
    details.hidden = !rows.length;
    fill(data, h('table', {'aria-label': 'Chart values'},
      h('thead', {}, h('tr', {}, h('th', {scope: 'col'}, 'Group'), h('th', {scope: 'col'}, 'Count'))),
      h('tbody', {}, buckets.map(({label, count}) => h('tr', {}, h('th', {scope: 'row'}, label), h('td', {}, String(count)))))));
    if (!rows.length) { fill(plot, h('p', {class: 'chart-empty'}, 'No data matches these slicers. Change or clear the slicers to build a chart.')); return; }
    if (type.value === 'bar') {
      const max = Math.max(...buckets.map(row => row.count), 1);
      fill(plot, h('div', {class: 'chart-bars', role: 'img', 'aria-label': `${title.textContent}. Exact values are available below.`},
        buckets.map(({label, count}) => h('div', {class: 'chart-bar-row'},
          h('span', {class: 'chart-bar-label', title: label, dir: 'auto'}, label),
          h('div', {class: 'chart-bar-track'}, h('div', {class: 'chart-bar', style: `width:${count / max * 100}%`})),
          h('b', {}, count.toLocaleString())))));
    } else if (type.value === 'donut') {
      const circumference = 2 * Math.PI * 80;
      let offset = 0;
      const ring = svg('svg', {viewBox: '0 0 240 240', class: 'chart-donut', role: 'img', 'aria-label': title.textContent});
      buckets.forEach(({label, count}, i) => {
        if (!count) return;
        const length = count / rows.length * circumference;
        ring.append(svg('circle', {cx: 120, cy: 120, r: 80, fill: 'none', stroke: COLORS[i % COLORS.length],
          'stroke-width': 34, 'stroke-dasharray': `${length} ${circumference - length}`,
          'stroke-dashoffset': -offset, transform: 'rotate(-90 120 120)'}, svg('title', {}, `${label}: ${count}`)));
        offset += length;
      });
      ring.append(svg('text', {x: 120, y: 120, 'text-anchor': 'middle', class: 'donut-total'}, String(rows.length)),
        svg('text', {x: 120, y: 145, 'text-anchor': 'middle', class: 'donut-caption'}, 'records'));
      const legend = h('ul', {class: 'chart-legend'}, buckets.map(({label, count}, i) => h('li', {},
        h('span', {class: 'chart-swatch', style: `background:${COLORS[i % COLORS.length]}`}),
        h('span', {dir: 'auto'}, label), h('b', {}, `${count} (${(count / rows.length * 100).toFixed(1)}%)`))));
      fill(plot, h('div', {class: 'chart-donut-layout'}, ring, legend));
    } else {
      // Missing dates are displayed separately: they have no position on a time axis.
      const months = buckets.filter(({label}) => /^\d{4}-\d{2}$/.test(label));
      const missing = buckets.find(({label}) => label === 'Not specified')?.count || 0;
      if (!months.length) { fill(plot, h('p', {class: 'chart-empty'}, 'No dated records to plot. Choose Bar or Donut to include records with missing dates.')); return; }
      const max = Math.max(...months.map(row => row.count), 1);
      const left = 60, right = 920, top = 25, bottom = 265;
      const x = i => months.length === 1 ? (left + right) / 2 : left + i / (months.length - 1) * (right - left);
      const y = count => bottom - count / max * (bottom - top);
      const chart = svg('svg', {viewBox: '0 0 960 320', class: 'chart-line', role: 'img', 'aria-label': `${title.textContent}. Number of records per month.`});
      [0, max].forEach(value => chart.append(svg('line', {x1: left, y1: y(value), x2: right, y2: y(value), class: 'chart-grid-line'}),
        svg('text', {x: left - 12, y: y(value) + 5, 'text-anchor': 'end'}, String(value))));
      chart.append(svg('polyline', {points: months.map(({count}, i) => `${x(i)},${y(count)}`).join(' '), fill: 'none', stroke: 'var(--accent)', 'stroke-width': 3}));
      months.forEach(({label, count}, i) => {
        chart.append(svg('circle', {cx: x(i), cy: y(count), r: 5, fill: 'var(--accent)'}, svg('title', {}, `${label}: ${count}`)));
        if (i % Math.max(1, Math.ceil(months.length / 7)) === 0 || i === months.length - 1) chart.append(
          svg('text', {x: x(i), y: bottom + 30, 'text-anchor': 'middle'}, label));
      });
      fill(plot, chart, missing ? h('p', {class: 'hint'}, `${missing} records have no date and are listed as Not specified in chart values.`) : null);
    }
  }
  grouping.addEventListener('change', render);
  type.addEventListener('change', render);
  render();
  return { update(next) { rows = next; loading = false; failed = false; render(); },
    setLoading() { loading = true; render(); },
    showError() { rows = []; loading = false; failed = true; render(); } };
}
