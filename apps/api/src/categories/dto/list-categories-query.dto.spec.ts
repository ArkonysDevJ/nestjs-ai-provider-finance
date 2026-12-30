import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ListCategoriesQueryDto } from './list-categories-query.dto.js';

async function errorsFor(query: Record<string, unknown>) {
  return validate(plainToInstance(ListCategoriesQueryDto, query));
}

describe('ListCategoriesQueryDto', () => {
  it('accepts no type', async () => {
    expect(await errorsFor({})).toEqual([]);
  });

  it.each(['income', 'expense'])('accepts type=%s', async (type) => {
    expect(await errorsFor({ type })).toEqual([]);
  });

  it.each([
    'both',
    'Income',
    'foo',
    '',
    'expense,id.eq.00000000-0000-0000-0000-000000000000',
  ])('rejects type=%p', async (type) => {
    const errors = await errorsFor({ type });
    expect(errors).toHaveLength(1);
    expect(Object.keys(errors[0].constraints ?? {})).toContain('isIn');
  });
});
