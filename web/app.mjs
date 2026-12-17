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
const registry = () =>
  link('Check the Radio Equipment List ↗', $('registry').href);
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
        $('warning').hidden
          ? 'No match in this selection. That does not tell you whether the device is certified.'
          : 'No match in the records that loaded. Other sources are unavailable.',
        'warn',
      ),
      registry(),
      el('p', 'Use the full certification number without “IC”. For a model search here, try a shorter name.', 'note'),
    );
    return;
  }
  facts.append(
    el(
      'p',
      row.url
        ? row.kind + ' · Certificate'
        : row.aliases
          ? 'Historical · ISED Site Data Tool · February 2023'
          : 'Manufacturer table · Ubiquiti',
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
  } else if (row.aliases) {
    facts.append(
      el('p', 'This hardware version (HVIN) was associated with the number above in ISED’s historical model index. Check the current listing before relying on it.'),
    );
    if (row.aliases.length) {
      facts.append(el('p', 'Also listed as ' + row.aliases.join(' · '), 'note'));
    }
    const source = el('p');
    source.append(link('View the February 2023 source ↗', $('ised-source').href));
    facts.append(registry(), source);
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
        for (const choice of $('matches').children) {
          choice.setAttribute('aria-pressed', String(choice === b));
        }
        show(row);
        $('lookup').scrollIntoView({ block: 'nearest' });
      });
      b.append(el('small', row.id + (row.aliases ? ' · Feb 2023' : '')));
      b.setAttribute('aria-pressed', String(row === current));
      return b;
    }),
  );
  if (!preferred) $('matches').scrollTop = 0;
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
  const failed = [];
  const [certs, labels, archive] = await Promise.all([
    ['certificates', './certificates.json', (r) =>
      r.url?.startsWith('https://') && Array.isArray(r.ranges) && r.ranges.length &&
      r.ranges.every((pair) => Array.isArray(pair) && pair.length === 2 &&
        pair.every(Number.isFinite) && pair[0] <= pair[1])],
    ['manufacturer labels', './ubiquiti.json', (r) => typeof r.name === 'string'],
    ['historical models', './ised-2023.json', (r) =>
      Array.isArray(r.aliases) && r.aliases.every((s) => typeof s === 'string')],
  ].map(async ([name, path, valid]) => {
    try {
      const records = await read(path);
      if (!Array.isArray(records) || !records.length ||
          records.some((r) => !splitLabel(r.id) || !r.model.trim() || !valid(r))) {
        throw Error('Invalid records');
      }
      return records;
    } catch {
      failed.push(name);
      return [];
    }
  }));
  if (!certs.length && !labels.length && !archive.length) throw Error('No sources');
  if (failed.length) {
    $('warning').textContent = 'Partial results. Could not load ' + failed.join(', ') + '. Try reloading.';
    $('warning').hidden = false;
  }
  rows = [
    ...certs,
    ...labels.map((r) => ({ ...r, kind: 'Ubiquiti' })),
    ...archive.map((r) => ({ ...r, kind: 'Historical index' })),
  ];
  $('coverage').textContent =
    certs.length +
    ' certificate records, ' +
    labels.length +
    ' manufacturer model entries and ' +
    archive.length +
    ' historical number and hardware pairs loaded. Some numbers appear on more than one model.';
  for (const [title, q] of [
    ['Raspberry Pi 5', '20953-RPI5'],
    ['ESP32 modules', 'ESP32'],
    ['Ubiquiti', 'Ubiquiti'],
    ['ISED history · 2023', 'Historical index'],
    ['All labels', ''],
  ]) {
    if (!q || search(rows, q).length) $('examples').append(action(title, () => lookup(q)));
  }
  if (!certs.length && query.value === '20953-RPI5') query.value = '';
  query.oninput = () => lookup(query.value);
  window.addEventListener('hashchange', restore);
  restore();
}
start().catch(() => {
  query.disabled = true;
  $('status').textContent = 'The local labels could not load. Reload or use ISED’s search.';
  $('lookup').replaceChildren(registry());
});
