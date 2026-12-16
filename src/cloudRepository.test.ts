import { describe, expect, it } from 'vitest'
import { snapshotToStore, storeChanges } from './cloudRepository'
import type { Snapshot } from './cloudRepository'
import { buildBookingEntries, overviewWeekEntries } from './bookingEntries'
const fixture = (): Snapshot => ({
  workspace: { id: 'workspace', revision: 1, reminder_days: 30, appointment_hours: 24 },
  role: 'admin',
  regions: [{ id: 'region', name: 'Geneva', enabled: true }],
  staff: [{ id: 'staff', name: 'Test Team', region_id: 'region', active: true }],
  services: [{ id: 'service', name: 'Wash', duration_minutes: 60, active: true }],
  prices: [{ service_id: 'service', vehicle_size: 'SUV', price_chf: 80 }],
  customers: [
    {
      id: 'customer',
      name: 'Example Customer',
      type: 'Private',
      region_id: 'region',
      notes: '',
      color_key: 'blue',
    },
  ],
  contacts: [
    {
      id: 'contact',
      customer_id: 'customer',
      name: 'Primary',
      role: '',
      email: 'primary@example.test',
      phone: '+41000000000',
      is_primary: true,
    },
    {
      id: 'contact2',
      customer_id: 'customer',
      name: 'Accounts',
      role: 'Billing',
      email: 'accounts@example.test',
      phone: '+41000000001',
      is_primary: false,
    },
  ],
  addresses: [
    {
      id: 'address',
      customer_id: 'customer',
      address: 'Example address',
      label: 'Home',
      is_primary: true,
    },
  ],
  vehicles: [
    {
      id: 'vehicle',
      customer_id: 'customer',
      make: 'Example',
      model: 'Car',
      registration: 'TEST1',
      size: 'SUV',
      notes: '',
      source_vehicle_name: 'Original source',
      year: 2020,
    },
  ],
  bookings: [
    {
      id: 'booking',
      vehicle_id: 'vehicle',
      service_id: 'service',
      starts_at: '2026-03-29T08:00:00Z',
      ends_at: '2026-03-29T09:00:00Z',
      status: 'Confirmed',
      price_chf: 80,
      address: 'Example address',
      notes: '',
      arrival_window_minutes: 30,
    },
  ],
  assignments: [{ booking_id: 'booking', staff_id: 'staff' }],
  activities: [],
  messages: [],
})
describe('cloud repository preserves operational data', () => {
  it('saves the booking service region without moving the customer or reusing the wrong regional team', () => {
    const snapshot = fixture()
    snapshot.bookings[0].region_id = 'region'
    snapshot.regions.push({ id: 'ticino', name: 'Ticino', enabled: true })
    snapshot.staff.push({
      id: 'ticino-washer',
      name: 'Fictional Ticino washer',
      region_id: 'ticino',
      active: true,
      roles: ['washer'],
    })
    snapshot.bookings[0].service_id = null
    const before = snapshotToStore(snapshot),
      after = structuredClone(before)
    expect(before.bookings[0].region).toBe('Geneva')
    after.bookings[0].region = 'Ticino'
    after.bookings[0].staffIds = ['ticino-washer']
    after.bookings[0].address = 'Fictional Ticino service address'
    const changes = storeChanges(snapshot, before, after)
    expect(changes.find((change) => change.table === 'crm_bookings')?.row).toMatchObject({
      region_id: 'ticino',
      service_id: null,
      address: 'Fictional Ticino service address',
    })
    expect(changes.some((change) => change.table === 'crm_customers')).toBe(false)
    expect(
      changes.find((change) => change.table === 'crm_booking_staff' && change.mode === 'delete')
        ?.row.staff_id,
    ).toBe('staff')
    expect(
      changes.find((change) => change.table === 'crm_booking_staff' && change.mode !== 'delete')
        ?.row.staff_id,
    ).toBe('ticino-washer')
    expect(after.customers[0].region).toBe('Geneva')
    expect(buildBookingEntries(after)[0].region).toBe('Ticino')
  })
  it('round-trips custom objects and agreed quotes without attaching a package or changing catalogue prices', () => {
    const snapshot = fixture()
    snapshot.bookings[0].service_id = null
    snapshot.bookings[0].price_chf = 137.5
    snapshot.vehicles[0].size = 'Custom'
    snapshot.vehicles[0].model = 'Camper'
    const before = snapshotToStore(snapshot),
      after = structuredClone(before)
    expect(before.bookings[0].service).toBe('Custom service')
    expect(before.vehicles[0].size).toBe('Custom')
    after.bookings[0].price = 215.25
    after.bookings[0].duration = 90
    const changes = storeChanges(snapshot, before, after)
    expect(changes.find((c) => c.table === 'crm_bookings')?.row).toMatchObject({
      service_id: null,
      price_chf: 215.25,
      ends_at: '2026-03-29T09:30:00.000Z',
    })
    expect(changes.some((c) => ['crm_services', 'crm_service_prices'].includes(c.table))).toBe(
      false,
    )
  })
  it('maps Swiss DST dates without shifting appointments', () => {
    const s = fixture()
    expect(snapshotToStore(s).bookings[0]).toMatchObject({
      date: '2026-03-29',
      time: '10:00',
      duration: 60,
    })
    s.bookings[0].starts_at = '2026-10-25T08:00:00Z'
    s.bookings[0].ends_at = '2026-10-25T09:00:00Z'
    expect(snapshotToStore(s).bookings[0]).toMatchObject({
      date: '2026-10-25',
      time: '09:00',
      duration: 60,
    })
  })
  it('editing notes leaves every contact, address and imported vehicle field alone', () => {
    const s = fixture(),
      before = snapshotToStore(s),
      after = structuredClone(before)
    after.customers[0].notes = 'New note'
    const changes = storeChanges(s, before, after)
    expect(changes.map((c) => c.table)).toEqual(['crm_customers'])
    after.vehicles[0].notes = 'Vehicle note'
    const car = storeChanges(s, before, after).find((c) => c.table === 'crm_vehicles')!.row
    expect(car).toMatchObject({ make: 'Example', model: 'Car', notes: 'Vehicle note' })
    expect(car).not.toHaveProperty('year')
    expect(car).not.toHaveProperty('source_vehicle_name')
  })
  it('retains secondary-contact email and phone when updating the primary phone', () => {
    const s = fixture(),
      before = snapshotToStore(s),
      after = structuredClone(before)
    after.customers[0].phone = '+41000000002'
    const contacts = storeChanges(s, before, after).filter((c) => c.table === 'crm_contacts')
    expect(contacts.find((c) => c.row.id === 'contact2')?.row).toMatchObject({
      email: 'accounts@example.test',
      phone: '+41000000001',
    })
  })
  it('does not resurrect an address when the final address is removed', () => {
    const s = fixture(),
      before = snapshotToStore(s),
      after = structuredClone(before)
    after.customers[0].address = ''
    after.customers[0].addresses = []
    expect(storeChanges(s, before, after).filter((c) => c.table === 'crm_addresses')).toEqual([
      { table: 'crm_addresses', mode: 'delete', row: { id: 'address' } },
    ])
  })
  it('builds one booking/assignment/history batch and keeps the quote fixed', () => {
    const s = fixture(),
      before = snapshotToStore(s),
      after = structuredClone(before)
    after.bookings[0].time = '11:00'
    after.activities.push({
      id: 'event',
      customerId: 'customer',
      vehicleId: 'vehicle',
      bookingId: 'booking',
      at: new Date().toISOString(),
      title: 'Rescheduled',
      text: 'New time',
      kind: 'booking',
      author: 'Untrusted author',
    })
    const batch = storeChanges(s, before, after)
    expect(batch.map((c) => c.table)).toEqual([
      'crm_booking_staff',
      'crm_bookings',
      'crm_booking_staff',
      'crm_activities',
    ])
    expect(batch[1].row).toMatchObject({
      starts_at: '2026-03-29T09:00:00.000Z',
      ends_at: '2026-03-29T10:00:00.000Z',
      price_chf: 80,
    })
    expect(batch[3].row).not.toHaveProperty('actor_id')
  })
  it('keeps incomplete imported fields unknown and requires admin for settings', () => {
    const s = fixture()
    s.customers[0].region_id = null
    s.vehicles[0].size = null
    const before = snapshotToStore(s)
    expect(before.customers[0].region).toBe('Unassigned')
    expect(before.vehicles[0].size).toBe('')
    const after = structuredClone(before)
    after.settings.reminderDays = 45
    s.role = 'editor'
    expect(() => storeChanges(s, before, after)).toThrow('Only administrators')
  })
})

describe('Overview historical schedule', () => {
  it('includes live and imported past visits, deduplicates sources and applies region/staff filters', () => {
    const store = snapshotToStore(fixture())
    store.bookings[0].date = '2026-10-12'
    store.bookings[0].status = 'Completed'
    const imported = {
      id: 'old-visit',
      sourceId: 'old-source',
      customerId: store.customers[0].id,
      date: '2026-10-13',
      time: '10:00',
      vehicleLabel: 'Fictional imported car',
      service: 'Historical wash',
      status: 'completed',
      noShow: false,
      region: 'Geneva' as const,
      price: null,
      currency: 'CHF',
      paymentStatus: null,
      amountPaid: null,
      balanceDue: null,
      address: '',
      notes: '',
    }
    store.importedBookings = [
      imported,
      { ...imported, id: 'duplicate' },
      { ...imported, id: 'cancelled', sourceId: 'cancelled', status: 'cancelled' },
      { ...imported, id: 'outside', sourceId: 'outside', date: '2026-10-20' },
    ]
    const entries = buildBookingEntries(store)
    const week = (region = 'All regions', staff = 'All staff') =>
      overviewWeekEntries(entries, '2026-10-12', '2026-10-18', region, staff)
    expect(week().map((b) => b.date)).toEqual(['2026-10-12', '2026-10-13'])
    expect(week()[1].imported?.id).toBe('old-visit')
    expect(week()[1].durationKnown).toBe(false)
    expect(week()[1].price).toBeNull()
    expect(week('Geneva')).toHaveLength(2)
    expect(week('Ticino')).toHaveLength(0)
    expect(week('All regions', 'staff')).toHaveLength(1)
    expect(week('All regions', 'staff')[0].live).toBeDefined()
  })
})
