// Only normalize for comparison. Keep the spelling and punctuation in the record.
const prefix = /^(?:CONTAINS\s+)?(?:IC|ISED)(?:\s+ID)?\s*(?::|#|\s)\s*/i;
export const clean = (text) =>
  text
    .trim()
    .toUpperCase()
    .replace(/[‐‑‒–—−]/g, '-')
    .replace(prefix, '');
const fold = (text) => text.toUpperCase().replace(/[^A-Z0-9]/g, '');
export function splitLabel(text) {
  const parts = clean(text).match(/^(\d{1,5}[A-Z]{0,2})\s*-\s*([A-Z0-9]{1,11})$/);
  return parts ? parts.slice(1) : null;
}
export function search(rows, query) {
  if (!query.trim()) return rows;
  const q = clean(query);
  const needle = fold(q);
  if (!needle) return [];
  // Never turn a partial or unfamiliar IC number into another product's ID.
  const parts = splitLabel(q);
  const byId = parts
    ? rows.filter((r) => r.id === parts.join('-'))
    : /^[A-Z0-9]+$/.test(q)
      ? rows.filter((r) => fold(r.id) === needle)
      : [];
  if (byId.length || prefix.test(query.trim())) return byId;
  const models = (r) => [r.model, ...(r.aliases || []), ...(r.names || [])];
  const exact = rows.filter((r) => models(r).some((m) => fold(m) === needle));
  if (exact.length || /^\d{1,5}[A-Z]{0,2}\s*-/.test(q)) return exact;
  const words = q.split(/\s+/).map(fold).filter(Boolean);
  return rows.filter((r) =>
    words.every((word) =>
      [...r.id.split('-'), ...models(r), r.name, r.holder, r.hardware, r.kind, r.host, r.version, ...(r.firmware || [])].some(
        (v) => v && fold(v).includes(word),
      ),
    ),
  );
}
export function key(row) {
  const base = row.id + '/' + row.model;
  if (!row.capture) return base;
  const suffix = row.approved ? JSON.stringify([row.approved, row.holder, row.name, row.host, row.version]) : '';
  return row.capture + '/' + base + suffix;
}
export function choose(rows, source, company, year) {
  return rows.filter((r) =>
    (!source || (r.capture || r.group) === source) &&
    (!company || r.id.startsWith(company + '-')) &&
    (!year || r.approved?.startsWith(year + '-')));
}
export function groups(ranges) {
  return [2, 5]
    .map((ghz) => ranges.filter(([lo]) => Math.floor(lo / 1000) === ghz))
    .filter((g) => g.length);
}

export function validDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

const labels = {
  rlan: '6 GHz RLAN',
  white: 'White space',
  sites: 'Terrestrial sites',
  rel: 'REL export',
};
export function equipmentRows(capture) {
  const { source, date, counts, records } = capture;
  if (!Object.hasOwn(labels, source) || !validDate(date) ||
      !Array.isArray(records) || !records.length ||
      records.length !== (source === 'rel' ? counts.records : counts.pairs) ||
      !Number.isInteger(counts.rows) || counts.rows < 1) throw Error('Incomplete capture');
  if (source === 'rel') {
    if (!Array.isArray(capture.windows) || !capture.windows.length ||
        !validDate(capture.from) || !validDate(capture.to) ||
        capture.from > capture.to || capture.to > date ||
        capture.windows.reduce((n, w) => n + w.count, 0) !== counts.rows) {
      throw Error('Invalid REL coverage');
    }
  } else if (!/^https:\/\/www\.ic\.gc\.ca\/engineering\//.test(capture.url) ||
             !/^[a-f0-9]{64}$/.test(capture.sha256)) {
    throw Error('Missing source or digest');
  }
  const rows = records.map((r) => {
    if (splitLabel(r.id)?.join('-') !== r.id || !r.model.trim() ||
        (source === 'rel' && (!validDate(r.approved) ||
          r.approved < capture.from || r.approved > capture.to)) ||
        (['rlan', 'white'].includes(source) && (!r.holder?.trim() ||
          ![r.names, r.firmware].every((v) => Array.isArray(v) && v.every((s) => typeof s === 'string')))) ||
        (source === 'rlan' && (!r.ranges?.length || !r.ranges.every(([a, b]) =>
          Number.isFinite(a) && Number.isFinite(b) && a >= 5925 && a <= b && b <= 7125)))) {
      throw Error('Invalid equipment record');
    }
    return { ...r, capture: source + '-' + date, source, date, kind: labels[source] };
  });
  if (new Set(rows.map(key)).size !== rows.length) throw Error('Repeated equipment key');
  return rows;
}

// Counts describe the active source and company, before year and text filters.
export function approvalYears(rows) {
  const years = new Map();
  for (const row of rows) {
    if (!row.approved) continue;
    const year = row.approved.slice(0, 4);
    if (!years.has(year)) years.set(year, new Set());
    years.get(year).add(row.id);
  }
  return [...years].sort(([a], [b]) => b.localeCompare(a))
    .map(([year, numbers]) => [year, numbers.size]);
}
