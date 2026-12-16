import { createClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { crmDatabaseOptions, isRevisionConflict } from './requestPolicy'

describe('CRM saves are never automatically replayed', () => {
  it.each([400, 409, 503, 504])('sends one RPC request on HTTP %s', async (status) => {
    const fetch = vi.fn(
      async () =>
        new Response(
          JSON.stringify({ code: 'PNW01', message: 'Data changed. Reload before saving again.' }),
          { status, headers: { 'Content-Type': 'application/json' } },
        ),
    )
    const client = createClient('https://crm.example.test', 'sb_publishable_fake', {
      db: crmDatabaseOptions,
      accessToken: async () => 'synthetic-test-token',
      global: { fetch },
    })
    const result = await client.rpc('crm_commit', {
      ws: 'synthetic-workspace',
      expected_revision: 1,
      changes: [],
    })
    expect(result.error).toBeTruthy()
    expect(fetch).toHaveBeenCalledTimes(1)
  })
  it('does not replay a write after losing its response', async () => {
    const fetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    })
    const client = createClient('https://crm.example.test', 'sb_publishable_fake', {
      db: crmDatabaseOptions,
      accessToken: async () => 'synthetic-test-token',
      global: { fetch },
    })
    const result = await client.rpc('crm_save_booking_work_time', {
      ws: 'synthetic-workspace',
      job: 'synthetic-job',
      actual_minutes: 90,
      expected_revision: 1,
    })
    expect(result.error).toBeTruthy()
    expect(fetch).toHaveBeenCalledTimes(1)
  })
  it('recognizes safe and legacy revision errors without confusing permissions/validation failures', () => {
    expect(isRevisionConflict({ code: 'PNW01' })).toBe(true)
    expect(isRevisionConflict({ code: '40001' })).toBe(true)
    expect(isRevisionConflict({ code: '42501' })).toBe(false)
    expect(isRevisionConflict({ code: 'P0001' })).toBe(false)
    expect(isRevisionConflict(null)).toBe(false)
  })
})
