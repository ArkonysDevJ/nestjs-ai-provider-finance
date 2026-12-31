// src/lib/provenance.ts
// Who chose the category of a transaction, as the list shows it.
//
// A failed classification is stored with the provider that was asked and the
// category "Otros", so `ai_provider` alone cannot tell it from a real answer:
// `classification_status` can. It has no dependency, so it can be tested alone.

export type ClassificationStatus = 'ai' | 'fallback' | 'manual' | 'legacy';

export type ClassificationReason =
  | 'provider_error'
  | 'timeout'
  | 'quota_exceeded'
  | 'invalid_output';

export type Provenance = 'gemini' | 'local' | 'manual' | 'fallback';

export function provenanceOf(transaction: {
  ai_provider: 'gemini' | 'local' | null;
  classification_status?: ClassificationStatus;
}): Provenance {
  if (transaction.classification_status === 'fallback') return 'fallback';
  // A legacy row was stored before failures were recorded: the provider is all
  // that is known about it.
  return transaction.ai_provider ?? 'manual';
}
