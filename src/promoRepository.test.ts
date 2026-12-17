import { describe, expect, it } from 'vitest'
import { promoDiscount, promoLabel } from './promoRepository'
describe('Promo discount amounts', () => {
  it('keeps percentages and rounds in currency cents', () => {
    const p = { discount_type: 'percent' as const, discount_percent: 15, discount_amount_chf: null }
    expect(promoDiscount(119.99, p)).toBe(18)
    expect(promoLabel(p)).toBe('15%')
  })
  it('deducts a fixed CHF amount once and caps it at the subtotal', () => {
    const p = {
      discount_type: 'amount' as const,
      discount_percent: null,
      discount_amount_chf: 20.5,
    }
    expect(promoDiscount(100, p)).toBe(20.5)
    expect(promoDiscount(10, p)).toBe(10)
    expect(promoDiscount(0, p)).toBe(0)
    expect(promoLabel(p)).toBe('CHF 20.5')
  })
})
