import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));

const workflow = readFileSync(
  join(here, '..', '..', '..', '.github', 'workflows', 'ci.yml'),
  'utf8',
);

const root = join(here, '..', '..', '..');
const databaseTests = join(root, 'supabase', 'tests', 'database');

describe('AC-4: the CI workflow is hermetic', () => {
  it('AC-4: the database tests download nothing and install only pgTAP', () => {
    const files = readdirSync(databaseTests).filter((f) => f.endsWith('.sql'));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const sql = readFileSync(join(databaseTests, file), 'utf8');
      expect(sql).not.toMatch(
        /https?:\/\/|\bhttp_?(get|post)?\s*\(|dbdev|pgtle/i,
      );
      const extensions = [
        ...sql.matchAll(/create extension (?:if not exists )?"?([\w-]+)/gi),
      ].map((match) => match[1]);
      expect(extensions.filter((name) => name !== 'pgtap')).toEqual([]);
    }
  });

  it('AC-4: names no hosted project', () => {
    expect(workflow).not.toMatch(/supabase\.co/i);
    expect(workflow).not.toMatch(/qwgtwvimifwfuigcgmbv/);
  });

  it('AC-4: holds no Gemini key', () => {
    // The startup of the production image needs a value for the key. The only
    // one is the placeholder of the container smoke test (spec 009), whose
    // container has no network.
    for (const mention of workflow.match(/GEMINI_API_KEY\S*/gi) ?? []) {
      expect(mention).toMatch(/^GEMINI_API_KEY=placeholder-/);
    }
    expect(workflow).not.toMatch(/generativelanguage/i);
  });

  it('AC-4: runs the API with the local provider against a loopback server', () => {
    expect(workflow).toMatch(/AI_PROVIDER=local/);
    expect(workflow).toMatch(/LOCAL_AI_ENDPOINT=http:\/\/127\.0\.0\.1:/);
  });
});
