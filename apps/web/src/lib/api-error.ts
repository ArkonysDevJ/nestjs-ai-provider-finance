// src/lib/api-error.ts
// The text shown for a failed request. The API answers an error with a JSON
// document whose `message` is a generic text (see mapBackendError in the API),
// or a list of them for a validation error. That text is shown; anything else
// is reduced to the status, so a raw body never reaches the screen. It has no
// dependency, so it can be tested on its own.

export function apiErrorMessage(status: number, body: string): string {
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return `HTTP ${status}`;
  }
  const message =
    parsed !== null && typeof parsed === 'object' && 'message' in parsed
      ? parsed.message
      : undefined;
  if (typeof message === 'string' && message.trim()) return message;
  if (
    Array.isArray(message) &&
    message.length > 0 &&
    message.every((item) => typeof item === 'string')
  ) {
    return message.join('; ');
  }
  return `HTTP ${status}`;
}
