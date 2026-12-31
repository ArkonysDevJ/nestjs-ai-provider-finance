import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path: string) =>
  readFileSync(new URL(path, import.meta.url), 'utf8');
const en = JSON.parse(read('../i18n/locales/en.json'));
const es = JSON.parse(read('../i18n/locales/es.json'));

function keys(value: object, prefix = ''): string[] {
  return Object.entries(value).flatMap(([key, item]) =>
    typeof item === 'object' && item !== null
      ? keys(item, `${prefix}${key}.`)
      : [prefix + key],
  );
}

test('both languages have the same texts', () => {
  assert.deepEqual(keys(en).sort(), keys(es).sort());
});

test('every category of the API has a label in both languages', () => {
  const source = read('../../../api/src/ai/ai-provider.interface.ts');
  const lists = [...source.matchAll(/_CATEGORY_NAMES[^=]*=\s*\[([^\]]*)\]/g)];
  const names = lists.flatMap(([, list]) =>
    [...list.matchAll(/'([^']+)'/g)].map(([, name]) => name),
  );
  assert.ok(names.length >= 10, 'the category lists of the API were not found');
  for (const name of names) {
    assert.ok(en.categories[name], `no English label for ${name}`);
    assert.ok(es.categories[name], `no Spanish label for ${name}`);
  }
});
