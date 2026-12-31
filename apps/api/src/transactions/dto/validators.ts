// Checks for values that pass the usual validators and that the database cannot
// store, so they are a 400 and not a database error.

import {
  buildMessage,
  ValidateBy,
  type ValidationOptions,
} from 'class-validator';

const AT_MOST_TWO_DECIMALS = /^-?\d+(\.\d{1,2})?$/;
const LONE_SURROGATE = /\p{Cs}/u;

/**
 * A finite number with at most two decimals. IsNumber({ maxDecimalPlaces })
 * throws on a number that JavaScript writes with an exponent, such as 1e-7,
 * and the request ended as a 500.
 */
export function IsMoneyNumber(options?: ValidationOptions): PropertyDecorator {
  return ValidateBy(
    {
      name: 'isNumber',
      validator: {
        validate: (value: unknown) =>
          typeof value === 'number' && AT_MOST_TWO_DECIMALS.test(String(value)),
        defaultMessage: buildMessage(
          (prefix) =>
            `${prefix}$property must be a number with at most two decimals`,
          options,
        ),
      },
    },
    options,
  );
}

/** Text that Postgres can store: no NUL character and no half of a surrogate pair. */
export function IsStorableText(options?: ValidationOptions): PropertyDecorator {
  return ValidateBy(
    {
      name: 'isStorableText',
      validator: {
        validate: (value: unknown) =>
          typeof value === 'string' &&
          !value.includes('\0') &&
          !LONE_SURROGATE.test(value),
        defaultMessage: buildMessage(
          (prefix) => `${prefix}$property must not contain invalid characters`,
          options,
        ),
      },
    },
    options,
  );
}
