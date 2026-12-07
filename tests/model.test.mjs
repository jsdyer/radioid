import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { splitLabel, search, key, groups } from '../web/model.mjs';
const data = (name) =>
  JSON.parse(
    readFileSync(new URL('../web/' + name + '.json', import.meta.url)),
  );
const rows = [...data('certificates'), ...data('ubiquiti')];
test('label variants, unknowns and exact identifiers', () => {
  assert.deepEqual(splitLabel('Contains IC: 6545a – u6meshp'), [
    '6545A',
    'U6MESHP',
  ]);
  assert.equal(splitLabel('not a number'), null);
  assert.equal(search(rows, 'ic: 20953-rpi5')[0].model, 'Raspberry Pi 5');
  assert.equal(search(rows, '99999-UNKNOWN').length, 0);
  assert.equal(search(rows, 'U6-Mesh-Pro')[0].id, '6545A-U6MESHP');
  assert.equal(search(rows, 'ESP32').length, 3);
  assert.equal(search(rows, 'Pi Zero').length, 2);
});
test('shared numbers retain every model and unique share keys', () => {
  assert.equal(new Set(rows.map(key)).size, rows.length);
  assert.equal(
    search(
      [
        { id: '123-X', model: 'one' },
        { id: '123-X', model: 'two' },
      ],
      '123-X',
    ).length,
    2,
  );
  for (const row of rows) {
    assert.ok(splitLabel(row.id), row.id);
    if (!row.url) continue;
    assert.match(row.url, /^https:\/\//);
    assert.deepEqual(groups(row.ranges).flat(), row.ranges);
    assert.ok(row.ranges.every(([a, b]) => a <= b));
  }
  assert.ok(rows[0].ranges.some(([a, b]) => a === 5210 && b === 5210));
});
