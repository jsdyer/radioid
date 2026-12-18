// ISED REL exports are supplied by a person using Advanced Search. No requests.
import { splitLabel, validDate } from './model.mjs';

export const limit = 5000;

// Comma/tab/semicolon separated text, including embedded quotes and newlines.
function csv(text) {
  const input = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const separator = input.split('\n', 1)[0].match(/[,;\t]/)?.[0];
  if (!separator || /[\0\uFFFD]/.test(input)) throw Error('Use a UTF-8 CSV with a header row.');
  const rows = [];
  let row = [], cell = '', state = 'plain';
  for (let i = 0; i <= input.length; i++) {
    const c = input[i] ?? '\n';
    if (state === 'quoted') {
      if (c !== '"') cell += c;
      else if (input[i + 1] === '"') { cell += '"'; i++; }
      else state = 'closed';
    } else if (c === separator || c === '\n') {
      row.push(cell.trim());
      if (c === '\n') {
        if (row.length > 1 || row[0]) rows.push(row);
        row = [];
        if (rows.length > limit) throw Error('5,000 or more results. Export shorter date windows.');
      }
      cell = '';
      state = 'plain';
    } else if (c === '"' && !cell && state === 'plain') state = 'quoted';
    else if (c === '"' || state === 'closed') throw Error('Malformed CSV quoting.');
    else cell += c;
  }
  if (state === 'quoted') throw Error('Incomplete quoted field.');
  return rows;
}

const fields = {
  id: /^(?:(?:ised|ic)\s+)?certification (?:number|no|#)$/,
  model: /\bhvin\b|^hardware version identification number$/,
  date: /^(?:approval date|date of approval)$/,
  company: /^company (?:number|no|#)$/,
  holder: /^company name$/,
  product: /\bpmn\b|^product marketing name$/,
  firmware: /\bfvin\b|^firmware version identification number$/,
  host: /\bhmn\b|^host marketing name$/,
};

export function parseREL(text) {
  const [header = [], ...rows] = csv(text);
  const columns = {};
  header.forEach((value, index) => {
    const name = value.toLowerCase().replace(/[.:]/g, '').replace(/[_\s]+/g, ' ');
    for (const [key, pattern] of Object.entries(fields)) {
      if (!pattern.test(name)) continue;
      if (key in columns) throw Error('Duplicate header for ' + key);
      columns[key] = index;
    }
  });
  if (['model', 'id', 'date'].some((key) => !(key in columns))) {
    throw Error('Expected English headers for HVIN, Certification Number and Approval Date.');
  }
  if (!rows.length) throw Error('No equipment rows found.');
  return rows.map((cells, index) => {
    const field = (name) => cells[columns[name]] || '';
    const parts = splitLabel(field('id'));
    if (cells.length !== header.length || !field('model') || !parts ||
        (field('company') && field('company').toUpperCase() !== parts[0]) ||
        !validDate(field('date')) || cells.some((s) => s.length > 1000)) {
      throw Error('Check the columns, company, IC number, HVIN and YYYY-MM-DD approval date in record ' + (index + 1) + '.');
    }
    return {
      id: parts.join('-'), model: field('model'), approved: field('date'),
      holder: field('holder'), name: field('product'), host: field('host'), version: field('firmware'),
    };
  });
}

// Only identical values of all retained fields collapse. Keep distinct approvals,
// host models and firmware even when the IC number and hardware are identical.
export function distinctREL(rows) {
  const unique = new Map(rows.map((row) => [JSON.stringify(row), row]));
  return [...unique.values()].sort((a, b) => b.approved.localeCompare(a.approved)
    || a.id.localeCompare(b.id) || a.model.localeCompare(b.model));
}
