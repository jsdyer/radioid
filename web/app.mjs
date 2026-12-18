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
import { splitLabel, search, key, groups, choose, equipmentRows, approvalYears } from './model.mjs';
import { editions, pageSize } from './editions.mjs';
import { parseREL, distinctREL } from './rel.mjs';
const table = 'https://ui.com/compliance/';
const query = $('query');
let rows = [], local = [];
const source = $('source'), company = $('company'), year = $('year');
const combined = () => local.length ? [...rows, ...local] : rows;
const origin = (row) => row.capture ? row.kind + (row.date ? ' · ' + row.date : '')
  : row.url ? row.kind + ' · Certificate'
    : row.aliases ? 'Historical · ISED Site Data Tool · February 2023'
      : 'Manufacturer table · Ubiquiti';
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
  return link(String(value), '/spectrum-explorer/?mhz=' + value + '#lookup');
}
function chart(pairs, title) {
  const lo = Math.min(...pairs.map((p) => p[0])),
    hi = Math.max(...pairs.map((p) => p[1]));
  const x = (v) => 20 + (480 * (v - lo)) / (hi - lo || 1);
  const section = el('section', undefined, 'plot');
  section.append(el('h3', title || (lo < 3000 ? '2.4 GHz' : '5 GHz')));
  const graph = svg(section, 'svg', {
    viewBox: '0 0 520 ' + (44 + 24 * pairs.length),
    'aria-hidden': 'true',
  });
  for (const v of new Set([lo, hi])) {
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
      origin(row),
      'tag',
    ),
    el('h2', row.model),
    el('p', 'IC: ' + row.id, 'number'),
  );
  if (row.capture) {
    const dl = el('dl');
    for (const [term, v] of [
      ['Company', row.holder], ['Hardware version (HVIN)', row.model],
      ['Product name', row.name || row.names?.join(' · ')], ['Host', row.host],
      ['Firmware', row.version || row.firmware?.join(' · ')], ['Approval date', row.approved],
    ]) {
      if (v) dl.append(el('dt', term), el('dd', v));
    }
    facts.append(dl);
    const note = row.source === 'sites'
      ? 'This pairing appears in a transmitter or receiver submission for a terrestrial spectrum licence. Applicants supply these details. No site or contact information is shown.'
      : row.source === 'rel'
        ? 'This is a saved export. Verify the number and hardware version against the current listing.'
        : 'These details combine rows with the same number and hardware version. Firmware, product names and ranges may refer to different configurations.';
    facts.append(el('p', note), registry());
    if (row.capture !== 'local') {
      const coverage = el('p');
      coverage.append(link('View source and coverage', '#source-' + row.capture));
      facts.append(coverage);
    }
    if (row.ranges) {
      bands.append(el('h3', '6 GHz RLAN equipment'),
        el('p', 'Each line shows a distinct minimum and maximum from columns 9 and 10 of the ISED extract. Dots alone show a single value. Explore an endpoint in MHz below. These ranges do not grant operating rights.', 'note'),
        chart(row.ranges, 'Reported frequencies'));
    }
  } else if (row.url) {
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
  $('share').hidden = row.capture === 'local';
  if ($('share').hidden) $('share').removeAttribute('href');
  else $('share').href = '#label=' + encodeURIComponent(key(row));
}
function render(preferred) {
  const filtered = choose(combined(), source.value, company.value, year.value);
  const found = search(filtered, query.value);
  const current = found.find((r) => key(r) === preferred) || found[0];
  $('status').textContent =
    found.length +
    ' matching ' +
    (found.length === 1 ? 'record' : 'records') +
    (found.length > 1 ? ' · ' + new Set(found.map((r) => r.id)).size + ' distinct IC numbers' : '');
  const matches = $('matches');
  matches.replaceChildren();
  let offset = 0;
  function more() {
    const first = matches.childElementCount;
    for (const row of found.slice(offset, offset + pageSize)) {
      const b = action(row.model, () => {
        for (const choice of $('matches').children) {
          choice.setAttribute('aria-pressed', String(choice === b));
        }
        show(row);
        $('lookup').scrollIntoView({ block: 'nearest' });
      });
      b.append(el('small', row.id), el('small', row.capture ? origin(row) + (row.approved ? ' · approved ' + row.approved : '') :
        row.aliases ? 'Feb 2023' : row.url ? 'Certificate' : 'Manufacturer'));
      b.setAttribute('aria-pressed', String(row === current));
      matches.append(b);
    }
    offset += pageSize;
    $('more').hidden = offset >= found.length;
    if (first) matches.children[first]?.focus();
  }
  $('more').onclick = more;
  more();
  matches.scrollTop = 0;
  show(current);
}
function lookup(value) {
  if (location.hash)
    history.replaceState(null, '', location.pathname + location.search);
  if (query.value !== value) query.value = value;
  render();
}
function filters() {
  const subset = choose(combined(), source.value);
  const companies = new Map();
  for (const r of subset) {
    const cn = r.id.split('-')[0];
    if (!companies.has(cn) || r.holder) companies.set(cn, r.holder || '');
  }
  company.replaceChildren(new Option('All companies', ''), ...[...companies].sort(([a], [b]) =>
    a.localeCompare(b, 'en', {numeric: true})).map(([cn, holder]) =>
      new Option(cn + (holder ? ' · ' + holder : ''), cn)));
  filterYears();
}
function filterYears() {
  const years = approvalYears(choose(combined(), source.value, company.value));
  $('year-filter').hidden = !years.length;
  year.replaceChildren(new Option('All years', ''), ...years.map(([y, count]) =>
    new Option(y + ' · ' + count + (count === 1 ? ' IC number' : ' IC numbers'), y)));
}
function browse(value, q = '') {
  source.value = value;
  filters();
  lookup(q);
}
function restore() {
  const id = new URLSearchParams(location.hash.slice(1)).get('label');
  const row = rows.find((r) => key(r) === id);
  if (row) {
    source.value = '';
    filters();
    query.value = row.id;
    render(id);
  } else if (id) {
    query.value = '';
    $('matches').replaceChildren();
    $('more').hidden = true;
    show(null);
    $('status').textContent =
      'That saved label is unavailable. Search the current selection.';
  } else render();
}
function addCapture(capture, path, records) {
  const first = records[0];
  const { source: type, counts } = capture;
  source.add(new Option(origin(first), first.capture));
  const section = el('section');
  section.id = 'source-' + first.capture;
  const p = el('p');
  const total = counts.rows.toLocaleString('en-CA');
  const summary = type === 'rel'
    ? total + ' results across ' + capture.windows.length + ' windows from ' + capture.from + ' to ' + capture.to + '. '
    : type === 'sites'
      ? total + ' site rows screened for matching hardware and company codes. Ambiguous or conflicting entries are excluded. '
      : total + ' source rows grouped by certification number and hardware. ';
  p.append(summary, link('Saved equipment data (JSON)', path));
  if (type !== 'rel') {
    p.append(' · ', link(type === 'sites' ? 'Current national ZIP (large)' : 'Current ISED CSV', capture.url));
  }
  section.append(el('h3', origin(first) + ' · ' + records.length + ' records'), p);
  $('editions').append(section);
}
async function importFiles() {
  const input = $('csv'), status = $('import-status');
  const files = [...input.files];
  if (!files.length) return;
  input.disabled = true;
  try {
    status.textContent = 'Reading files in this tab…';
    const found = [];
    for (const file of files) found.push(...parseREL(await file.text()));
    const imported = distinctREL(found).map((r) => ({ ...r, source: 'rel', capture: 'local', kind: 'Your REL export' }));
    local = imported;
    query.disabled = false;
    if (!source.querySelector('option[value="local"]')) source.add(new Option('Your REL export', 'local'));
    status.className = 'note';
    status.textContent = 'Files read · ' + files.length + ' / Rows · ' + found.length +
      ' / Distinct entries · ' + local.length + '. Approval dates run from ' +
      local.at(-1).approved + ' to ' + local[0].approved +
      '. The approval year menu counts distinct IC numbers by year for the selected company, before your text search.';
    $('forget').hidden = false;
    browse('local');
  } catch (error) {
    status.className = 'warn';
    status.textContent = error.message + ' No records were replaced.';
  } finally {
    input.value = '';
    input.disabled = false;
  }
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
  for (const [label, group, records] of [
    ['Certificates', 'certificates', certs],
    ['Manufacturer labels', 'labels', labels],
    ['Historical models · February 2023', 'historical', archive],
  ]) {
    if (records.length) source.add(new Option(label, group));
    for (const row of records) row.group = group;
  }
  const equipment = [];
  const loaded = new Set();
  for (const path of editions) {
    try {
      const captures = await read(path);
      if (!captures.length) throw Error('Empty capture');
      const groups = captures.map(equipmentRows);
      const identifiers = groups.map((group) => group[0].capture);
      if (identifiers.some((id) => loaded.has(id)) || new Set(identifiers).size !== groups.length) {
        throw Error('Duplicate edition');
      }
      for (const id of identifiers) loaded.add(id);
      captures.forEach((c, i) => addCapture(c, path, groups[i]));
      for (const records of groups) for (const r of records) equipment.push(r);
    } catch {
      failed.push('equipment from ' + path.slice(2));
    }
  }
  if (failed.length) {
    $('warning').textContent = 'Partial results. Could not load ' + failed.join(', ') + '. Try reloading.';
    $('warning').hidden = false;
  }
  rows = [
    ...certs,
    ...labels.map((r) => ({ ...r, kind: 'Ubiquiti' })),
    ...archive.map((r) => ({ ...r, kind: 'Historical index' })),
    ...equipment,
  ];
  $('coverage').textContent =
    certs.length +
    ' certificate records, ' +
    labels.length +
    ' manufacturer model entries and ' +
    archive.length +
    ' historical pairs plus ' + equipment.length + ' ISED equipment records loaded. The same number may appear in more than one source.';
  filters();
  source.onchange = () => browse(source.value);
  company.onchange = () => {
    filterYears();
    lookup('');
  };
  year.onchange = () => lookup('');
  $('csv').onchange = importFiles;
  $('forget').onclick = () => {
    local = [];
    source.querySelector('option[value="local"]')?.remove();
    $('forget').hidden = true;
    $('import-status').textContent = 'Imported records removed.';
    browse('');
    if (!rows.length) unavailable();
  };
  if (!rows.length) {
    unavailable();
    query.oninput = () => lookup(query.value);
    return;
  }
  for (const [title, q] of [
    ['Raspberry Pi 5', '20953-RPI5'],
    ['6 GHz · E7', '6545A-E7'],
    ['ESP32 modules', 'ESP32'],
    ['Ubiquiti', 'Ubiquiti'],
    ['ISED history · 2023', 'Historical index'],
    ['All labels', ''],
  ]) {
    if (!q || search(rows, q).length) $('examples').append(action(title, () => browse('', q)));
  }
  if (!certs.length && query.value === '20953-RPI5') query.value = '';
  query.oninput = () => lookup(query.value);
  window.addEventListener('hashchange', () => {
    if (!location.hash || location.hash.startsWith('#label=')) restore();
  });
  restore();
}
function unavailable() {
  query.disabled = true;
  $('status').textContent = 'The local labels could not load. Reload, open a REL CSV or use ISED’s search.';
  $('lookup').replaceChildren(registry());
}
start().catch(unavailable);
