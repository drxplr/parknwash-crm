import type { SupabaseClient } from '@supabase/supabase-js'

export type PromoInput = {
  code: string
  discount_type: 'percent' | 'amount'
  discount_percent: number | null
  discount_amount_chf: number | null
  packages: string[]
  regions: string[]
  first_wash_only: boolean
  enabled: boolean
  starts_at: string | null
  ends_at: string | null
}
export type Promo = PromoInput & { id: string; revision: number; updated_at: string }
export type PromoApi = {
  list: () => Promise<Promo[]>
  save: (draft: PromoInput, previous?: Promo) => Promise<Promo>
}
const fields =
  'id,code,discount_type,discount_percent,discount_amount_chf,packages,regions,first_wash_only,enabled,starts_at,ends_at,revision,updated_at'
export function createPromoApi(client: SupabaseClient, workspaceId: string): PromoApi {
  return {
    async list() {
      const result = await client
        .from('crm_promo_codes')
        .select(fields)
        .eq('workspace_id', workspaceId)
        .order('code')
      if (result.error)
        throw new Error('Could not load promo codes. Check your access and try again.')
      return result.data as Promo[]
    },
    async save(draft, previous) {
      const values: PromoInput = {
        code: draft.code.trim().toLowerCase(),
        discount_type: draft.discount_type,
        discount_percent: draft.discount_type === 'percent' ? draft.discount_percent : null,
        discount_amount_chf: draft.discount_type === 'amount' ? draft.discount_amount_chf : null,
        packages: draft.packages,
        regions: draft.regions,
        first_wash_only: draft.first_wash_only,
        enabled: draft.enabled,
        starts_at: draft.starts_at,
        ends_at: draft.ends_at,
      }
      const result = previous
        ? await client
            .from('crm_promo_codes')
            .update(values)
            .eq('workspace_id', workspaceId)
            .eq('id', previous.id)
            .eq('revision', previous.revision)
            .select(fields)
            .maybeSingle()
        : await client
            .from('crm_promo_codes')
            .insert({ ...values, workspace_id: workspaceId })
            .select(fields)
            .single()
      if (result.error)
        throw new Error(
          result.error.code === '23505'
            ? 'This code already exists.'
            : result.error.code === '42501'
              ? 'You do not have access to manage promo codes.'
              : 'Could not save this code. Check the fields and try again.',
        )
      if (!result.data)
        throw new Error(
          'This code changed in another session or your access was removed. Refresh before saving again.',
        )
      return result.data as Promo
    },
  }
}

export function promoLabel(
  promo: Pick<PromoInput, 'discount_type' | 'discount_percent' | 'discount_amount_chf'>,
) {
  return promo.discount_type === 'amount'
    ? `CHF ${(promo.discount_amount_chf ?? 0).toLocaleString('en-CH', { maximumFractionDigits: 2 })}`
    : `${promo.discount_percent ?? 0}%`
}
export function promoDiscount(
  subtotal: number,
  promo: Pick<PromoInput, 'discount_type' | 'discount_percent' | 'discount_amount_chf'>,
) {
  const cents = Math.max(0, Math.round(subtotal * 100))
  const reduction =
    promo.discount_type === 'amount'
      ? Math.round((promo.discount_amount_chf ?? 0) * 100)
      : Math.round((cents * (promo.discount_percent ?? 0)) / 100)
  return Math.min(cents, Math.max(0, reduction)) / 100
}
