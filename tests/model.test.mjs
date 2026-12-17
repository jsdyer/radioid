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
const archive = data('ised-2023');
const all = [...rows, ...archive];
test('IC searches cannot quietly resolve to a different, longer ID', () => {
  for (const value of ['20953-RPI', 'IC: 20953-RPI', 'Contains IC: 21098-ESP', 'IC:', 'IC: ESP32', '2095-3RPI5', 'IC: 109A-B5817']) {
    assert.deepEqual(search(all, value), [], value);
  }
  assert.equal(search(all, 'ISED: 20953 – RPI5')[0].model, 'Raspberry Pi 5');
  assert.equal(search(all, 'IC ID: 21098-ESP32MINI1')[0].model, 'ESP32-MINI-1');
  assert.equal(search(all, '6545A-U6MESHP')[0].model, 'U6-Mesh-Pro');
  assert.equal(search(all, '20953RPI5')[0].model, 'Raspberry Pi 5');
  assert.equal(search(all, 'RPI5')[0].model, 'Raspberry Pi 5');
});
test('ISED historical hardware, alternate model spellings and distinct pairs survive lookup', () => {
  assert.deepEqual(splitLabel('IC: 109AB-5817'), ['109AB', '5817']);
  assert.equal(search(all, '109AB-5817')[0].model, 'T3000-8/900');
  assert.equal(search(all, 'NX-5700K')[0].id, '282F-471100');
  assert.equal(search(all, '12R3D Locomotive radio')[0].id, '4364A-12R3DV1');
  assert.equal(search(all, '6545A-M365N').length, 2);
  assert.equal(new Set(all.map(key)).size, all.length);
  for (const row of all) {
    assert.ok(search(all, 'IC: ' + row.id).includes(row), row.id);
    assert.ok(search(all, row.model).includes(row), row.model);
  }
  for (const row of archive) {
    assert.deepEqual(Object.keys(row).sort(), ['aliases', 'id', 'model']);
    assert.ok(row.model.trim() && splitLabel(row.id));
    assert.ok(Array.isArray(row.aliases));
    for (const alias of row.aliases) {
      assert.ok(search(all, alias).includes(row), alias);
    }
  }
});
