import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apiErrorMessage } from './api-error.ts';

test('shows the message of the API', () => {
  const body = JSON.stringify({
    statusCode: 409,
    message: 'The request conflicts with the current state of the data.',
    error: 'Conflict',
  });
  assert.equal(
    apiErrorMessage(409, body),
    'The request conflicts with the current state of the data.',
  );
});

test('joins the messages of a validation error', () => {
  const body = JSON.stringify({
    statusCode: 400,
    message: ['amount must be a positive number', 'type must be one of'],
    error: 'Bad Request',
  });
  assert.equal(
    apiErrorMessage(400, body),
    'amount must be a positive number; type must be one of',
  );
});

test('reduces a body that is not JSON to the status', () => {
  assert.equal(apiErrorMessage(502, '<html>Bad Gateway</html>'), 'HTTP 502');
});

test('reduces JSON without a usable message to the status', () => {
  assert.equal(apiErrorMessage(500, '{"error":"x"}'), 'HTTP 500');
  assert.equal(apiErrorMessage(500, '{"message":""}'), 'HTTP 500');
  assert.equal(apiErrorMessage(500, '{"message":[1,2]}'), 'HTTP 500');
  assert.equal(apiErrorMessage(500, 'null'), 'HTTP 500');
});
