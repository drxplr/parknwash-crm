import { RegionBadge } from './RegionBadge'
import { useState } from 'react'
import {
  CalendarDays,
  CarFront,
  ChevronRight,
  ChevronDown,
  Bell,
  Clock3,
  Mail,
  MapPin,
  MessageSquare,
  Pencil,
  Phone,
  Plus,
  X,
} from 'lucide-react'
import { customerColorStyle } from './customerColors'
import { ActivityHistory } from './ActivityHistory'
import { StatusBadge, PaymentBadge } from './StatusBadge'
import type { BookingEntry } from './bookingEntries'
import { buildBookingEntries, entryMoney } from './bookingEntries'
import { CustomerDetails } from './Operations'
import { Select } from './Select'
import { dayLabel, money, whatsappLink } from './model'
import { sizeLabels } from './websiteCatalog'
import type { Customer, ImportedBooking, Store, Vehicle } from './model'

type Props = {
  customer: Customer
  store: Store
  today: string
  readOnly: boolean
  onBook: (vehicleId?: string) => void
  onOpenVehicle: (id: string) => void
  onOpenBooking: (id: string) => void
  onOpenImported: (booking: ImportedBooking) => void
  onSaveCustomer: (customer: Customer) => void
  onSaveNotes: (text: string) => void
  onAddNote: (text: string) => void
  onAddVehicle: (vehicle: Vehicle) => void
}
export function CustomerProfile({
  customer: c,
  store,
  today,
  readOnly,
  onBook,
  onOpenVehicle,
  onOpenBooking,
  onOpenImported,
  onSaveCustomer,
  onSaveNotes,
  onAddNote,
  onAddVehicle,
}: Props) {
  const [tab, setTab] = useState<'Overview' | 'History' | 'Bookings'>('Overview')
  const [editing, setEditing] = useState(false),
    [addingVehicle, setAddingVehicle] = useState(false)
  const [editingNote, setEditingNote] = useState(false),
    [noteDraft, setNoteDraft] = useState(c.notes),
    [fullNote, setFullNote] = useState(false)
  const vehicles = store.vehicles.filter((v) => v.customerId === c.id)
  const vehicleIds = new Set(vehicles.map((v) => v.id))
  const bookings = store.bookings.filter((b) => vehicleIds.has(b.vehicleId))
  const entries = buildBookingEntries(store).filter((b) => b.customer.id === c.id)
  const completedEntries = entries
    .filter((b) => b.status === 'Completed')
    .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))
  const recordedValues = completedEntries.filter((b) => b.currency === 'CHF' && b.price != null)
  const bookingDays = [...new Set(entries.map((b) => b.date))].sort().reverse()
  const additionalContacts = [...new Set(c.contacts ?? [])].filter(
    (contact) =>
      contact.trim() &&
      contact !== c.contact &&
      contact !== c.contact.split(' · ')[0] &&
      contact !== c.name,
  )
  const chronological = [...bookings].sort((a, b) =>
    (a.date + a.time).localeCompare(b.date + b.time),
  )
  const next = chronological.find(
    (b) => b.date >= today && !['Completed', 'Cancelled'].includes(b.status),
  )
  const outstanding = bookings
    .filter((b) => b.status === 'Completed' && !b.paid)
    .reduce((n, b) => n + b.price, 0)
  const activities = store.activities.filter((a) => a.customerId === c.id)
  const addresses = [...new Set((c.addresses?.length ? c.addresses : [c.address]).filter(Boolean))]
  const phone = c.phone?.trim()
  const wa = whatsappLink(phone ?? '', `Hello ${c.contact.split(' · ')[0] || c.name}, `)
  const extraContact = c.contact && c.contact !== c.name ? c.contact : ''
  const longNote = c.notes.length > 120 || c.notes.split('\n').length > 2
  const initials = c.name
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
  function book(vehicleId?: string) {
    if (!vehicles.length) {
      setAddingVehicle(true)
      setEditing(false)
      return
    }
    onBook(vehicleId)
  }
  function changeTab(value: typeof tab) {
    setTab(value)
    setEditing(false)
    setAddingVehicle(false)
    setEditingNote(false)
  }
  function bookingRow(b: BookingEntry, highlight = false, showDate = true) {
    return (
      <button
        key={b.id}
        className={`client-booking ${highlight ? 'next' : ''}`}
        onClick={() => {
          if (b.live) onOpenBooking(b.live.id)
          else if (b.imported) onOpenImported(b.imported)
        }}
      >
        <span className="client-booking-date">
          {showDate && <strong>{b.date === today ? 'Today' : dayLabel(b.date)}</strong>}
          <span>{b.time}</span>
        </span>
        <span className="client-booking-description">
          <strong>{b.service.split(' · ')[0]}</strong>
          <span>{b.vehicleLabel}</span>
          {b.region && b.region !== c.region && <RegionBadge region={b.region} />}
          {b.imported && <small className="client-imported">Imported · read only</small>}
        </span>
        <span className="client-booking-state">
          <strong>{entryMoney(b)}</strong>
          <span>
            <StatusBadge status={b.status} />
            <PaymentBadge label={b.payment} />
          </span>
        </span>
        <ChevronRight size={15} />
      </button>
    )
  }
  return (
    <div className="client-profile">
      <div className="client-profile-top">
        <div className="client-identity-row">
          <span className="avatar client-avatar" style={customerColorStyle(c)}>
            {initials}
          </span>
          <div className="client-identity">
            <h2>{c.name}</h2>
            <p>
              <RegionBadge region={c.region} />
              {c.type !== 'Unclassified' && <span className="client-type">{c.type}</span>}
            </p>
          </div>
          {!readOnly && (
            <button
              className="btn small-btn client-edit"
              aria-label={`Edit ${c.name}`}
              aria-pressed={editing}
              onClick={() => {
                setEditing(!editing)
                setAddingVehicle(false)
              }}
            >
              <Pencil size={13} />
              Edit
            </button>
          )}
        </div>
        {extraContact && <p className="client-contact-name">{extraContact}</p>}
        <div className="client-contact-line">
          {!readOnly && (
            <button className="btn primary client-book-main" onClick={() => book()}>
              <CalendarDays size={14} />
              {vehicles.length ? 'Book a wash' : 'Add vehicle'}
            </button>
          )}
          {phone && (
            <a className="client-phone" href={`tel:${phone.replace(/[^+0-9]/g, '')}`}>
              <Phone size={13} />
              {phone}
            </a>
          )}

          {wa && (
            <a
              className="btn"
              href={wa}
              target="_blank"
              rel="noreferrer"
              title="Prepare a WhatsApp message"
            >
              <MessageSquare size={15} />
              WhatsApp
            </a>
          )}
          {c.email && (
            <a
              className="btn client-email"
              href={`mailto:${encodeURIComponent(c.email)}`}
              aria-label={`Email ${c.email}`}
              title={c.email}
            >
              <Mail size={15} />
              <span>{c.email}</span>
            </a>
          )}
          {!phone && !c.email && !readOnly && (
            <button className="client-text-action" onClick={() => setEditing(true)}>
              Add contact details
            </button>
          )}
        </div>
        <div className="client-tabs selection-tabs" role="group" aria-label="Customer profile view">
          {(['Overview', 'History', 'Bookings'] as const).map((t) => (
            <button
              key={t}
              aria-pressed={!editing && !addingVehicle && tab === t}
              onClick={() => changeTab(t)}
            >
              {t}
              {t === 'History' && activities.length > 0 && <span>{activities.length}</span>}
              {t === 'Bookings' && entries.length > 0 && <span>{entries.length}</span>}
            </button>
          ))}
        </div>
      </div>
      <div className="client-profile-body">
        {editing && !readOnly ? (
          <section className="client-editor">
            <div className="client-section-heading">
              <h3>Edit customer</h3>
              <button
                className="icon-btn"
                aria-label="Cancel editing customer"
                onClick={() => setEditing(false)}
              >
                <X size={16} />
              </button>
            </div>
            <CustomerDetails
              key={c.id}
              inline
              customer={c}
              defaultDays={store.settings.reminderDays}
              onCancel={() => setEditing(false)}
              onSave={(updated) => {
                onSaveCustomer(updated)
                setEditing(false)
              }}
            />
          </section>
        ) : addingVehicle && !readOnly ? (
          <AddVehicle
            customerId={c.id}
            onCancel={() => setAddingVehicle(false)}
            onSave={(v) => {
              onAddVehicle(v)
              setAddingVehicle(false)
              setTab('Overview')
            }}
          />
        ) : tab === 'History' ? (
          <ActivityHistory activities={activities} addNote={onAddNote} readOnly={readOnly} />
        ) : tab === 'Bookings' ? (
          <div className="client-booking-list">
            {bookingDays.length ? (
              bookingDays.map((day) => (
                <section key={day} className="client-booking-day">
                  <h3>
                    {dayLabel(day, {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </h3>
                  {entries
                    .filter((b) => b.date === day)
                    .sort((a, b) => a.time.localeCompare(b.time))
                    .map((b) => bookingRow(b, false, false))}
                </section>
              ))
            ) : (
              <p className="client-empty-inline">No bookings yet</p>
            )}
          </div>
        ) : (
          <>
            {next ? (
              <section className="client-next">
                <div className="client-section-heading">
                  <h3>{next.status === 'In progress' ? 'Current wash' : 'Next booking'}</h3>
                </div>
                {bookingRow(
                  entries.find((b) => b.live?.id === next.id)!,
                  true,
                )}
              </section>
            ) : null}
            {outstanding > 0 && (
              <button className="client-payment-alert" onClick={() => changeTab('Bookings')}>
                {money(outstanding)} unpaid · completed washes
                <ChevronRight size={14} />
              </button>
            )}
            {(c.notes.trim() || editingNote) && (
              <section className="client-note">
                <div className="client-section-heading">
                  <h3>
                    <MessageSquare size={13} />
                    Visit notes
                  </h3>
                  {!readOnly && !editingNote && (
                    <button
                      className="client-text-action"
                      onClick={() => {
                        setNoteDraft(c.notes)
                        setEditingNote(true)
                      }}
                    >
                      Edit
                    </button>
                  )}
                </div>
                {editingNote ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      onSaveNotes(noteDraft.trim())
                      setEditingNote(false)
                    }}
                  >
                    <textarea
                      autoFocus
                      aria-label="Customer visit notes"
                      rows={3}
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                    />
                    <div className="client-form-actions">
                      <button
                        className="btn small-btn"
                        type="button"
                        onClick={() => setEditingNote(false)}
                      >
                        Cancel
                      </button>
                      <button className="btn primary small-btn" disabled={noteDraft === c.notes}>
                        Save note
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <p className={!longNote || fullNote ? '' : 'client-note-preview'}>{c.notes}</p>
                    {longNote && (
                      <button className="client-text-action" onClick={() => setFullNote(!fullNote)}>
                        {fullNote ? 'Show less' : 'Read full note'}
                      </button>
                    )}
                  </>
                )}
              </section>
            )}
            <section className="client-vehicles">
              <div className="client-section-heading">
                <h3>
                  Vehicles <span>{vehicles.length}</span>
                </h3>
                {!readOnly && vehicles.length > 0 && (
                  <button
                    className="client-text-action"
                    onClick={() => {
                      setAddingVehicle(true)
                      setEditing(false)
                    }}
                  >
                    <Plus size={13} />
                    Add vehicle
                  </button>
                )}
              </div>
              {vehicles.map((v) => (
                <article key={v.id} className="client-vehicle-row">
                  <button
                    className="client-vehicle-open"
                    onClick={() => onOpenVehicle(v.id)}
                    aria-label={`Open ${v.model}`}
                  >
                    <span className="client-car-symbol">
                      <CarFront size={21} />
                    </span>
                    <span className="client-car-description">
                      <strong>
                        {v.model}
                        <small
                          className={`client-size ${v.notes.startsWith('[Size review]') ? 'needs-review' : ''}`}
                        >
                          {sizeLabels[v.size] ?? 'Size needed'}
                        </small>
                      </strong>
                      <span>
                        {[v.plate, v.color].filter(Boolean).join(' · ') || 'Add vehicle details'}
                      </span>
                      {v.notes.startsWith('[Size review]') && (
                        <small className="client-size-review">Confirm size before booking</small>
                      )}
                    </span>
                    <ChevronRight size={14} />
                  </button>
                </article>
              ))}
              {!vehicles.length && (
                <p className="client-empty-inline">Add a vehicle to start booking.</p>
              )}
            </section>
            <section className="client-location-notes">
              <section className="client-addresses">
                <div className="client-section-heading">
                  <h3>Service address{addresses.length > 1 ? 'es' : ''}</h3>
                  {!readOnly && (
                    <button className="client-text-action" onClick={() => setEditing(true)}>
                      {addresses.length ? 'Edit' : 'Add'}
                    </button>
                  )}
                </div>
                {addresses.map((address, i) => (
                  <p key={address}>
                    <MapPin size={15} />
                    <span>
                      {address}
                      {addresses.length > 1 && i === 0 && <small>Primary</small>}
                    </span>
                  </p>
                ))}
                {!addresses.length && <p className="client-empty-inline">Address not added</p>}
              </section>
              {!c.notes.trim() && !editingNote && !readOnly && (
                <button
                  className="client-add-note"
                  onClick={() => {
                    setNoteDraft('')
                    setEditingNote(true)
                  }}
                >
                  <Plus size={14} />
                  Add visit note
                </button>
              )}
            </section>
            <div className="client-secondary-group">
              {completedEntries.length > 0 && (
                <details className="client-secondary">
                  <summary>
                    <Clock3 size={16} />
                    <span>Visit summary</span>
                    <small>{completedEntries.length} completed</small>
                    <ChevronDown size={14} />
                  </summary>
                  <dl className="client-summary-facts">
                    <div>
                      <dt>Last wash</dt>
                      <dd>
                        {dayLabel(completedEntries[0].date, {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </dd>
                    </div>
                    <div>
                      <dt>Recorded value · CHF</dt>
                      <dd>
                        {recordedValues.length
                          ? money(recordedValues.reduce((n, b) => n + b.price!, 0))
                          : 'Not recorded'}
                      </dd>
                    </div>
                    {completedEntries.some((b) => b.price == null || b.currency !== 'CHF') && (
                      <div>
                        <dt>Note</dt>
                        <dd>Only recorded CHF prices are included.</dd>
                      </div>
                    )}
                  </dl>
                </details>
              )}
              <details className="client-secondary">
                <summary>
                  <Bell size={16} />
                  <span>{additionalContacts.length ? 'Contacts & reminders' : 'Reminders'}</span>
                  <small>
                    {c.unsubscribed ? 'Off' : c.whatsappOptIn ? 'Opted in' : 'Not opted in'}
                  </small>
                  <ChevronDown size={14} />
                </summary>
                <div>
                  {additionalContacts.map((contact, i) => (
                    <p key={contact}>
                      <span>Other contact{i ? ` ${i + 1}` : ''}</span>
                      {contact}
                    </p>
                  ))}
                  <p>
                    <span>Wash interval</span>
                    {c.reminderDays ?? store.settings.reminderDays} days
                  </p>
                </div>
              </details>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
function AddVehicle({
  customerId,
  onSave,
  onCancel,
}: {
  customerId: string
  onSave: (v: Vehicle) => void
  onCancel: () => void
}) {
  const [size, setSize] = useState('')
  return (
    <form
      className="client-add-vehicle"
      onSubmit={(e) => {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        const model = String(data.get('model') ?? '').trim()
        if (!model) return
        onSave({
          id: crypto.randomUUID(),
          customerId,
          model,
          plate: String(data.get('plate') ?? '').trim(),
          color: String(data.get('color') ?? '').trim(),
          size,
          notes: '',
        })
      }}
    >
      <h3>Add vehicle</h3>
      <label className="field">
        Vehicle / item name
        <input autoFocus name="model" required placeholder="e.g. Porsche Cayenne, camper or sofa" />
      </label>
      <div className="form-grid">
        <label className="field">
          Registration
          <input name="plate" placeholder="Optional" />
        </label>
        <label className="field">
          Size
          <Select
            aria-label="New vehicle size"
            value={size}
            onChange={(e) => setSize(e.target.value)}
          >
            <option value="">Not set</option>
            <option value="Compact">S</option>
            <option value="Sedan">M</option>
            <option value="SUV">XL</option>
            <option value="Custom">Custom · camper, sofa, other</option>
          </Select>
        </label>
      </div>
      <label className="field">
        Colour
        <input name="color" placeholder="Optional" />
      </label>
      <div className="client-form-actions">
        <button className="btn" type="button" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn primary">Add vehicle</button>
      </div>
    </form>
  )
}
