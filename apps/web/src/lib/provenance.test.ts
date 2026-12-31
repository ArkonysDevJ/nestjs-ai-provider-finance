import { test } from 'node:test';
import assert from 'node:assert/strict';
import { provenanceOf } from './provenance.ts';

test('a failed classification is a fallback, never the provider that was asked', () => {
  for (const ai_provider of ['gemini', 'local'] as const) {
    assert.equal(
      provenanceOf({ ai_provider, classification_status: 'fallback' }),
      'fallback',
    );
  }
});

test('a real classification names its provider', () => {
  assert.equal(
    provenanceOf({ ai_provider: 'gemini', classification_status: 'ai' }),
    'gemini',
  );
});

test('a reclassified transaction is manual', () => {
  assert.equal(
    provenanceOf({ ai_provider: null, classification_status: 'manual' }),
    'manual',
  );
});

test('a legacy row, or one without a status, names its provider', () => {
  assert.equal(
    provenanceOf({ ai_provider: 'local', classification_status: 'legacy' }),
    'local',
  );
  assert.equal(provenanceOf({ ai_provider: 'local' }), 'local');
});
