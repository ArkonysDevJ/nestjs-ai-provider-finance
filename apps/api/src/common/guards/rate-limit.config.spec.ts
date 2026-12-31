import { readTrustedProxyHops } from './rate-limit.config.js';

const reading = (value: string | undefined) =>
  readTrustedProxyHops((name) =>
    name === 'RATE_LIMIT_TRUSTED_PROXY_HOPS' ? value : undefined,
  );

describe('readTrustedProxyHops', () => {
  it.each([
    ['0', 0],
    ['1', 1],
    [' 2 ', 2],
  ])('reads %p as %p', (value, hops) => {
    expect(reading(value)).toBe(hops);
  });

  it.each([undefined, '', '-1', '1.5', '1e1', 'one'])(
    'reads %p as not valid',
    (value) => {
      expect(reading(value)).toBeNull();
    },
  );
});
