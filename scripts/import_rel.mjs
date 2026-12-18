// node scripts/import_rel.mjs /path/to/windows.json > candidate.json
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { validDate } from '../web/model.mjs';
import { parseREL, distinctREL, limit } from '../web/rel.mjs';

function nextDay(date) {
  return new Date(Date.parse(date) + 86400000).toISOString().slice(0, 10);
}

export function snapshot(plan, read) {
  const { from, to, captured, windows } = plan;
  if (![from, to, captured].every(validDate) || from > to || captured < to ||
      !Array.isArray(windows) || !windows.length) throw Error('Invalid capture dates or windows');
  const all = [], audit = [];
  let cursor = from;
  for (const part of [...windows].sort((a, b) => a.from.localeCompare(b.from))) {
    if (![part.from, part.to].every(validDate) || part.from !== cursor ||
        part.to < cursor || part.to > to) throw Error('Gap, overlap or invalid dates near ' + cursor);
    if (!Number.isInteger(part.count) || part.count < 0 || part.count >= limit) {
      throw Error('Each reported count must be below 5,000. Split large windows.');
    }
    const entry = {from: part.from, to: part.to, count: part.count};
    if (part.count === 0) {
      if (part.file || part.confirmedEmpty !== true) throw Error('Confirm empty windows explicitly');
    } else {
      const raw = read(part.file);
      entry.sha256 = createHash('sha256').update(raw).digest('hex');
      const records = parseREL(raw.toString('utf8'));
      if (records.length !== part.count) throw Error('Result count differs at ' + cursor);
      if (records.some((r) => r.approved < part.from || r.approved > part.to)) {
        throw Error('Approval date outside the declared window at ' + cursor);
      }
      all.push(...records);
    }
    audit.push(entry);
    cursor = nextDay(part.to);
  }
  if (!all.length || cursor !== nextDay(to)) throw Error('Incomplete or empty capture');
  const records = distinctREL(all);
  return [{source: 'rel', date: captured, from, to, windows: audit,
    counts: {rows: all.length, records: records.length}, records}];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const path = process.argv[2];
  const result = snapshot(JSON.parse(readFileSync(path, 'utf8')),
    (file) => readFileSync(resolve(dirname(path), file)));
  console.log(JSON.stringify(result));
}
