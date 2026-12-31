import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateTransactionDto, MAX_AMOUNT } from './create-transaction.dto.js';

async function errorsFor(amount: unknown) {
  const dto = plainToInstance(CreateTransactionDto, {
    description: 'Coffee',
    amount,
    type: 'expense',
  });
  const errors = await validate(dto);
  return errors.filter((e) => e.property === 'amount');
}

describe('CreateTransactionDto amount', () => {
  it('AC-1: the bound is the largest value of numeric(12,2)', () => {
    expect(MAX_AMOUNT).toBe(9_999_999_999.99);
  });

  it.each([0.01, 1, 12.5, 100.99, 9_999_999_999.99])(
    'AC-1: %s is accepted',
    async (amount) => {
      expect(await errorsFor(amount)).toEqual([]);
    },
  );

  it.each([10_000_000_000, 99_999_999_999.99, Number.MAX_SAFE_INTEGER])(
    'AC-1: %s is above the bound and is rejected',
    async (amount) => {
      const errors = await errorsFor(amount);
      expect(errors).toHaveLength(1);
      expect(Object.keys(errors[0].constraints ?? {})).toContain('max');
    },
  );

  it.each([12.345, 0.001, 1.999])(
    'AC-1: %s has more than two decimals and is rejected',
    async (amount) => {
      const errors = await errorsFor(amount);
      expect(errors).toHaveLength(1);
      expect(Object.keys(errors[0].constraints ?? {})).toContain('isNumber');
    },
  );

  it.each([
    0,
    1e-7,
    -1e-7,
    1e21,
    -1,
    -0.01,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    '12.50',
    null,
    undefined,
  ])('AC-1: %p is rejected', async (amount) => {
    expect((await errorsFor(amount)).length).toBeGreaterThan(0);
  });
});

async function errorsForDate(occurredAt: unknown) {
  const dto = plainToInstance(CreateTransactionDto, {
    description: 'Coffee',
    amount: 1,
    type: 'expense',
    occurredAt,
  });
  const errors = await validate(dto);
  return errors.filter((e) => e.property === 'occurredAt');
}

describe('CreateTransactionDto occurredAt', () => {
  it.each([undefined, '2026-03-15', '2024-02-29'])(
    '%p is accepted',
    async (occurredAt) => {
      expect(await errorsForDate(occurredAt)).toEqual([]);
    },
  );

  it.each([
    '2026-03-15T10:00:00Z',
    '2026-03-15T23:30:00-05:00',
    '2026-02-30',
    '2025-02-29',
    '2026-13-01',
    '20260315',
    '',
    'today',
  ])('%p is rejected', async (occurredAt) => {
    expect((await errorsForDate(occurredAt)).length).toBeGreaterThan(0);
  });
});

async function errorsForDescription(description: unknown) {
  const dto = plainToInstance(CreateTransactionDto, {
    description,
    amount: 1,
    type: 'expense',
  });
  const errors = await validate(dto);
  return errors.filter((e) => e.property === 'description');
}

describe('CreateTransactionDto description', () => {
  it.each(['Coffee', 'Café con leche ☕', '😀 taxi'])(
    '%p is accepted',
    async (description) => {
      expect(await errorsForDescription(description)).toEqual([]);
    },
  );

  it.each([' ', '\t\n', '\u00a0'])(
    'the blank text %j is rejected',
    async (description) => {
      const errors = await errorsForDescription(description);
      expect(Object.values(errors[0]?.constraints ?? {})).toEqual([
        'description must not be blank',
      ]);
    },
  );

  it.each(['a\u0000b', 'a\ud800b', '\udc00', 7, undefined])(
    '%j is rejected',
    async (description) => {
      expect((await errorsForDescription(description)).length).toBe(1);
    },
  );
});
