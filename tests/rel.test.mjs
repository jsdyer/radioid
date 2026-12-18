import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { snapshot } from '../scripts/import_rel.mjs';
import { parseREL, distinctREL } from '../web/rel.mjs';
import { key, search, choose, equipmentRows, approvalYears } from '../web/model.mjs';
import { editions } from '../web/editions.mjs';

const header = 'Company Name,HVIN,Certification Number,Company Number,Approval Date,Product Marketing Name (PMN),HMN,FVIN\r\n';
const one = '"Example, Inc.",A-7,123-ABC,123,2026-11-30,"A ""fine""\nproduct",Host,1\r\n';
const two = one.replace('2026-11-30', '2026-12-01');
test('quoted, alternative delimiters, reordered fields and distinct firmware', () => {
  const rows = parseREL('\uFEFF' + header + one + one + two + two.replace('Host,1', 'Host,2'));
  assert.equal(rows.length, 4);
  assert.equal(rows[0].name, 'A "fine"\nproduct');
  assert.equal(rows[0].holder, 'Example, Inc.');
  const unique = distinctREL(rows);
  assert.equal(unique.length, 3);
  assert.equal(unique[0].approved, '2026-12-01');
  assert.equal(search(unique, 'IC: 123-AB').length, 0);
  assert.equal(search(unique, '123-ABC').length, 3);
  assert.equal(search(unique, 'A-7').length, 3);
  assert.equal(search(unique, 'Host').length, 3);
  const alt = parseREL('Approval Date;Certification Number;Hardware Version Identification Number (HVIN)\n2024-02-29;123-ABC;A-7');
  assert.equal(alt[0].model, 'A-7');
  assert.equal(choose(alt, '', '123', '2024').length, 1);
  assert.equal(choose(alt, '', '12', '2024').length, 0);
});
test('reject capped, truncated, ambiguous and inconsistent exports', () => {
  for (const invalid of [
    header, header + one + 'partial', header + one.slice(0, -12), header + one.replace('30', '31'),
    header + one.replace(',123,', ',321,'), header.replace('HMN', 'HVIN') + one,
    header.replace('Approval Date', 'Capture date') + one, header + one.repeat(5000),
  ]) assert.throws(() => parseREL(invalid));
  assert.equal(parseREL(header + one.repeat(4999)).length, 4999);
});
const from = '2026-11-30', to = '2026-12-01';
const first = {from, to: from, file: 'first', count: 1};
const second = {from: to, to, file: 'second', count: 1};
const read = (name) => Buffer.from(header + (name === 'first' ? one : two));
const plan = {from, to, captured: to, windows: [second, first]};
test('reconcile all windows by date, source count and row identity', () => {
  const [capture] = snapshot(plan, read);
  assert.equal(capture.windows[0].from, from);
  assert.equal(capture.windows[0].sha256.length, 64);
  assert.equal(capture.records.length, 2);
  assert.equal(new Set(equipmentRows(capture).map(key)).size, 2);
  for (const windows of [
    [first], [second], [first, first], [first, {...second, count: 2}],
    [first, {...second, file: 'first'}], [{...first, count: 5000}, second],
    [first, {from: to, to, count: 0}],
  ]) assert.throws(() => snapshot({...plan, windows}, read));
  assert.equal(snapshot({...plan, windows: [first, {from: to, to, count: 0, confirmedEmpty: true}]}, read)[0].records.length, 1);
});
test('published extracts retain unique keys, count reconciliation and searchable names', () => {
  const rows = [];
  for (const path of editions) {
    for (const capture of JSON.parse(readFileSync(new URL('../web/' + path, import.meta.url)))) {
      const records = equipmentRows(capture);
      if (capture.source === 'sites') {
        const c = capture.counts;
        assert.equal((c.rows - (c.wrongWidth || 0)) * 2,
          c.acceptedSides + (c.conflictingCompany || 0) + (c.incompleteOrInvalid || 0) + (c.ambiguousModel || 0));
        assert.ok(capture.records.every((r) => Object.keys(r).sort().join() === 'id,model'));
      }
      for (const row of records) rows.push(row);
    }
  }
  assert.equal(new Set(rows.map(key)).size, rows.length);
  const e7 = search(rows, '6545A-E7')[0];
  assert.equal(e7.holder, 'Ubiquiti Inc.');
  assert.ok(e7.ranges.some(([lo, hi]) => lo === 5955 && hi === 6415));
  assert.equal(search(rows, 'GWS-5000 Series').length, 2);
  assert.ok(search(rows, 'AHFIB').some((r) => r.id === '661AF-AHFIB'));
});
test('approval history counts each number once per year for the selected company', () => {
  const rows = parseREL(header + one + two + two.replace('Host,1', 'Host,2') + one.replaceAll('123', '124'));
  assert.deepEqual(approvalYears(rows), [['2026', 2]]);
  assert.deepEqual(approvalYears(choose(rows, '', '123')), [['2026', 1]]);
});
test('reject truncated equipment captures before exposing partial counts', () => {
  const [capture] = JSON.parse(readFileSync(new URL('../web/sms-2026-12.json', import.meta.url)));
  assert.throws(() => equipmentRows({...capture, records: capture.records.slice(1)}));
  capture.records[0].ranges = [[6900, 6250]];
  assert.throws(() => equipmentRows(capture));
});
