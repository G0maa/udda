import type { MonetaryDto } from '../schemas/monetary.schema'

/** Rescales an amount to a higher precision. */
export function toPrecision(value: MonetaryDto, precision: number): MonetaryDto {
  if (value.precision > precision) {
    throw new Error(`precision ${value.precision} exceeds ${precision}`)
  }
  return { amount: value.amount * 10 ** (precision - value.precision), currency: value.currency, precision }
}

export function formatMoney(value: MonetaryDto, locale: string): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency: value.currency }).format(value.amount / 10 ** value.precision)
}
