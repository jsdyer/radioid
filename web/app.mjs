const $ = (id) => document.getElementById(id);
function el(tag, text, cls) {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (cls) n.className = cls;
  return n;
}
function link(title, href) {
  const a = el('a', title);
  a.href = href;
  return a;
}
function svg(parent, tag, attrs, text) {
  const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (text !== undefined) n.textContent = text;
  parent.append(n);
  return n;
}
async function read(path) {
  const r = await fetch(path, {
    credentials: 'omit',
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) throw Error('Unavailable');
  return r.json();
}
import { splitLabel, search, key, groups } from './model.mjs';
const table = 'https://ui.com/compliance/';
const query = $('query');
let rows = [];
function action(label, fn) {
  const b = el('button', label);
  b.type = 'button';
  b.onclick = fn;
  return b;
}
function label(parts, known) {
  const box = $('lookup');
  box.replaceChildren();
  if (!parts) return;
  const plate = el('div', undefined, 'plate');
  plate.append(
    el(
      'span',
      known
        ? 'Canadian certification number'
        : 'Possible label split · unverified',
      'tag',
    ),
  );
  const code = el('div', undefined, 'code');
  code.append(el('span', parts[0]), el('span', '–'), el('span', parts[1]));
  const names = el('div', undefined, 'legend');
  names.append(
    el('span', 'Company number'),
    el('span', 'Unique product number'),
  );
  plate.append(code, names);
  box.append(plate);
}
function frequency(value) {
  return link(String(value), '/spectrum-explorer/?mhz=' + value + '#spectrum');
}
function chart(pairs) {
  const lo = Math.min(...pairs.map((p) => p[0])),
    hi = Math.max(...pairs.map((p) => p[1]));
  const x = (v) => 20 + (480 * (v - lo)) / (hi - lo || 1);
  const section = el('section', undefined, 'plot');
  section.append(el('h3', lo < 3000 ? '2.4 GHz' : '5 GHz'));
  const graph = svg(section, 'svg', {
    viewBox: '0 0 520 ' + (44 + 24 * pairs.length),
    'aria-hidden': 'true',
  });
  for (const v of [lo, hi]) {
    svg(
      graph,
      'text',
      {
        x: x(v),
        y: 18,
        'text-anchor': v === lo ? 'start' : 'end',
        fill: '#473379',
        'font-size': 18,
      },
      v + ' MHz',
    );
  }
  const list = el('ul');
  pairs.forEach(([a, b], i) => {
    const y = 40 + i * 24;
    svg(graph, 'line', { x1: 20, x2: 500, y1: y, y2: y, stroke: '#e6e2ef' });
    if (a !== b)
      svg(graph, 'line', {
        x1: x(a),
        x2: x(b),
        y1: y,
        y2: y,
        stroke: '#56428d',
        'stroke-width': 9,
        'stroke-linecap': 'round',
      });
    for (const v of new Set([a, b]))
      svg(graph, 'circle', {
        cx: x(v),
        cy: y,
        r: 5,
        fill: a === b ? '#bc5807' : '#302155',
      });
    const item = el('li');
    item.append(frequency(a));
    if (a !== b) item.append('–', frequency(b));
    list.append(item);
  });
  section.append(list);
  return section;
}
function show(row) {
  $('record').hidden = !row;
  label(splitLabel(row?.id || query.value), Boolean(row));
  const facts = $('facts'),
    bands = $('bands');
  facts.replaceChildren();
  bands.replaceChildren();
  if (!row) {
    $('lookup').append(
      el(
        'p',
        'No local match. Check the printed number or try a shorter model name.',
        'warn',
      ),
      link('Look up another label with ISED ↓', '#sources'),
    );
    return;
  }
  facts.append(
    el(
      'p',
      row.url ? row.kind + ' · Certificate' : 'Manufacturer table · Ubiquiti',
      'tag',
    ),
    el('h2', row.model),
    el('p', 'IC: ' + row.id, 'number'),
  );
  if (row.url) {
    const dl = el('dl');
    for (const [term, v] of [
      ['Holder on document', row.holder],
      ['Hardware version (HVIN), as printed', row.hardware],
      ['Document date', row.date],
    ]) {
      dl.append(el('dt', term), el('dd', v));
    }
    facts.append(dl, link('Read the Canadian certificate (PDF) ↗', row.url));
    bands.append(
      el('h3', 'Frequencies on the certificate'),
      el(
        'p',
        'Each line shows one distinct pair of published frequencies. A dot marks a single value. Repeated pairs are combined. The lines do not imply that every frequency between the endpoints is available. Choose a number below to explore that frequency in MHz.',
        'note',
      ),
    );
    for (const pairs of groups(row.ranges)) bands.append(chart(pairs));
  } else {
    facts.append(
      el('p', row.name),
      el(
        'p',
        'Ubiquiti pairs this model with the number above. Check the certificate or ISED listing for the holder, hardware version and frequencies.',
      ),
      link('Find ' + row.model + ' in the manufacturer table ↗', table),
    );
  }
  $('share').href = '#label=' + encodeURIComponent(key(row));
}
function render(preferred) {
  const found = search(rows, query.value);
  const current = found.find((r) => key(r) === preferred) || found[0];
  $('status').textContent =
    found.length +
    ' matching ' +
    (found.length === 1 ? 'label' : 'labels') +
    (found.length > 1 ? ' · Choose a model' : '');
  $('matches').replaceChildren(
    ...found.map((row) => {
      const b = action(row.model, () => {
        render(key(row));
        $('lookup').scrollIntoView({ block: 'nearest' });
      });
      b.append(el('small', row.id));
      b.setAttribute('aria-pressed', String(row === current));
      return b;
    }),
  );
  show(current);
}
function lookup(value) {
  if (location.hash)
    history.replaceState(null, '', location.pathname + location.search);
  if (query.value !== value) query.value = value;
  render();
}
function restore() {
  const id = new URLSearchParams(location.hash.slice(1)).get('label');
  const row = rows.find((r) => key(r) === id);
  if (row) {
    query.value = row.id;
    render(id);
  } else if (id) {
    query.value = '';
    $('matches').replaceChildren();
    show(null);
    $('status').textContent =
      'That saved label is unavailable. Search the current selection.';
  } else render();
}
async function start() {
  const [certs, labels] = await Promise.all([
    read('./certificates.json'),
    read('./ubiquiti.json'),
  ]);
  rows = [...certs, ...labels.map((r) => ({ ...r, kind: 'Ubiquiti' }))];
  $('coverage').textContent =
    certs.length +
    ' certificate records and ' +
    labels.length +
    ' manufacturer model entries. Some numbers appear on more than one model.';
  for (const [title, q] of [
    ['Raspberry Pi 5', '20953-RPI5'],
    ['ESP32 modules', 'ESP32'],
    ['Ubiquiti', 'Ubiquiti'],
    ['All labels', ''],
  ]) {
    $('examples').append(action(title, () => lookup(q)));
  }
  query.oninput = () => lookup(query.value);
  window.addEventListener('hashchange', restore);
  restore();
}
start().catch(() => {
  $('status').textContent =
    'The local labels could not load. Reload or use ISED’s search below.';
});
