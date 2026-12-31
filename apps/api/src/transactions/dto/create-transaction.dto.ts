// src/transactions/dto/create-transaction.dto.ts
// [F-ID: SRC-TRANSACTIONS-DTO-CREATE-01]
// @version 1.4.0
// @changelog 1.4.0 — A description of spaces only is a 400; it was stored empty.
// @changelog 1.3.0 — An amount written with an exponent (1e-7) and a description
//   with characters that Postgres cannot store are a 400; both were a 500.
// @changelog 1.2.0 — occurredAt is a calendar date (YYYY-MM-DD) that exists,
//   like the column it fills (date). A full date and time was accepted before.
// @changelog 1.1.0 — amount has an upper bound (the largest value of
//   numeric(12,2)) and at most two decimals, so an invalid value is a 400 and
//   not a database error.
// @changelog 1.0.0 — Input validation for POST /transactions.
//   category_id is NOT accepted in the body -- it's assigned by
//   the AI (or falls back to "Otros"). TransactionType lives in
//   ai-provider.interface and isn't redeclared here.

import {
  IsDateString,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsPositive,
  IsString,
  Matches,
  Max,
  MaxLength,
} from 'class-validator';
import { TransactionType } from '../../ai/ai-provider.interface.js';
import { IsMoneyNumber, IsStorableText } from './validators.js';

// The largest value of the column numeric(12,2).
export const MAX_AMOUNT = 9_999_999_999.99;

export class CreateTransactionDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(280)
  @Matches(/\S/, { message: 'description must not be blank' })
  @IsStorableText()
  description!: string;

  @IsMoneyNumber()
  @IsPositive()
  @Max(MAX_AMOUNT)
  amount!: number;

  @IsIn(['income', 'expense'])
  type!: TransactionType;

  // The date of the transaction. Without it, the API uses the current date in
  // UTC; the web app always sends the local date of the user.
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  occurredAt?: string;
}
