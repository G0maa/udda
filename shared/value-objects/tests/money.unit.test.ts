import { describe, expect, it } from 'vitest'
import { formatMoney, toPrecision } from '../money'

describe('toPrecision', () => {
  it('scales up to the stored precision', () => {
    expect(toPrecision({ amount: 1250, currency: 'EUR', precision: 2 }, 4)).toEqual({ amount: 125000, currency: 'EUR', precision: 4 })
  })
  it('refuses to lose digits', () => {
    expect(() => toPrecision({ amount: 12345, currency: 'EUR', precision: 5 }, 4)).toThrow('precision 5 exceeds 4')
  })
})

describe('formatMoney', () => {
  it('formats with the locale and currency', () => {
    expect(formatMoney({ amount: 125000, currency: 'EUR', precision: 4 }, 'nl-BE')).toBe('€\u00A012,50') // Intl separates the symbol with a no-break space
  })
})
