import { ChevronRight } from 'lucide-react'
import type { BookingEntry } from './bookingEntries'
import { entryMoney } from './bookingEntries'
import type { ImportedBooking, Store } from './model'
import { RegionBadge } from './RegionBadge'
import { PaymentBadge, StatusBadge } from './StatusBadge'
import { bookingWorkTime, formatWorkTime } from './workTimeModel'

export function OverviewAgenda({
  entries,
  store,
  onOpenLive,
  onOpenImported,
}: {
  entries: BookingEntry[]
  store: Store
  onOpenLive: (id: string) => void
  onOpenImported: (booking: ImportedBooking) => void
}) {
  return (
    <ul className="overview-agenda" aria-label="Day appointments">
      {entries.map((b) => {
        const actual = b.live ? bookingWorkTime(store, b.live.id) : null
        const team = b.staffIds
          .map((id) => store.settings.staff.find((s) => s.id === id)?.name)
          .filter(Boolean)
          .join(', ')
        return (
          <li key={b.id}>
            <button
              className="overview-visit"
              onClick={() => {
                if (b.live) onOpenLive(b.live.id)
                else if (b.imported) onOpenImported(b.imported)
              }}
              aria-label={`${b.time}, ${b.customer.name}, ${b.vehicleLabel}, ${b.status}`}
            >
              <span className="overview-visit-time">
                <time dateTime={`${b.date}T${b.time}`}>{b.time}</time>
                <small>{b.durationKnown ? formatWorkTime(b.duration) : '—'}</small>
              </span>
              <span className="overview-visit-body">
                <span className="overview-visit-customer">
                  <strong>{b.customer.name}</strong>
                  <span>{b.vehicleLabel}</span>
                </span>
                <span className="overview-visit-meta">
                  <span>{b.service.split(' · ')[0]}</span>
                  <RegionBadge region={b.region ?? 'Unassigned'} />
                  {team && <span>{team}</span>}
                  {b.imported && (
                    <span className="overview-visit-source">Imported · read only</span>
                  )}
                </span>
                {!!actual?.entered && actual.source !== 'planned' && (
                  <small className="overview-visit-actual">
                    Actual {formatWorkTime(actual.minutes)}
                  </small>
                )}
              </span>
              <span className="overview-visit-result">
                <strong>{entryMoney(b)}</strong>
                <span className="overview-visit-badges">
                  <StatusBadge status={b.status} />
                  <PaymentBadge label={b.payment} />
                </span>
              </span>
              <ChevronRight className="overview-visit-arrow" size={14} aria-hidden="true" />
            </button>
          </li>
        )
      })}
    </ul>
  )
}
