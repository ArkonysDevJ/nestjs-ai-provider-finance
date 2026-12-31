// The query of GET /v1/categories. `type` is optional; any value other than a
// transaction type is a 400, instead of reaching the query of the database.

import { IsIn, IsOptional } from 'class-validator';
import { TransactionType } from '../../ai/ai-provider.interface.js';

export const CATEGORY_TYPE_FILTERS: readonly TransactionType[] = [
  'income',
  'expense',
];

export class ListCategoriesQueryDto {
  @IsOptional()
  @IsIn(CATEGORY_TYPE_FILTERS)
  type?: TransactionType;
}
