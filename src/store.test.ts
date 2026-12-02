import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, validate, SCHEMA_VERSION } from './store.ts';

test('migra datos de la versión 1', () => {
  const d: any = defaults(); d.version = 1; delete d.state.effects; delete d.state.inventory; delete d.state.character.classId;
  d.activities = [{ id: 'a', name: 'x', type: 'habit', difficulty: 'media', category: 'c', target: 1, archived: false, done: false, notes: '' }];
  const m = validate(d);
  assert.equal(m.version, SCHEMA_VERSION); assert.deepEqual(m.state.effects, []); assert.equal(m.state.character.classId, 'guerrero'); assert.deepEqual(m.activities[0].days, []);
});
test('rechaza datos inconsistentes', () => { const d: any = defaults(); d.state.character.gold = -5; assert.throws(() => validate(d)); });
test('rechaza una versión futura', () => { const d: any = defaults(); d.version = 99; assert.throws(() => validate(d)); });
test('exportar e importar conserva los datos', () => { const d = defaults(); const back = validate(JSON.parse(JSON.stringify(d))); assert.deepEqual(back, d); });
