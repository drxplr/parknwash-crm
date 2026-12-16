import { Reports } from './Reports'
import type { ReportsApi } from './reportModel'
import { StatusBadge, PaymentBadge } from './StatusBadge'
import { WorkTimeEditor, WorkTimeSummary } from './WorkTime'
import type { WorkTimeSave } from './workTimeModel'
import { BookingCustomerSearch } from './BookingCustomerSearch'
import './Overview.css'
import { OverviewAgenda } from './OverviewAgenda'
import './NewBooking.css'
import { WasherWorkspace } from './WasherWorkspace'
import { canAssignWash } from './teamRoles'
import { RegionBadge } from './RegionBadge'
import { CustomerProfile } from './CustomerProfile'
import { ActivityHistory } from './ActivityHistory'
import { PageHeader } from './PageHeader'
import { PromoCodes } from './PromoCodes'
import type { PromoApi } from './promoRepository'
import { DatePicker } from './DatePicker'
import { serviceFits, sizeLabels, CUSTOM_SERVICE, customService } from './websiteCatalog'
import { ScheduleCalendar } from './Calendar'
import type { BookingStart } from './Calendar'
import { startOfWeek, calendarRangeLabel, bookingRange, shiftCalendarDate } from './calendarModel'
import type { CalendarRange } from './calendarModel'
import { Select } from './Select'
import { customerColorStyle } from './customerColors'
import { Messages, Settings } from './Operations'
import { buildBookingEntries, entryStatusMatches, overviewWeekEntries } from './bookingEntries'
import { UnifiedBookingList, ImportedVisitDetails } from './UnifiedBookings'
import type { WhatsAppTestApi } from './WhatsAppTest'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import {
  ChartNoAxesCombined,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CarFront,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Command,
  LayoutDashboard,
  MapPin,
  MessageSquare,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Users,
  X,
  Building2,
  Leaf,
  PanelLeftClose,
  Tag,
  RotateCcw,
} from 'lucide-react'
import {
  addDays,
  dayLabel,
  DEMO_DATE,
  loadStore,
  matches,
  money,
  overlaps,
  createDemoStore,
  tariff,
  statuses,
  STORAGE_KEY,
  customerTypeLabel,
  swissToday,
} from './model'
import type {
  Activity,
  Booking,
  Customer,
  ImportedBooking,
  Region,
  Status,
  Store,
  Vehicle,
} from './model'
type Page =
  | 'Overview'
  | 'Bookings'
  | 'Customers'
  | 'Messages'
  | 'Settings'
  | 'My washes'
  | 'Promo codes'
  | 'Reports'
type Detail = { kind: 'booking' | 'customer' | 'vehicle'; id: string } | null
const initials = (name: string) =>
  name
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
function Badge({ status }: { status: Status }) {
  return <StatusBadge status={status} />
}

function Avatar({
  name,
  small = false,
  customer,
}: {
  name: string
  small?: boolean
  customer?: Customer
}) {
  return (
    <span
      style={customer ? customerColorStyle(customer) : undefined}
      className={`avatar ${small ? 'small' : ''} ${customer ? 'client-avatar' : ''}`}
    >
      {initials(name)}
    </span>
  )
}
function Empty({
  title = 'Nothing here yet',
  text = 'Try a different search or filter.',
}: {
  title?: string
  text?: string
}) {
  return (
    <div className="empty">
      <Search size={25} />
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  )
}
function Dialog({
  children,
  onClose,
  title,
  wide = false,
  className = '',
}: {
  children: ReactNode
  onClose: () => void
  title: string
  wide?: boolean
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null),
    closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    const previous = document.activeElement as HTMLElement
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    ref.current?.focus()
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('[data-select-menu]')) {
        e.preventDefault()
        e.stopImmediatePropagation()
        closeRef.current()
      }
      if (e.key === 'Tab') {
        const els = Array.from(
          ref.current?.querySelectorAll<HTMLElement>(
            'button:not(:disabled),a[href],input,textarea,summary,[tabindex="0"]',
          ) ?? [],
        ).filter((el) => el.getClientRects().length > 0)
        if (!els?.length) return
        const first = els[0],
          last = els[els.length - 1]
        if (
          e.shiftKey &&
          (document.activeElement === first || document.activeElement === ref.current)
        ) {
          e.preventDefault()
          last.focus()
        } else if (
          !e.shiftKey &&
          (document.activeElement === last || document.activeElement === ref.current)
        ) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', key, true)
    return () => {
      document.body.style.overflow = before
      document.removeEventListener('keydown', key, true)
      previous?.focus()
    }
  }, [])
  return (
    <div
      className={`overlay ${wide ? 'centered' : ''}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`${wide ? 'modal' : 'drawer'} ${className}`}
      >
        <div className="dialog-top">
          <span>{title}</span>
          <button className="icon-btn" aria-label="Close dialog" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
export interface CloudMode {
  reports?: ReportsApi
  promos?: PromoApi
  bigDawg?: boolean
  developer?: boolean
  whatsapp?: WhatsAppTestApi
  washerStaffId?: string
  saveWorkTime: (id: string, minutes: number | null) => Promise<Store>
  washStatus: (id: string, status: 'In progress' | 'Completed') => Promise<Store>
  initial: Store
  role: 'admin' | 'editor' | 'viewer'
  label: string
  commit: (before: Store, after: Store) => Promise<Store>
  reload: () => Promise<void>
  signOut: () => void
}
export default function App({ cloud }: { cloud?: CloudMode }) {
  const saveActualTime: WorkTimeSave = async (id, minutes) => {
    if (cloud) {
      setLocalStore(await cloud.saveWorkTime(id, minutes))
      return
    }
    setStore((s) => ({
      ...s,
      bookingWorkTime: [
        ...(s.bookingWorkTime ?? []).filter((t) => t.bookingId !== id),
        ...(minutes == null
          ? []
          : [
              {
                bookingId: id,
                minutes,
                source: 'manual' as const,
                updatedAt: new Date().toISOString(),
              },
            ]),
      ],
    }))
  }
  const today = cloud ? swissToday() : DEMO_DATE
  const [store, setLocalStore] = useState<Store>(() => cloud?.initial ?? loadStore()),
    [page, setPage] = useState<Page>('Bookings'),
    [region, setRegion] = useState<Region | 'All regions'>('All regions'),
    [staffFilter, setStaffFilter] = useState('All staff'),
    [detail, setDetail] = useState<Detail>(null),
    [searchOpen, setSearchOpen] = useState(false),
    [query, setQuery] = useState(''),
    [newBooking, setNewBooking] = useState(false),
    [bookingStart, setBookingStart] = useState<BookingStart | undefined>(),
    [toast, setToastRaw] = useState(''),
    [storageError, setStorageError] = useState(false),
    [menuOpen, setMenuOpen] = useState(false),
    [resetOpen, setResetOpen] = useState(false),
    [addCustomerOpen, setAddCustomerOpen] = useState(false)
  const [overviewDate, setOverviewDate] = useState(today)
  const [view, setView] = useState<'List' | 'Calendar'>('Calendar'),
    [date, setDate] = useState(today),
    [range, setRange] = useState<CalendarRange>('Month'),
    [status, setStatus] = useState('All statuses'),
    [customerType, setCustomerType] = useState('All customers'),
    [tableSearch, setTableSearch] = useState(''),
    [directoryView, setDirectoryView] = useState<'Customers' | 'Vehicles'>('Customers'),
    [sort, setSort] = useState('Name A–Z')
  const [importedDetail, setImportedDetail] = useState<ImportedBooking | null>(null)
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [page])
  const busy = useRef(false),
    queuedToast = useRef('')
  const [saving, setSaving] = useState(false),
    [saveError, setSaveError] = useState(''),
    [resetKey, setResetKey] = useState(0)
  const setToast = (message: string) => {
    if (busy.current) queuedToast.current = message
    else setToastRaw(message)
  }
  function setStore(update: Store | ((previous: Store) => Store)) {
    if (busy.current) return
    const proposed = typeof update === 'function' ? update(store) : update
    // Temporary bookkeeping default; paid stays editable independently afterward.
    const next = {
      ...proposed,
      bookings: proposed.bookings.map((b) =>
        b.status === 'Completed' &&
        store.bookings.find((old) => old.id === b.id)?.status !== 'Completed'
          ? { ...b, paid: true }
          : b,
      ),
    }
    if (!cloud) {
      const completed = next.bookings.filter(
        (b) =>
          b.status === 'Completed' &&
          store.bookings.find((old) => old.id === b.id)?.status !== 'Completed' &&
          !next.bookingWorkTime?.some((t) => t.bookingId === b.id),
      )
      setLocalStore(
        completed.length
          ? {
              ...next,
              bookingWorkTime: [
                ...(next.bookingWorkTime ?? []),
                ...completed.map((b) => ({
                  bookingId: b.id,
                  minutes: b.duration,
                  source: 'planned' as const,
                  updatedAt: new Date().toISOString(),
                })),
              ],
            }
          : next,
      )
      return
    }
    if (cloud.role === 'viewer') {
      setSaveError('Your account has read-only access.')
      return
    }
    busy.current = true
    queuedToast.current = ''
    setSaving(true)
    setSaveError('')
    void cloud
      .commit(store, next)
      .then((saved) => {
        setLocalStore(saved)
        setToastRaw(queuedToast.current || 'Saved')
      })
      .catch((error) => {
        setDetail(null)
        setNewBooking(false)
        setAddCustomerOpen(false)
        setResetKey((k) => k + 1)
        setSaveError(
          `Not saved. ${error instanceof Error ? error.message : 'Please reload and try again.'}`,
        )
      })
      .finally(() => {
        busy.current = false
        setSaving(false)
        queuedToast.current = ''
      })
  }
  useEffect(() => {
    if (cloud) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
  }, [store])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 3500)
    return () => clearTimeout(t)
  }, [toast])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setSearchOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  const { staff } = store.settings
  const myStaffId = cloud ? cloud.washerStaffId : staff.find((s) => canAssignWash(s))?.id
  const customer = (id: string) => store.customers.find((c) => c.id === id)!
  const vehicle = (id: string) => store.vehicles.find((v) => v.id === id)!
  const owner = (b: Booking) => customer(vehicle(b.vehicleId).customerId)
  const inRegion = (c: Customer) => region === 'All regions' || c.region === region
  const allBookingEntries = buildBookingEntries(store)
  const overviewWeekStart = startOfWeek(overviewDate)
  const overviewWeekEnd = addDays(overviewWeekStart, 6)
  const overviewWeekBookings = overviewWeekEntries(
    allBookingEntries,
    overviewWeekStart,
    overviewWeekEnd,
    region,
    staffFilter,
  )
  const overviewBookings = overviewWeekBookings.filter((b) => b.date === overviewDate)
  const pending = overviewBookings.flatMap((b) => (b.live?.status === 'Pending' ? [b.live] : []))
  const nextOverviewBookings = overviewWeekBookings
    .filter(
      (b) =>
        b.date > overviewDate &&
        (overviewWeekEnd < today ||
          (b.date >= today && !['Completed', 'In progress'].includes(b.status))),
    )
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
    .slice(0, 3)

  const overviewTeam = staff.filter(
    (s) =>
      canAssignWash(s) &&
      (region === 'All regions' || s.region === region) &&
      (staffFilter === 'All staff' || s.id === staffFilter),
  )
  const { start: rangeStart, end: rangeEnd } = bookingRange(date, range)
  const rangeLabel =
    range === 'Month'
      ? dayLabel(date, { month: 'long', year: 'numeric' })
      : range === 'Year'
        ? date.slice(0, 4)
        : calendarRangeLabel(rangeStart, rangeEnd)
  const moveRange = (direction: -1 | 1) => setDate(shiftCalendarDate(date, range, direction))
  function openImportedBooking(booking: ImportedBooking) {
    setDetail(null)
    setImportedDetail(booking)
  }
  const visibleBookings = allBookingEntries
    .filter(
      (b) =>
        (region === 'All regions' || b.region === region) &&
        (staffFilter === 'All staff' || b.staffIds.includes(staffFilter)) &&
        b.date >= rangeStart &&
        b.date <= rangeEnd &&
        entryStatusMatches(b, status),
    )
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
  const bookingFilterStatuses = [
    ...new Set([...statuses, ...allBookingEntries.map((b) => b.status)]),
  ]
  const lastVisit = (customerId: string, vehicleId?: string) =>
    [
      ...store.bookings
        .filter(
          (b) =>
            b.status === 'Completed' &&
            (vehicleId ? b.vehicleId === vehicleId : owner(b).id === customerId),
        )
        .map((b) => b.date + b.time),
      ...(store.importedBookings ?? [])
        .filter(
          (b) =>
            b.customerId === customerId &&
            (!vehicleId || b.vehicleId === vehicleId) &&
            b.status === 'completed' &&
            !b.noShow,
        )
        .map((b) => b.date + b.time),
    ]
      .sort()
      .at(-1) ?? ''
  function compareCustomers(a: Customer, b: Customer) {
    if (sort === 'Name Z–A') return b.name.localeCompare(a.name)
    if (sort === 'Region') return a.region.localeCompare(b.region) || a.name.localeCompare(b.name)
    if (sort === 'Most recent visit')
      return lastVisit(b.id).localeCompare(lastVisit(a.id)) || a.name.localeCompare(b.name)
    if (sort === 'Most vehicles')
      return (
        store.vehicles.filter((v) => v.customerId === b.id).length -
          store.vehicles.filter((v) => v.customerId === a.id).length || a.name.localeCompare(b.name)
      )
    return a.name.localeCompare(b.name)
  }
  const navigate = (p: Page) => {
    setPage(p)
    setTableSearch('')
    setMenuOpen(false)
  }
  const openCustomer = (id: string) => setDetail({ kind: 'customer', id })
  function record(b: Booking, title: string, text: string): Activity {
    return {
      id: crypto.randomUUID(),
      customerId: owner(b).id,
      vehicleId: b.vehicleId,
      bookingId: b.id,
      at: new Date().toISOString(),
      title,
      text,
      kind: title.includes('Payment') ? 'payment' : 'booking',
      author: cloud?.label ?? 'Demo manager',
    }
  }
  function updateBooking(id: string, patch: Partial<Booking>) {
    const b = store.bookings.find((x) => x.id === id)!
    const changed = { ...b, ...patch }
    const hasOverlap =
      changed.status !== 'Cancelled' &&
      store.bookings.some((x) => x.id !== id && overlaps(changed, x))
    const start = Number(changed.time.slice(0, 2)) * 60 + Number(changed.time.slice(3))
    if (start < 420 || start + changed.duration > 1200) {
      setToast('Choose a service time between 07:00 and 20:00.')
      return
    }
    const text = Object.entries(patch)
      .map(([k, v]) =>
        k === 'staffIds'
          ? `Team: ${(v as string[]).map((id) => staff.find((s) => s.id === id)?.name).join(', ')}`
          : k === 'paid'
            ? `Payment ${v ? 'received' : 'pending'}`
            : k === 'status'
              ? `Status: ${v}`
              : k === 'notes'
                ? 'Booking notes updated'
                : `${k}: ${v}`,
      )
      .join(' · ')
    setStore((s) => ({
      ...s,
      bookings: s.bookings.map((x) => (x.id === id ? changed : x)),
      activities: [
        record(b, 'paid' in patch ? 'Payment updated' : 'Booking updated', text),
        ...s.activities,
      ],
    }))
    setToast(hasOverlap ? 'Booking updated · overlaps another booking' : 'Booking updated')
  }
  function saveNotes(kind: 'customer' | 'vehicle', id: string, text: string) {
    const cId = kind === 'customer' ? id : vehicle(id).customerId
    const a: Activity = {
      id: crypto.randomUUID(),
      customerId: cId,
      vehicleId: kind === 'vehicle' ? id : undefined,
      at: new Date().toISOString(),
      title: kind === 'customer' ? 'Client notes updated' : 'Vehicle notes updated',
      text: text || 'Notes cleared.',
      kind: 'note',
      author: cloud?.label ?? 'Demo manager',
    }
    setStore((s) =>
      kind === 'customer'
        ? {
            ...s,
            customers: s.customers.map((c) => (c.id === id ? { ...c, notes: text } : c)),
            activities: [a, ...s.activities],
          }
        : {
            ...s,
            vehicles: s.vehicles.map((v) => (v.id === id ? { ...v, notes: text } : v)),
            activities: [a, ...s.activities],
          },
    )
    setToast('Notes saved')
  }
  function addNote(customerId: string, text: string, vehicleId?: string) {
    setStore((s) => ({
      ...s,
      activities: [
        {
          id: crypto.randomUUID(),
          customerId,
          vehicleId,
          at: new Date().toISOString(),
          title: 'Internal note',
          text,
          kind: 'note',
          author: cloud?.label ?? 'Demo manager',
        },
        ...s.activities,
      ],
    }))
    setToast('Note added to history')
  }
  return (
    <>
      {saving && (
        <div className="cloud-saving" role="status">
          Saving…
        </div>
      )}
      <div className="app-shell" aria-busy={saving} inert={saving}>
        {saveError && (
          <div className="cloud-error" role="alert">
            <span>{saveError}</span>
            <button className="btn small-btn" onClick={() => void cloud?.reload()}>
              Reload latest data
            </button>
            <button
              className="icon-btn"
              aria-label="Dismiss error"
              onClick={() => setSaveError('')}
            >
              <X size={16} />
            </button>
          </div>
        )}
        <aside className={`sidebar ${menuOpen ? 'mobile-open' : ''}`}>
          <button
            className="sidebar-close icon-btn"
            aria-label="Close navigation"
            onClick={() => setMenuOpen(false)}
          >
            <X size={16} />
          </button>
          <a
            className="brand"
            href="#"
            onClick={(e) => {
              e.preventDefault()
              navigate('Overview')
            }}
          >
            <div className="brand-icon">
              <img src={`${import.meta.env.BASE_URL}brand-mark.svg`} alt="" aria-hidden="true" />
            </div>
            <div>
              park n wash<span>Team workspace</span>
            </div>
          </a>
          <div className="sidebar-section">Workspace</div>
          <nav>
            {(
              [
                { name: 'Overview', icon: LayoutDashboard },
                { name: 'Bookings', icon: CalendarDays },
                { name: 'Customers', icon: Users },
                { name: 'Messages', icon: MessageSquare },
                ...(!cloud || cloud.role !== 'viewer'
                  ? [{ name: 'Reports' as const, icon: ChartNoAxesCombined }]
                  : []),
                ...(cloud?.promos ? [{ name: 'Promo codes' as const, icon: Tag }] : []),
                { name: 'Settings', icon: SlidersHorizontal },
              ] as const
            )
              .filter(({ name }) => name !== 'Settings' || !cloud || cloud.role === 'admin')
              .map(({ name, icon: Icon }) => (
                <button
                  key={name}
                  className={`nav-link ${page === name ? 'active' : ''}`}
                  aria-current={page === name ? 'page' : undefined}
                  onClick={() => navigate(name)}
                >
                  <Icon size={17} />
                  {name}
                  {name === 'Bookings' && (
                    <span className="nav-count">
                      {
                        store.bookings.filter((b) => b.date === today && b.status !== 'Cancelled')
                          .length
                      }
                    </span>
                  )}
                </button>
              ))}
            {myStaffId && (
              <button
                className={`nav-link ${page === 'My washes' ? 'active' : ''}`}
                aria-current={page === 'My washes' ? 'page' : undefined}
                onClick={() => navigate('My washes')}
              >
                <CarFront size={17} />
                My washes
              </button>
            )}
          </nav>
          <div className="sidebar-section locations-label">Regions</div>
          <div className="location-list">
            {(['Geneva', 'Ticino'] as Region[]).map((r) => (
              <button
                onClick={() => setRegion(region === r ? 'All regions' : r)}
                key={r}
                className={region === r ? 'selected' : ''}
                aria-pressed={region === r}
              >
                <span className={`location-dot ${r === 'Ticino' ? 'purple' : ''}`} />
                {r}
                <span>
                  {region === r && <Check size={14} aria-hidden="true" />}
                  {store.customers.filter((c) => c.region === r).length}
                </span>
              </button>
            ))}
          </div>
          <div className="sidebar-bottom">
            <div className="demo-card">
              <div>
                <span className="live-dot" />
                {cloud ? 'Shared workspace' : 'Demo · fictional data'}
              </div>

              <button onClick={() => (cloud ? cloud.signOut() : setResetOpen(true))}>
                {cloud ? 'Sign out' : 'Reset demo'} <RotateCcw size={12} />
              </button>
            </div>
            <div className="profile">
              <Avatar name={cloud?.label ?? 'Demo Manager'} />
              <div>
                {cloud?.label ?? 'Demo manager'}
                <span>{cloud?.role ?? 'Park n Wash team'}</span>
                {cloud?.bigDawg && (
                  <span className="account-big-dawg">
                    <span aria-hidden="true">😎</span> BIG DAWG
                  </span>
                )}
                {cloud?.developer && <span className="account-big-dawg">DEV</span>}
              </div>
              <Leaf size={17} />
            </div>
          </div>
        </aside>
        <div className="main-shell">
          <header className="topbar">
            <div className="breadcrumbs">
              <button
                className="mobile-toggle icon-btn"
                aria-label="Toggle navigation"
                onClick={() => setMenuOpen(!menuOpen)}
              >
                <PanelLeftClose size={18} />
              </button>
              <span>Workspace</span>
              <ChevronRight size={13} />
              <strong>{page}</strong>
            </div>
            <button
              className="global-search"
              aria-label="Search workspace"
              onClick={() => {
                setQuery('')
                setSearchOpen(true)
              }}
            >
              <Search size={15} />
              <span>Search anything...</span>
              <kbd>⌘ K</kbd>
            </button>
            <span className="topbar-avatar">
              {cloud?.bigDawg && (
                <span className="account-big-dawg">
                  <span aria-hidden="true">😎</span> BIG DAWG
                </span>
              )}
              {cloud?.developer && <span className="account-big-dawg">DEV</span>}
              <Avatar small name={cloud?.label ?? 'Demo Manager'} />
            </span>
          </header>
          <main className="workspace-main" data-page={page.toLowerCase()}>
            {page !== 'Promo codes' && page !== 'Reports' && (
              <PageHeader
                title={page}
                badge={!cloud ? 'Demo' : undefined}
                meta={
                  page === 'Overview'
                    ? dayLabel(overviewDate, {
                        weekday: 'long',
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })
                    : page === 'Bookings'
                      ? 'Europe/Zurich'
                      : undefined
                }
                filters={
                  page !== 'Settings' && page !== 'My washes' ? (
                    <>
                      <label className="select-wrap">
                        <MapPin size={14} />
                        <Select
                          aria-label="Filter region"
                          value={region}
                          onChange={(e) => setRegion(e.target.value as Region | 'All regions')}
                        >
                          <option>All regions</option>
                          <option>Geneva</option>
                          <option>Ticino</option>
                        </Select>
                      </label>
                      {(page === 'Overview' || page === 'Bookings') && (
                        <label className="select-wrap">
                          <Users size={14} />
                          <Select
                            aria-label="Filter staff"
                            value={staffFilter}
                            onChange={(e) => setStaffFilter(e.target.value)}
                          >
                            <option>All staff</option>
                            {staff
                              .filter(
                                (s) =>
                                  canAssignWash(s) ||
                                  store.bookings.some((b) => b.staffIds.includes(s.id)),
                              )
                              .map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.name}
                                </option>
                              ))}
                          </Select>
                        </label>
                      )}
                    </>
                  ) : undefined
                }
                actions={
                  page === 'Customers' || page === 'Bookings' || page === 'Overview' ? (
                    <>
                      {page === 'Customers' && cloud?.role !== 'viewer' && (
                        <button className="btn primary" onClick={() => setAddCustomerOpen(true)}>
                          <Plus size={16} />
                          Add customer
                        </button>
                      )}
                      {(page === 'Bookings' || page === 'Overview') && (
                        <button
                          className="btn primary"
                          disabled={cloud?.role === 'viewer'}
                          onClick={() => {
                            if (
                              !store.vehicles.some((v) =>
                                store.customers.some((c) => c.id === v.customerId),
                              )
                            ) {
                              navigate('Customers')
                              return
                            }

                            setBookingStart({
                              date: page === 'Overview' ? overviewDate : date,
                              region: region === 'All regions' ? undefined : region,
                              time: '09:00',
                              staffId: staffFilter === 'All staff' ? undefined : staffFilter,
                            })
                            setNewBooking(true)
                          }}
                        >
                          <Plus size={16} />
                          New booking
                        </button>
                      )}
                    </>
                  ) : undefined
                }
              />
            )}
            {page === 'Promo codes' && cloud?.promos && <PromoCodes api={cloud.promos} />}
            {page === 'Reports' && (!cloud || cloud.role !== 'viewer') && (
              <Reports api={cloud?.reports} store={store} />
            )}
            {storageError && (
              <div role="alert" className="notice">
                Browser storage is unavailable. Changes will last only for this session.
              </div>
            )}
            {page === 'Overview' && (
              <div className="overview-workspace">
                <section className="card overview-main" aria-label="Schedule overview">
                  <section className="overview-week" aria-label="Week overview">
                    <header className="overview-week-heading">
                      <div className="overview-week-title">
                        <h2>
                          Schedule{' '}
                          <span className="count-pill" title="Bookings this week">
                            {overviewWeekBookings.length}
                          </span>
                        </h2>
                        <DatePicker
                          value={overviewDate}
                          today={today}
                          label={calendarRangeLabel(overviewWeekStart, overviewWeekEnd)}
                          onChange={setOverviewDate}
                        />
                      </div>
                      <div className="overview-week-navigation">
                        <button
                          className="icon-btn"
                          aria-label="Previous overview week"
                          onClick={() => setOverviewDate(addDays(overviewDate, -7))}
                        >
                          <ChevronLeft size={16} />
                        </button>
                        <button className="btn small-btn" onClick={() => setOverviewDate(today)}>
                          Today
                        </button>
                        <button
                          className="icon-btn"
                          aria-label="Next overview week"
                          onClick={() => setOverviewDate(addDays(overviewDate, 7))}
                        >
                          <ChevronRight size={16} />
                        </button>
                      </div>
                    </header>
                    <div className="overview-week-days">
                      {Array.from({ length: 7 }, (_, i) => {
                        const day = addDays(overviewWeekStart, i)
                        const items = overviewWeekBookings.filter((b) => b.date === day)
                        return (
                          <button
                            key={day}
                            className={`overview-week-day ${day === today ? 'is-today' : ''}`}
                            aria-pressed={day === overviewDate}
                            aria-current={day === today ? 'date' : undefined}
                            aria-label={`${dayLabel(day, { weekday: 'long', day: 'numeric', month: 'long' })}: ${items.length} ${items.length === 1 ? 'booking' : 'bookings'}`}
                            onClick={() => setOverviewDate(day)}
                          >
                            <span>{dayLabel(day, { weekday: 'short' })}</span>
                            <strong>{dayLabel(day, { day: 'numeric' })}</strong>
                            <small>
                              {items.length ? (
                                <>
                                  {items.length}
                                  <span className="overview-booking-unit">
                                    {' '}
                                    {items.length === 1 ? 'booking' : 'bookings'}
                                  </span>
                                </>
                              ) : (
                                '—'
                              )}
                            </small>
                          </button>
                        )
                      })}
                    </div>
                  </section>
                  <section className="overview-schedule" aria-label="Selected day's schedule">
                    <div className="overview-day-heading">
                      <h3>
                        {overviewDate === today
                          ? 'Today'
                          : dayLabel(overviewDate, { weekday: 'long' })}{' '}
                        · {dayLabel(overviewDate)}{' '}
                        <span className="count-pill">{overviewBookings.length}</span>
                      </h3>
                      <button
                        className="text-button"
                        onClick={() => {
                          navigate('Bookings')
                          setView('Calendar')
                          setDate(overviewDate)
                        }}
                      >
                        Open calendar <ArrowRight size={14} />
                      </button>
                    </div>
                    {overviewBookings.length ? (
                      <OverviewAgenda
                        entries={overviewBookings}
                        store={store}
                        onOpenLive={(id) => setDetail({ kind: 'booking', id })}
                        onOpenImported={openImportedBooking}
                      />
                    ) : (
                      <div className="overview-empty">
                        <h3>
                          {overviewDate === today ? 'No bookings today' : 'No bookings on this day'}
                        </h3>
                        <p>
                          {region !== 'All regions' || staffFilter !== 'All staff'
                            ? 'No appointments match the current filters.'
                            : nextOverviewBookings.length
                              ? overviewWeekEnd < today
                                ? 'Other bookings this week'
                                : 'Coming up later this week'
                              : 'Select another day above or open the calendar.'}
                        </p>
                        {nextOverviewBookings.length > 0 && (
                          <div className="overview-next-bookings">
                            {nextOverviewBookings.map((b) => (
                              <button
                                key={b.id}
                                onClick={() => {
                                  if (b.live) setDetail({ kind: 'booking', id: b.live.id })
                                  else if (b.imported) openImportedBooking(b.imported)
                                }}
                              >
                                <span>
                                  <time>
                                    {dayLabel(b.date, { weekday: 'short', day: 'numeric' })} ·{' '}
                                    {b.time}
                                  </time>
                                  <strong>{b.customer.name}</strong>
                                  <small>
                                    {b.vehicleLabel} · {b.service.split(' · ')[0]}
                                  </small>
                                </span>
                                <ChevronRight size={14} aria-hidden="true" />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    {overviewBookings.length > 0 && (
                      <div className="table-footer">
                        <span>{overviewBookings.length} bookings</span>
                        <span>
                          {(
                            overviewBookings.reduce(
                              (n, b) => n + (b.durationKnown ? b.duration : 0),
                              0,
                            ) / 60
                          ).toFixed(1)}{' '}
                          known service hours
                        </span>
                      </div>
                    )}
                  </section>
                </section>
                <aside className="overview-sidebar" aria-label="Day summary and actions">
                  <section className="card overview-summary" aria-label="Day summary">
                    <h2>
                      {overviewDate === today
                        ? 'Today'
                        : dayLabel(overviewDate, {
                            weekday: 'short',
                            day: 'numeric',
                            month: 'short',
                          })}
                    </h2>
                    <dl>
                      <div>
                        <dt>Bookings</dt>
                        <dd>{overviewBookings.length}</dd>
                      </div>
                      <div>
                        <dt>Completed</dt>
                        <dd>{overviewBookings.filter((b) => b.status === 'Completed').length}</dd>
                      </div>
                      <div>
                        <dt>Scheduled</dt>
                        <dd>
                          {money(
                            overviewBookings.reduce(
                              (n, b) => n + (b.currency === 'CHF' ? (b.price ?? 0) : 0),
                              0,
                            ),
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt>Collected</dt>
                        <dd>
                          {money(
                            overviewBookings.reduce(
                              (n, b) =>
                                n +
                                (b.currency === 'CHF'
                                  ? b.live
                                    ? b.live.paid
                                      ? b.live.price
                                      : 0
                                    : (b.imported?.amountPaid ?? 0)
                                  : 0),
                              0,
                            ),
                          )}
                        </dd>
                      </div>
                    </dl>
                    <WorkTimeSummary
                      bookings={overviewBookings.map((b) => ({
                        id: b.live?.id ?? b.id,
                        duration: b.durationKnown ? b.duration : 0,
                        staffIds: b.staffIds,
                        status: b.status,
                      }))}
                      store={store}
                    />
                  </section>
                  {pending.length > 0 && (
                    <section
                      className="card overview-confirmations"
                      aria-label="Bookings to confirm"
                    >
                      <div className="section-heading">
                        <h2>
                          <span className="amber-dot" />
                          To confirm
                        </h2>
                        <span className="count-pill">{pending.length}</span>
                      </div>
                      {pending.map((b) => (
                        <button
                          className="overview-confirmation"
                          key={b.id}
                          onClick={() => setDetail({ kind: 'booking', id: b.id })}
                        >
                          <time>{b.time}</time>
                          <span>
                            <strong>{owner(b).name}</strong>
                            <small>{vehicle(b.vehicleId).model}</small>
                          </span>
                          <ChevronRight size={14} aria-hidden="true" />
                        </button>
                      ))}
                    </section>
                  )}
                  <details className="card overview-team">
                    <summary>
                      <Users size={16} aria-hidden="true" />
                      <span>Wash team</span>
                      <span className="count-pill">{overviewTeam.length}</span>
                      <ChevronDown size={14} aria-hidden="true" />
                    </summary>
                    {overviewTeam.map((s) => (
                      <button
                        className="overview-team-member"
                        key={s.id}
                        onClick={() => {
                          setStaffFilter(s.id)
                          setRange('Day')
                          setView('Calendar')
                          navigate('Bookings')
                          setDate(overviewDate)
                        }}
                      >
                        <Avatar name={s.name} small />
                        <span>
                          <strong>{s.name}</strong>
                          <small>{s.region}</small>
                        </span>
                        <span>
                          {overviewBookings.filter((b) => b.staffIds.includes(s.id)).length} jobs
                        </span>
                      </button>
                    ))}
                    {!overviewTeam.length && (
                      <p className="overview-team-empty">No active washers in these filters.</p>
                    )}
                  </details>
                </aside>
              </div>
            )}
            {page === 'Bookings' && (
              <section className="card bookings-workspace">
                <div className="booking-toolbar">
                  <div className="segmented selection-tabs">
                    {(['Calendar', 'List'] as const).map((v) => (
                      <button
                        className={view === v ? 'selected' : ''}
                        aria-pressed={view === v}
                        key={v}
                        onClick={() => {
                          setView(v)
                        }}
                      >
                        {v === 'List' ? (
                          <SlidersHorizontal size={14} />
                        ) : (
                          <CalendarDays size={14} />
                        )}{' '}
                        {v}
                      </button>
                    ))}
                  </div>
                  <>
                    <div className="date-nav">
                      <button
                        className="icon-btn"
                        aria-label="Previous date range"
                        onClick={() => moveRange(-1)}
                      >
                        <ChevronLeft size={16} />
                      </button>
                      <DatePicker
                        value={date}
                        today={today}
                        label={rangeLabel}
                        onChange={setDate}
                      />
                      <button
                        className="icon-btn"
                        aria-label="Next date range"
                        onClick={() => moveRange(1)}
                      >
                        <ChevronRight size={16} />
                      </button>
                      <button
                        className="btn small-btn"
                        title={cloud ? 'Today · Europe/Zurich' : 'Demo today · 9 November 2026'}
                        onClick={() => setDate(today)}
                      >
                        Today
                      </button>
                    </div>
                    <div className="booking-controls">
                      <Select
                        aria-label="Date range"
                        value={range}
                        onChange={(e) => setRange(e.target.value as CalendarRange)}
                      >
                        <option>Year</option>
                        <option>Month</option>
                        <option>Week</option>
                        <option>Day</option>
                      </Select>
                      <Select
                        aria-label="Booking status"
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                      >
                        <option>All active</option>
                        <option>All statuses</option>
                        {bookingFilterStatuses.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </Select>
                    </div>
                  </>
                </div>
                <>
                  <div className="unified-booking-context">
                    <span>
                      <strong>{visibleBookings.length}</strong> bookings · {range} · Europe/Zurich
                    </span>

                    {!cloud && <span className="demo-label">Fictional demo bookings</span>}
                  </div>
                  <WorkTimeSummary
                    bookings={visibleBookings.map((b) => ({
                      id: b.live?.id ?? b.id,
                      duration: b.durationKnown ? b.duration : 0,
                      staffIds: b.staffIds,
                      status: b.status,
                    }))}
                    store={store}
                  />
                  {(status !== 'All statuses' ||
                    region !== 'All regions' ||
                    staffFilter !== 'All staff') && (
                    <div className="calendar-filter-state">
                      <span>
                        {[
                          region !== 'All regions' ? region : '',
                          staffFilter !== 'All staff'
                            ? staff.find((s) => s.id === staffFilter)?.name
                            : '',
                          status !== 'All statuses' ? status : '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                      <button
                        onClick={() => {
                          setRegion('All regions')
                          setStaffFilter('All staff')
                          setStatus('All statuses')
                        }}
                      >
                        Clear filters <X size={12} />
                      </button>
                    </div>
                  )}
                  {staffFilter !== 'All staff' &&
                    (store.importedBookings ?? []).some(
                      (b) => b.date >= rangeStart && b.date <= rangeEnd,
                    ) && (
                      <p className="operation-caption">
                        Imported visits have no recorded assignee and are hidden by this staff
                        filter. Select All staff to see them.
                      </p>
                    )}
                  {view === 'List' ? (
                    <UnifiedBookingList
                      entries={visibleBookings}
                      grouped
                      rangeNavigation={{
                        label: rangeLabel,
                        end: rangeEnd,
                        unit: range.toLowerCase(),
                        onPrevious: () => moveRange(-1),
                        onNext: () => moveRange(1),
                      }}
                      today={today}
                      store={store}
                      onOpenLive={(id) => setDetail({ kind: 'booking', id })}
                      onOpenImported={openImportedBooking}
                      onCustomer={openCustomer}
                    />
                  ) : (
                    <ScheduleCalendar
                      store={store}
                      today={today}
                      bookings={visibleBookings}
                      team={staff.filter(
                        (s) =>
                          (canAssignWash(s) ||
                            visibleBookings.some((b) => b.staffIds.includes(s.id))) &&
                          (region === 'All regions' || s.region === region) &&
                          (staffFilter === 'All staff' || s.id === staffFilter),
                      )}
                      date={date}
                      start={rangeStart}
                      range={range}
                      canCreate={(!cloud || cloud.role !== 'viewer') && !!store.vehicles.length}
                      onOpen={(id) => {
                        const entry = visibleBookings.find((b) => b.id === id)
                        if (entry?.imported) openImportedBooking(entry.imported)
                        else if (entry?.live) setDetail({ kind: 'booking', id: entry.live.id })
                      }}
                      onDay={(day) => {
                        setDate(day)
                        setRange('Day')
                      }}
                      onMonth={(month) => {
                        setDate(month)
                        setRange('Month')
                      }}
                      onCreate={(context) => {
                        if (!cloud || (cloud.role !== 'viewer' && store.vehicles.length)) {
                          setBookingStart({
                            ...context,
                            region: region === 'All regions' ? undefined : region,
                          })
                          setNewBooking(true)
                        }
                      }}
                    />
                  )}
                  <div className="table-footer">
                    <span>
                      {visibleBookings.length} bookings in this {range.toLowerCase()}
                    </span>
                    <span>Times in Europe/Zurich</span>
                  </div>
                </>
              </section>
            )}
            {page === 'Customers' && (
              <div className="directory-controls">
                <div className="segmented selection-tabs" aria-label="Directory view">
                  {(['Customers', 'Vehicles'] as const).map((v) => (
                    <button
                      key={v}
                      aria-pressed={directoryView === v}
                      className={directoryView === v ? 'selected' : ''}
                      onClick={() => {
                        setDirectoryView(v)
                        setTableSearch('')
                      }}
                    >
                      {v === 'Customers' ? <Users size={15} /> : <CarFront size={15} />} {v}
                      <span className="count-pill">
                        {v === 'Customers'
                          ? store.customers.filter(inRegion).length
                          : store.vehicles.filter((v) => inRegion(customer(v.customerId))).length}
                      </span>
                    </button>
                  ))}
                </div>
                <Select
                  aria-label="Sort directory"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                >
                  {['Name A–Z', 'Name Z–A', 'Region', 'Most recent visit', 'Most vehicles'].map(
                    (s) => (
                      <option key={s}>{s}</option>
                    ),
                  )}
                </Select>
              </div>
            )}
            {page === 'Customers' && directoryView === 'Customers' && (
              <section className="card">
                <div className="listing-toolbar">
                  <div className="tabs selection-tabs">
                    {['All customers', 'Private', 'Business', 'Unclassified'].map((t) => (
                      <button
                        className={customerType === t ? 'selected' : ''}
                        aria-pressed={customerType === t}
                        key={t}
                        onClick={() => setCustomerType(t)}
                      >
                        {t === 'Unclassified' ? 'Not set' : t}{' '}
                        <span>
                          {
                            store.customers.filter(
                              (c) => inRegion(c) && (t === 'All customers' || c.type === t),
                            ).length
                          }
                        </span>
                      </button>
                    ))}
                  </div>
                  <label className="table-search">
                    <Search size={14} />
                    <input
                      value={tableSearch}
                      onChange={(e) => setTableSearch(e.target.value)}
                      placeholder="Search customers or cars…"
                      aria-label="Search customers"
                    />
                  </label>
                </div>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Customer</th>
                        <th>Type</th>
                        <th>Region</th>
                        <th>Cars & registrations</th>
                        <th>Last visit</th>
                        <th className="align-right">Lifetime value</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {store.customers
                        .filter(
                          (c) =>
                            inRegion(c) &&
                            (customerType === 'All customers' || c.type === customerType) &&
                            matches(
                              tableSearch,
                              c.name,
                              c.contact,
                              c.email,
                              c.phone ?? '',
                              ...store.vehicles
                                .filter((v) => v.customerId === c.id)
                                .flatMap((v) => [v.model, v.plate]),
                            ),
                        )
                        .sort((a, b) => compareCustomers(a, b))
                        .map((c) => {
                          const bs = store.bookings.filter(
                            (b) => owner(b).id === c.id && b.status === 'Completed',
                          )
                          const historicalValue = (store.importedBookings ?? [])
                            .filter(
                              (b) =>
                                b.customerId === c.id &&
                                b.status === 'completed' &&
                                !b.noShow &&
                                b.currency === 'CHF',
                            )
                            .reduce((sum, b) => sum + (b.price ?? 0), 0)
                          const latest = lastVisit(c.id)
                          return (
                            <tr key={c.id} onClick={() => openCustomer(c.id)}>
                              <td>
                                <button
                                  className="customer-name cell-link"
                                  onClick={() => openCustomer(c.id)}
                                >
                                  <Avatar name={c.name} customer={c} />
                                  <div>
                                    <strong>{c.name}</strong>
                                    <span className="sub">{c.email}</span>
                                  </div>
                                </button>
                              </td>
                              <td>
                                <span
                                  className={`type-tag ${c.type === 'Business' ? 'business' : ''}`}
                                >
                                  {c.type === 'Business' ? (
                                    <Building2 size={12} />
                                  ) : c.type === 'Unclassified' ? (
                                    <Clock3 size={12} />
                                  ) : (
                                    <Users size={12} />
                                  )}{' '}
                                  {customerTypeLabel(c.type)}
                                </span>
                              </td>
                              <td>
                                <RegionBadge region={c.region} />
                              </td>
                              <td>
                                <div className="directory-cars">
                                  {store.vehicles
                                    .filter((v) => v.customerId === c.id)
                                    .slice(0, 2)
                                    .map((v) => (
                                      <span key={v.id}>
                                        {v.model}
                                        {v.plate && <small>{v.plate}</small>}
                                      </span>
                                    ))}
                                  {store.vehicles.filter((v) => v.customerId === c.id).length >
                                    2 && (
                                    <small>
                                      +
                                      {store.vehicles.filter((v) => v.customerId === c.id).length -
                                        2}{' '}
                                      more
                                    </small>
                                  )}
                                </div>
                              </td>
                              <td>{latest ? dayLabel(latest.slice(0, 10)) : '—'}</td>
                              <td className="align-right amount">
                                {money(bs.reduce((n, b) => n + b.price, 0) + historicalValue)}
                              </td>
                              <td>
                                <ChevronRight size={15} />
                              </td>
                            </tr>
                          )
                        })}
                    </tbody>
                  </table>
                  {!store.customers.some(
                    (c) =>
                      inRegion(c) &&
                      (customerType === 'All customers' || c.type === customerType) &&
                      matches(
                        tableSearch,
                        c.name,
                        c.contact,
                        c.email,
                        c.phone ?? '',
                        ...store.vehicles
                          .filter((v) => v.customerId === c.id)
                          .flatMap((v) => [v.model, v.plate]),
                      ),
                  ) && <Empty />}
                </div>
                <div className="table-footer">
                  One customer. All their cars, visits and little details.
                </div>
              </section>
            )}
            {page === 'Customers' && directoryView === 'Vehicles' && (
              <section className="card">
                <div className="listing-toolbar">
                  <h2>
                    Vehicle directory{' '}
                    <span className="count-pill">
                      {store.vehicles.filter((v) => inRegion(customer(v.customerId))).length}
                    </span>
                  </h2>
                  <label className="table-search">
                    <Search size={14} />
                    <input
                      value={tableSearch}
                      onChange={(e) => setTableSearch(e.target.value)}
                      placeholder="Model, plate or owner..."
                      aria-label="Search vehicles"
                    />
                  </label>
                </div>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Vehicle</th>
                        <th>License plate</th>
                        <th>Customer</th>
                        <th>Region</th>
                        <th>Last service</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {store.vehicles
                        .filter(
                          (v) =>
                            inRegion(customer(v.customerId)) &&
                            matches(tableSearch, v.model, v.plate, customer(v.customerId).name),
                        )
                        .sort((a, b) =>
                          sort === 'Name A–Z'
                            ? a.model.localeCompare(b.model)
                            : sort === 'Name Z–A'
                              ? b.model.localeCompare(a.model)
                              : sort === 'Most recent visit'
                                ? lastVisit(b.customerId, b.id).localeCompare(
                                    lastVisit(a.customerId, a.id),
                                  )
                                : compareCustomers(customer(a.customerId), customer(b.customerId)),
                        )
                        .map((v) => {
                          const last = store.bookings
                            .filter((b) => b.vehicleId === v.id && b.status === 'Completed')
                            .sort((a, b) => b.date.localeCompare(a.date))[0]
                          return (
                            <tr key={v.id} onClick={() => setDetail({ kind: 'vehicle', id: v.id })}>
                              <td>
                                <div className="vehicle-cell">
                                  <span className="car-icon">
                                    <CarFront size={23} />
                                  </span>
                                  <div>
                                    <strong>
                                      {v.model}{' '}
                                      <small
                                        className="vehicle-size"
                                        title={
                                          v.notes.startsWith('[Size review]')
                                            ? 'Size needs review'
                                            : 'Vehicle size'
                                        }
                                      >
                                        {sizeLabels[v.size] ?? '—'}
                                        {v.notes.startsWith('[Size review]') ? ' ?' : ''}
                                      </small>
                                    </strong>
                                    <span className="sub">
                                      {v.color} · {sizeLabels[v.size] ?? v.size}
                                    </span>
                                  </div>
                                </div>
                              </td>
                              <td>
                                <span className="plate">{v.plate}</span>
                              </td>
                              <td>
                                <button
                                  className="cell-link"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    openCustomer(v.customerId)
                                  }}
                                >
                                  {customer(v.customerId).name}
                                  <ArrowUpRight size={12} />
                                </button>
                              </td>
                              <td>
                                <RegionBadge region={customer(v.customerId).region} />
                              </td>
                              <td>
                                {last
                                  ? dayLabel(last.date)
                                  : v.lastWashOn
                                    ? dayLabel(v.lastWashOn)
                                    : 'No visits yet'}
                              </td>
                              <td>
                                <button className="row-arrow" aria-label={`Open ${v.model}`}>
                                  <ChevronRight size={16} />
                                </button>
                              </td>
                            </tr>
                          )
                        })}
                    </tbody>
                  </table>
                  {!store.vehicles.some(
                    (v) =>
                      inRegion(customer(v.customerId)) &&
                      matches(tableSearch, v.model, v.plate, customer(v.customerId).name),
                  ) && <Empty />}
                </div>
              </section>
            )}
            {page === 'Messages' && (
              <Messages
                key={resetKey}
                live={!!cloud}
                store={store}
                setStore={setStore}
                region={region}
                openCustomer={openCustomer}
              />
            )}
            {page === 'My washes' && myStaffId && (
              <WasherWorkspace
                embedded
                store={store}
                staffId={myStaffId}
                onSaveTime={saveActualTime}
                onStatus={async (id, status) => {
                  if (cloud) {
                    setLocalStore(await cloud.washStatus(id, status))
                    return
                  }
                  setStore((s) => ({
                    ...s,
                    bookings: s.bookings.map((b) => (b.id === id ? { ...b, status } : b)),
                    activities: [
                      record(
                        s.bookings.find((b) => b.id === id)!,
                        status === 'Completed' ? 'Wash completed' : 'Wash started',
                        status,
                      ),
                      ...s.activities,
                    ],
                  }))
                }}
              />
            )}
            {page === 'Settings' && (!cloud || cloud.role === 'admin') && (
              <Settings
                key={resetKey}
                store={store}
                whatsapp={cloud?.whatsapp}
                onSave={(settings) => {
                  setStore((s) => ({ ...s, settings }))
                  setToast('Settings saved')
                }}
              />
            )}
          </main>
        </div>
        {importedDetail && (
          <Dialog title="Imported booking" onClose={() => setImportedDetail(null)}>
            <ImportedVisitDetails booking={importedDetail} />
          </Dialog>
        )}
        {detail &&
          (detail.kind === 'booking' ? store.bookings.some((b) => b.id === detail.id) : true) && (
            <Dialog
              key={`${detail.kind}-${detail.id}`}
              className={detail.kind === 'customer' ? 'client-drawer' : undefined}
              title={
                detail.kind === 'booking'
                  ? `Bookings / ${detail.id}`
                  : detail.kind === 'customer'
                    ? 'Customer'
                    : 'Vehicles / Profile'
              }
              onClose={() => setDetail(null)}
            >
              {detail.kind === 'booking'
                ? (() => {
                    const b = store.bookings.find((b) => b.id === detail.id)!,
                      v = vehicle(b.vehicleId),
                      c = customer(v.customerId)
                    return (
                      <BookingDetail
                        booking={b}
                        store={store}
                        onSaveTime={cloud?.role === 'viewer' ? undefined : saveActualTime}
                        staff={staff}
                        vehicle={v}
                        customer={c}
                        onUpdate={(patch) => updateBooking(b.id, patch)}
                        openCustomer={() => openCustomer(c.id)}
                        openVehicle={() => setDetail({ kind: 'vehicle', id: v.id })}
                      />
                    )
                  })()
                : detail.kind === 'customer'
                  ? (() => {
                      const c = customer(detail.id)
                      return (
                        <CustomerProfile
                          customer={c}
                          store={store}
                          today={today}
                          readOnly={cloud?.role === 'viewer'}
                          onBook={(vehicleId) => {
                            setDetail(null)
                            setBookingStart({
                              date: today,
                              time: '09:00',
                              customerId: c.id,
                              vehicleId,
                            })
                            setNewBooking(true)
                          }}
                          onOpenVehicle={(id) => setDetail({ kind: 'vehicle', id })}
                          onOpenBooking={(id) => setDetail({ kind: 'booking', id })}
                          onSaveCustomer={(updated) => {
                            setStore((s) => ({
                              ...s,
                              customers: s.customers.map((x) => (x.id === c.id ? updated : x)),
                              activities: [
                                {
                                  id: crypto.randomUUID(),
                                  customerId: c.id,
                                  at: new Date().toISOString(),
                                  title: 'Customer details updated',
                                  text: 'Contacts, addresses and reminder preferences saved.',
                                  kind: 'note',
                                  author: cloud?.label ?? 'Demo manager',
                                },
                                ...s.activities,
                              ],
                            }))
                            setToast('Customer updated')
                          }}
                          onSaveNotes={(text) => saveNotes('customer', c.id, text)}
                          onAddNote={(text) => addNote(c.id, text)}
                          onAddVehicle={(v) => {
                            setStore((s) => ({
                              ...s,
                              vehicles: [...s.vehicles, v],
                              activities: [
                                {
                                  id: crypto.randomUUID(),
                                  customerId: c.id,
                                  vehicleId: v.id,
                                  at: new Date().toISOString(),
                                  title: 'Vehicle added',
                                  text: v.model,
                                  kind: 'note',
                                  author: cloud?.label ?? 'Demo manager',
                                },
                                ...s.activities,
                              ],
                            }))
                            setToast('Vehicle added')
                          }}
                        />
                      )
                    })()
                  : (() => {
                      const v = vehicle(detail.id),
                        c = customer(v.customerId)
                      return (
                        <Profile
                          title={v.model}
                          subtitle={
                            [v.plate, v.color, sizeLabels[v.size] ?? v.size]
                              .filter(Boolean)
                              .join(' · ') || 'Vehicle details needed'
                          }
                          customer={c}
                          notes={v.notes}
                          saveNotes={(text) => saveNotes('vehicle', v.id, text)}
                          activities={store.activities.filter((a) => a.vehicleId === v.id)}
                          addNote={(text) => addNote(c.id, text, v.id)}
                          bookings={store.bookings.filter((b) => b.vehicleId === v.id)}
                          importedRecords={(store.importedBookings ?? []).filter(
                            (b) => b.vehicleId === v.id,
                          )}
                          renderBookings={(bs) => (
                            <UnifiedBookingList
                              store={store}
                              entries={allBookingEntries
                                .filter((entry) =>
                                  entry.live
                                    ? bs.some((b) => b.id === entry.live!.id)
                                    : entry.imported?.vehicleId === detail.id,
                                )
                                .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))}
                              onOpenLive={(id) => setDetail({ kind: 'booking', id })}
                              onOpenImported={openImportedBooking}
                              onCustomer={openCustomer}
                            />
                          )}
                        >
                          <form
                            className="settings-section"
                            onSubmit={(e) => {
                              e.preventDefault()
                              const d = new FormData(e.currentTarget)
                              setStore((s) => ({
                                ...s,
                                vehicles: s.vehicles.map((x) =>
                                  x.id === v.id
                                    ? {
                                        ...x,
                                        size: String(d.get('size') ?? ''),
                                        plate: String(d.get('plate') ?? ''),
                                        notes: String(d.get('size') ?? '')
                                          ? x.notes.replace(/^\[Size review\][^\n]*(?:\n)?/, '')
                                          : x.notes,
                                      }
                                    : x,
                                ),
                              }))
                              setToast('Vehicle updated')
                            }}
                          >
                            <label className="field">
                              Vehicle size
                              <FormSelect
                                name="size"
                                label="Vehicle size"
                                initial={v.size}
                                options={['', 'Compact', 'Sedan', 'SUV', 'Custom']}
                              />
                            </label>
                            <label className="field">
                              Registration
                              <input name="plate" defaultValue={v.plate} />
                            </label>
                            <button className="btn small-btn">
                              {v.notes.startsWith('[Size review]')
                                ? 'Confirm vehicle size'
                                : 'Save vehicle details'}
                            </button>
                          </form>
                          <button className="owner-card" onClick={() => openCustomer(c.id)}>
                            <Avatar name={c.name} customer={c} />
                            <div>
                              <span>Customer · {customerTypeLabel(c.type)}</span>
                              <strong>{c.name}</strong>
                            </div>
                            <ArrowUpRight size={16} />
                          </button>
                        </Profile>
                      )
                    })()}
            </Dialog>
          )}
        {searchOpen && (
          <Dialog wide title="Search workspace" onClose={() => setSearchOpen(false)}>
            <div className="command-input">
              <Search size={21} />
              <input
                autoFocus
                aria-label="Global search"
                placeholder="Name, car model or license plate..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <kbd>esc</kbd>
            </div>
            <div className="search-results">
              <div className="search-hint">{query ? 'All regions' : 'Customers & vehicles'}</div>
              {store.customers
                .filter((c) => matches(query, c.name, c.contact))
                .map((c) => (
                  <button
                    className="search-result"
                    key={c.id}
                    onClick={() => {
                      openCustomer(c.id)
                      setSearchOpen(false)
                    }}
                  >
                    <Avatar name={c.name} customer={c} />
                    <div>
                      <strong>{c.name}</strong>
                      <span>
                        {customerTypeLabel(c.type)} · {c.region}
                      </span>
                    </div>
                    <ArrowUpRight size={15} />
                  </button>
                ))}
              {store.vehicles
                .filter((v) => matches(query, v.model, v.plate, customer(v.customerId).name))
                .map((v) => (
                  <button
                    className="search-result"
                    key={v.id}
                    onClick={() => {
                      setDetail({ kind: 'vehicle', id: v.id })
                      setSearchOpen(false)
                    }}
                  >
                    <span className="search-car">
                      <CarFront size={20} />
                    </span>
                    <div>
                      <strong>
                        {v.model}{' '}
                        <small
                          className="vehicle-size"
                          title={
                            v.notes.startsWith('[Size review]')
                              ? 'Size needs review'
                              : 'Vehicle size'
                          }
                        >
                          {sizeLabels[v.size] ?? '—'}
                          {v.notes.startsWith('[Size review]') ? ' ?' : ''}
                        </small>
                      </strong>
                      <span>
                        {v.plate} · {customer(v.customerId).name}
                      </span>
                    </div>
                    <ArrowUpRight size={15} />
                  </button>
                ))}
              {!store.customers.some((c) => matches(query, c.name, c.contact)) &&
                !store.vehicles.some((v) =>
                  matches(query, v.model, v.plate, customer(v.customerId).name),
                ) && (
                  <Empty title="No matches" text="Try a name, car model or plate without spaces." />
                )}
            </div>
            <div className="command-footer">
              <Command size={12} /> K to search anytime{' '}
              <span>{cloud ? 'Team workspace' : 'Fictional demo data only'}</span>
            </div>
          </Dialog>
        )}
        {addCustomerOpen && (
          <Dialog wide title="Add customer" onClose={() => setAddCustomerOpen(false)}>
            <CreateCustomer
              onCreate={(c, v) => {
                setStore((s) => ({
                  ...s,
                  customers: [...s.customers, c],
                  vehicles: [...s.vehicles, v],
                  activities: [
                    {
                      id: crypto.randomUUID(),
                      customerId: c.id,
                      vehicleId: v.id,
                      at: new Date().toISOString(),
                      title: 'Customer created',
                      text: 'Customer and vehicle added by the team.',
                      kind: 'note',
                      author: cloud?.label ?? 'Demo manager',
                    },
                    ...s.activities,
                  ],
                }))
                setAddCustomerOpen(false)
              }}
            />
          </Dialog>
        )}
        {newBooking && (
          <Dialog
            wide
            className="booking-dialog"
            title="New booking"
            onClose={() => setNewBooking(false)}
          >
            {store.vehicles.length ? (
              <NewBooking
                store={store}
                initial={bookingStart}
                today={today}
                live={!!cloud}
                canAddStaff={!cloud || cloud.role === 'admin'}
                onAddStaff={(member) =>
                  setStore((s) => ({
                    ...s,
                    settings: { ...s.settings, staff: [...s.settings.staff, member] },
                  }))
                }
                onCreate={(b) => {
                  setStore((s) => ({
                    ...s,
                    bookings: [...s.bookings, b],
                    activities: [
                      record(
                        b,
                        'Booking created',
                        `${b.service} · ${dayLabel(b.date)} at ${b.time}`,
                      ),
                      ...s.activities,
                    ],
                  }))
                  setNewBooking(false)
                  setDate(b.date)
                  setStatus('All statuses')
                  setRegion('All regions')
                  setStaffFilter('All staff')
                  setDetail({ kind: 'booking', id: b.id })
                  setToast('Booking created')
                }}
              />
            ) : (
              <div className="booking-form">
                <h2>Add a vehicle or item first</h2>
                <p>Choose its customer and add the vehicle, camper or item to book.</p>
                <button
                  className="btn"
                  onClick={() => {
                    setNewBooking(false)
                    navigate('Customers')
                  }}
                >
                  Open customers
                </button>
              </div>
            )}
          </Dialog>
        )}
        {resetOpen && (
          <Dialog wide title="Reset demo workspace" onClose={() => setResetOpen(false)}>
            <div className="reset-content">
              <h2>Start fresh?</h2>
              <p>
                This clears your local demo bookings, notes and edits and restores the sample data.
              </p>
              <div className="form-actions">
                <button className="btn" onClick={() => setResetOpen(false)}>
                  Keep my changes
                </button>
                <button
                  className="btn primary"
                  onClick={() => {
                    setStore(createDemoStore())
                    setDetail(null)
                    setResetOpen(false)
                    setToast('Demo restored')
                  }}
                >
                  Reset demo
                </button>
              </div>
            </div>
          </Dialog>
        )}
        {toast && (
          <div
            className={`toast ${toast.startsWith('Cannot save') || toast.startsWith('Choose') ? 'toast-error' : ''}`}
            role={
              toast.startsWith('Cannot save') || toast.startsWith('Choose') ? 'alert' : 'status'
            }
          >
            <span>
              {toast.startsWith('Cannot save') || toast.startsWith('Choose') ? (
                <X size={14} />
              ) : (
                <Check size={14} />
              )}
            </span>
            {toast}
          </div>
        )}
      </div>
    </>
  )
}
function NotesEditor({ notes, onSave }: { notes: string; onSave: (text: string) => void }) {
  const [draft, setDraft] = useState(notes)
  return (
    <div className="notes-editor">
      <label htmlFor="profile-notes">
        <MessageSquare size={14} />
        Things to remember
      </label>
      <textarea
        id="profile-notes"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="Preferences, access details, little things..."
      />
      <div>
        <span>Internal note</span>
        <button className="btn small-btn" disabled={draft === notes} onClick={() => onSave(draft)}>
          Save notes
        </button>
      </div>
    </div>
  )
}
function Profile({
  title,
  subtitle,
  customer,
  notes,
  saveNotes,
  activities,
  addNote,
  bookings,
  renderBookings,
  importedRecords = [],
  children,
}: {
  title: string
  subtitle: string
  customer?: Customer
  notes: string
  saveNotes: (s: string) => void
  activities: Activity[]
  addNote: (s: string) => void
  bookings: Booking[]
  renderBookings: (b: Booking[]) => ReactNode
  importedRecords?: Store['importedBookings']
  children: ReactNode
}) {
  const [tab, setTab] = useState('Overview')
  return (
    <>
      <div className="profile-heading">
        <Avatar name={title} customer={customer} />
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>
      <div className="profile-tabs tabs selection-tabs">
        {['Overview', 'History', 'Bookings'].map((t) => (
          <button
            key={t}
            aria-pressed={tab === t}
            className={tab === t ? 'selected' : ''}
            onClick={() => setTab(t)}
          >
            {t}
            {t === 'History' && <span>{activities.length}</span>}
          </button>
        ))}
      </div>
      <div className={`profile-body ${tab === 'Overview' ? 'profile-overview' : ''}`}>
        {tab === 'Overview' ? (
          <>
            {children}
            {!customer || title !== customer.name ? (
              <NotesEditor notes={notes} onSave={saveNotes} />
            ) : null}
            <div className="profile-summary">
              <div>
                <strong>{bookings.length + importedRecords.length}</strong>
                <span>Total bookings</span>
              </div>
              <div>
                <strong>
                  {money(
                    bookings
                      .filter((b) => b.status === 'Completed')
                      .reduce((n, b) => n + b.price, 0) +
                      importedRecords
                        .filter(
                          (b) => b.status === 'completed' && !b.noShow && b.currency === 'CHF',
                        )
                        .reduce((sum, b) => sum + (b.price ?? 0), 0),
                  )}
                </strong>
                <span>Completed services</span>
              </div>
            </div>
          </>
        ) : tab === 'Bookings' ? (
          <div className="profile-bookings">
            {renderBookings(
              [...bookings].sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)),
            )}
          </div>
        ) : (
          <ActivityHistory activities={activities} addNote={addNote} />
        )}
      </div>
    </>
  )
}
function BookingDetail({
  booking: b,
  store,
  onSaveTime,
  staff,
  vehicle: v,
  customer: c,
  onUpdate,
  openCustomer,
  openVehicle,
}: {
  booking: Booking
  store: Store
  onSaveTime?: WorkTimeSave
  staff: Store['settings']['staff']
  vehicle: Vehicle
  customer: Customer
  onUpdate: (p: Partial<Booking>) => void
  openCustomer: () => void
  openVehicle: () => void
}) {
  const [notes, setNotes] = useState(b.notes),
    [date, setDate] = useState(b.date),
    [time, setTime] = useState(b.time),
    [arrivalWindow, setArrivalWindow] = useState(b.arrivalWindow ?? 30),
    [assigned, setAssigned] = useState(b.staffIds),
    [agreedPrice, setAgreedPrice] = useState(String(b.price))
  return (
    <div className="booking-detail">
      <div className="detail-hero">
        <div className="detail-service-icon">
          <Sparkles size={25} />
        </div>
        <Badge status={b.status} />
        <h2>{b.service.replace(' · L+', ' · XL')}</h2>
        <p>
          {v.model} · {b.id}
        </p>
      </div>
      <div className="detail-grid">
        <div>
          <CalendarDays size={16} />
          <span>
            Date & time
            <strong>
              {dayLabel(b.date, {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}{' '}
              · {b.time}
            </strong>
          </span>
        </div>
        <div>
          <Clock3 size={16} />
          <span>
            Duration<strong>{b.duration} minutes</strong>
          </span>
        </div>
        <div>
          <MapPin size={16} />
          <span>
            Service location<strong>{b.address}</strong>
            <RegionBadge region={b.region ?? c.region} />
          </span>
        </div>
      </div>
      <WorkTimeEditor booking={b} store={store} onSave={onSaveTime} />
      <details className="detail-section">
        <summary>
          <span>Reschedule</span>
          <span className="summary-caption">
            Arrival {b.time}–
            {String(
              Math.floor(
                (Number(b.time.slice(0, 2)) * 60 +
                  Number(b.time.slice(3)) +
                  (b.arrivalWindow ?? 30)) /
                  60,
              ),
            ).padStart(2, '0')}
            :{String((Number(b.time.slice(3)) + (b.arrivalWindow ?? 30)) % 60).padStart(2, '0')}
          </span>
        </summary>
        <form
          className="settings-section"
          onSubmit={(e) => {
            e.preventDefault()
            onUpdate({ date, time, arrivalWindow, staffIds: assigned })
          }}
        >
          <label className="field">
            Date
            <input
              required
              type="date"
              value={date}
              onInput={(e) => setDate(e.currentTarget.value)}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label className="field">
            Start time · Zurich
            <input
              required
              type="time"
              min="07:00"
              max="19:00"
              step="900"
              value={time}
              onInput={(e) => setTime(e.currentTarget.value)}
              onChange={(e) => setTime(e.target.value)}
            />
          </label>
          <label className="field">
            Estimated arrival window · minutes
            <input
              required
              type="number"
              min="0"
              max="120"
              step="15"
              value={arrivalWindow}
              onChange={(e) => setArrivalWindow(Number(e.target.value))}
            />
          </label>
          <fieldset className="staff-picker">
            <legend>Assigned team</legend>
            {staff
              .filter((s) => s.region === (b.region ?? c.region) && canAssignWash(s))
              .map((s) => (
                <label key={s.id}>
                  <input
                    type="checkbox"
                    checked={assigned.includes(s.id)}
                    onChange={(e) =>
                      setAssigned(
                        e.target.checked
                          ? [...assigned, s.id]
                          : assigned.filter((id) => id !== s.id),
                      )
                    }
                  />
                  {s.name}
                </label>
              ))}
          </fieldset>
          {b.status !== 'Cancelled' &&
            store.bookings.some(
              (other) =>
                other.id !== b.id && overlaps({ ...b, date, time, staffIds: assigned }, other),
            ) && (
              <p className="booking-overlap-note" role="note">
                This time overlaps another booking for the assigned team. You can still save this
                schedule.
              </p>
            )}
          <button className="btn primary" disabled={!assigned.length}>
            Save schedule
          </button>
        </form>
      </details>

      <div className="detail-section">
        <h3>Customer & vehicle</h3>
        <button className="owner-card" onClick={openCustomer}>
          <Avatar name={c.name} customer={c} />
          <div>
            <strong>{c.name}</strong>
            <span>
              {customerTypeLabel(c.type)} · {c.region}
            </span>
          </div>
          <ArrowUpRight size={16} />
        </button>
        <button className="profile-vehicle" onClick={openVehicle}>
          <CarFront size={23} />
          <div>
            <strong>
              {v.model}{' '}
              <small
                className="vehicle-size"
                title={v.notes.startsWith('[Size review]') ? 'Size needs review' : 'Vehicle size'}
              >
                {sizeLabels[v.size] ?? '—'}
                {v.notes.startsWith('[Size review]') ? ' ?' : ''}
              </small>
            </strong>
            <span>
              {[v.plate, v.color].filter(Boolean).join(' · ') || 'Vehicle details needed'}
            </span>
          </div>
          <ArrowUpRight size={16} />
        </button>
      </div>
      <div className="detail-section">
        <h3>Team & status</h3>
        <label className="field">
          Booking status
          <Select
            aria-label="Booking status"
            value={b.status}
            onChange={(e) => onUpdate({ status: e.target.value as Status })}
          >
            {statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </label>
        <div className="assigned-team">
          {b.staffIds.map((id) => (
            <div key={id}>
              <Avatar small name={staff.find((s) => s.id === id)!.name} />
              {staff.find((s) => s.id === id)!.name}
            </div>
          ))}
        </div>
        <p className="muted">Assigned team · {b.region ?? c.region}</p>
      </div>
      <div className="detail-section payment-row">
        <div>
          <h3>Payment</h3>
          <p>
            <PaymentBadge label={b.paid ? 'Paid' : 'Unpaid'} />
          </p>
        </div>
        <strong>{money(b.price)}</strong>
        <button className="btn small-btn" onClick={() => onUpdate({ paid: !b.paid })}>
          {b.paid ? 'Mark unpaid' : 'Mark paid'}
        </button>
      </div>
      <details className="detail-section">
        <summary>Edit agreed price</summary>
        <form
          className="settings-section"
          onSubmit={(e) => {
            e.preventDefault()
            const price = Number(agreedPrice)
            if (agreedPrice.trim() && Number.isFinite(price) && price >= 0) onUpdate({ price })
          }}
        >
          <label className="field">
            Agreed price · CHF
            <input
              required
              type="number"
              min="0"
              step="0.01"
              value={agreedPrice}
              onChange={(e) => setAgreedPrice(e.target.value)}
            />
          </label>
          <button
            className="btn primary"
            disabled={
              !agreedPrice.trim() ||
              !Number.isFinite(Number(agreedPrice)) ||
              Number(agreedPrice) < 0 ||
              Number(agreedPrice) === b.price
            }
          >
            Save price
          </button>
        </form>
      </details>
      <div className="detail-section">
        <label className="field" htmlFor="booking-notes">
          Booking notes
          <textarea
            id="booking-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Instructions for this visit..."
          />
        </label>
        <button
          className="btn small-btn"
          disabled={notes === b.notes}
          onClick={() => onUpdate({ notes })}
        >
          Save booking notes
        </button>
      </div>
    </div>
  )
}
function NewBooking({
  store,
  initial,
  onCreate,
  today = DEMO_DATE,
  live = false,
  canAddStaff,
  onAddStaff,
}: {
  canAddStaff: boolean
  onAddStaff: (member: Store['settings']['staff'][number]) => void
  store: Store
  today?: string
  live?: boolean
  initial?: BookingStart
  onCreate: (b: Booking) => void
}) {
  const { services, staff } = store.settings
  const requestedVehicle = store.vehicles.find((v) => v.id === initial?.vehicleId)
  const initialCustomer =
    store.customers.find(
      (c) =>
        c.id === (requestedVehicle?.customerId ?? initial?.customerId) &&
        store.vehicles.some((v) => v.customerId === c.id),
    ) ??
    store.customers.find(
      (c) =>
        store.vehicles.some((v) => v.customerId === c.id) &&
        (!initial?.staffId || staff.find((s) => s.id === initial.staffId)?.region === c.region),
    ) ??
    store.customers[0]
  const initialRegion =
    initial?.region ??
    staff.find((member) => member.id === initial?.staffId)?.region ??
    initialCustomer.region
  const [customerId, setCustomerId] = useState(initialCustomer.id),
    [bookingRegion, setBookingRegion] = useState<Region | 'Unassigned'>(initialRegion),
    [regionTouched, setRegionTouched] = useState(!!initial?.region || !!initial?.staffId),
    [vehicleId, setVehicleId] = useState(
      requestedVehicle?.id ?? store.vehicles.find((v) => v.customerId === initialCustomer.id)!.id,
    ),
    [service, setService] = useState(
      (initial
        ? services.find(
            (service) =>
              Number(initial.time.slice(0, 2)) * 60 +
                Number(initial.time.slice(3)) +
                service.duration <=
              1200,
          )
        : undefined
      )?.name ??
        services[0]?.name ??
        CUSTOM_SERVICE,
    ),
    [date, setDate] = useState(initial?.date ?? today),
    [time, setTime] = useState(initial?.time ?? '09:00'),
    [assigned, setAssigned] = useState<string[]>(
      initial?.staffId &&
        staff.some(
          (s) => s.id === initial.staffId && canAssignWash(s) && s.region === initialRegion,
        )
        ? [initial.staffId]
        : [],
    ),
    [address, setAddress] = useState(initialCustomer.address),
    [notes, setNotes] = useState(''),
    [error, setError] = useState(''),
    [staffName, setStaffName] = useState(''),
    [price, setPrice] = useState(''),
    [duration, setDuration] = useState('60')
  const c = store.customers.find((c) => c.id === customerId)!,
    size = store.vehicles.find((v) => v.id === vehicleId)?.size ?? '',
    availableServices = [
      ...services.filter((s) => s.name !== CUSTOM_SERVICE && serviceFits(s, bookingRegion, size)),
      customService,
    ],
    s =
      availableServices.find((s) => s.name === service) ??
      availableServices.find(
        (candidate) => candidate.name.split(' · ')[0] === service.split(' · ')[0],
      ) ??
      availableServices[0]
  const custom = s?.name === CUSTOM_SERVICE
  const bookingDuration = custom ? Number(duration) : (s?.duration ?? 0)
  useEffect(() => {
    setPrice(s?.name === CUSTOM_SERVICE ? '' : String(s ? tariff(s, size) : ''))
    setDuration(String(s?.duration ?? 60))
  }, [vehicleId, s?.name])
  useEffect(() => {
    if (s && service !== s.name) setService(s.name)
  }, [s?.name, service])
  function chooseCustomer(id: string, selectedVehicle?: string) {
    const chosen = store.customers.find((customer) => customer.id === id)!
    const nextRegion = regionTouched ? bookingRegion : chosen.region
    setCustomerId(id)
    setVehicleId(selectedVehicle ?? store.vehicles.find((vehicle) => vehicle.customerId === id)!.id)
    setBookingRegion(nextRegion)
    setAddress(chosen.region === nextRegion ? chosen.address : '')
    setAssigned([])
    setError('')
  }
  function submit(e: FormEvent) {
    e.preventDefault()
    if (!s) {
      setError('No matching package. Check the vehicle size and service region.')
      return
    }
    if (!price.trim() || !Number.isFinite(Number(price)) || Number(price) < 0) {
      setError('Enter an agreed price of CHF 0 or more.')
      return
    }
    if (!address.trim()) {
      setError('Enter the service address for this booking.')
      return
    }
    if (!Number.isInteger(bookingDuration) || bookingDuration < 1 || bookingDuration > 480) {
      setError('Enter a duration between 1 and 480 minutes.')
      return
    }
    if (bookingRegion === 'Unassigned' || !store.settings.regions[bookingRegion].enabled) {
      setError('Choose an active service region for this booking.')
      return
    }
    if (
      live &&
      !custom &&
      (!store.vehicles.find((v) => v.id === vehicleId)?.size ||
        s.tariffs[store.vehicles.find((v) => v.id === vehicleId)!.size] == null)
    ) {
      setError('Set the vehicle size and service tariff before booking.')
      return
    }
    if (
      live &&
      !custom &&
      store.vehicles.find((v) => v.id === vehicleId)?.notes.startsWith('[Size review]')
    ) {
      setError('Confirm the vehicle size in its profile before booking.')
      return
    }
    if (
      assigned.some(
        (id) =>
          !staff.some(
            (member) =>
              member.id === id && canAssignWash(member) && member.region === bookingRegion,
          ),
      )
    ) {
      setError('Choose active team members with the Washer role.')
      return
    }
    const mins = Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
    if (!assigned.length) {
      setError('Assign at least one team member.')
      return
    }
    if (mins + bookingDuration > 20 * 60) {
      setError('Please choose a time that finishes by 20:00.')
      return
    }
    const id = live
      ? crypto.randomUUID()
      : `PNW-${Math.max(...store.bookings.map((b) => Number(b.id.split('-')[1])), 1000) + 1}`
    const b: Booking = {
      id,
      vehicleId,
      region: bookingRegion,
      date,
      time,
      duration: bookingDuration,
      service: s.name,
      price: Number(price),
      arrivalWindow: 30,
      staffIds: assigned,
      status: 'Confirmed',
      paid: false,
      address: address.trim(),
      notes,
    }
    onCreate(b)
  }
  return (
    <form className="booking-form new-booking-form" onSubmit={submit}>
      <section className="new-booking-section" aria-labelledby="booking-customer-heading">
        <h3 id="booking-customer-heading">Customer & item</h3>
        <BookingCustomerSearch store={store} onSelect={chooseCustomer} />
        <div className="form-grid">
          <label className="field">
            Customer
            <Select
              aria-label="Customer"
              value={customerId}
              onChange={(e) => chooseCustomer(e.target.value)}
            >
              {store.customers
                .filter((customer) =>
                  store.vehicles.some((vehicle) => vehicle.customerId === customer.id),
                )
                .map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.name}
                  </option>
                ))}
            </Select>
          </label>
          <label className="field">
            Vehicle / item
            <Select
              aria-label="Vehicle / item"
              value={vehicleId}
              onChange={(e) => setVehicleId(e.target.value)}
            >
              {store.vehicles
                .filter((vehicle) => vehicle.customerId === customerId)
                .map((vehicle) => (
                  <option key={vehicle.id} value={vehicle.id}>
                    {[vehicle.model, vehicle.plate].filter(Boolean).join(' · ')}
                  </option>
                ))}
            </Select>
          </label>
        </div>
      </section>
      <section className="new-booking-section" aria-labelledby="booking-location-heading">
        <h3 id="booking-location-heading">Location</h3>
        <div className="form-grid booking-location-grid">
          <label className="field">
            Service region
            <Select
              aria-label="Service region"
              value={bookingRegion}
              onChange={(e) => {
                setBookingRegion(e.target.value as Region)
                setRegionTouched(true)
                setAssigned([])
                setAddress('')
                setError('')
              }}
            >
              <option value="Unassigned" disabled>
                Choose region
              </option>
              {(['Geneva', 'Ticino'] as const).map((region) => (
                <option
                  key={region}
                  value={region}
                  disabled={!store.settings.regions[region].enabled}
                >
                  {region}
                  {!store.settings.regions[region].enabled ? ' · paused' : ''}
                </option>
              ))}
            </Select>
          </label>
          <label className="field">
            Service address
            <input
              list="booking-saved-addresses"
              value={address}
              required
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Street, parking or meeting point"
              autoComplete="street-address"
            />
            <datalist id="booking-saved-addresses">
              {[...new Set(c.addresses ?? [c.address])].filter(Boolean).map((saved) => (
                <option key={saved} value={saved} />
              ))}
            </datalist>
          </label>
        </div>
      </section>
      <section className="new-booking-section" aria-labelledby="booking-service-heading">
        <div className="new-booking-section-heading">
          <h3 id="booking-service-heading">Service</h3>
          <div className="selection-tabs" aria-label="Service type">
            <button
              type="button"
              aria-pressed={!custom}
              disabled={!availableServices.some((service) => service.name !== CUSTOM_SERVICE)}
              onClick={() =>
                setService(
                  availableServices.find((service) => service.name !== CUSTOM_SERVICE)!.name,
                )
              }
            >
              Package
            </button>
            <button type="button" aria-pressed={custom} onClick={() => setService(CUSTOM_SERVICE)}>
              Custom
            </button>
          </div>
        </div>
        {!custom && (
          <label className="field">
            Package
            <Select
              aria-label="Package"
              value={service}
              onChange={(e) => setService(e.target.value)}
            >
              {availableServices
                .filter((service) => service.name !== CUSTOM_SERVICE)
                .map((service) => (
                  <option key={service.name} value={service.name}>
                    {size ? service.name.split(' · ')[0] : service.name.replace(' · L+', ' · XL')}
                  </option>
                ))}
            </Select>
          </label>
        )}
        <div className="form-grid booking-pair-grid">
          <label className="field">
            {custom ? 'Custom price · CHF' : 'Agreed price · CHF'}
            <input
              required
              type="number"
              min="0"
              step="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder={custom ? 'Enter price' : 'Package price'}
            />
          </label>
          <label className="field">
            Duration · minutes
            <input
              required
              type="number"
              min="1"
              max="480"
              step="1"
              readOnly={!custom}
              value={custom ? duration : String(s?.duration ?? '')}
              onChange={(e) => setDuration(e.target.value)}
            />
          </label>
        </div>
      </section>
      <section className="new-booking-section" aria-labelledby="booking-schedule-heading">
        <h3 id="booking-schedule-heading">Schedule & team</h3>
        <div className="form-grid booking-pair-grid">
          <label className="field">
            Date
            <input
              required
              type="date"
              value={date}
              min="2020-01-01"
              max="2100-12-31"
              onInput={(e) => setDate(e.currentTarget.value)}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label className="field">
            Start time · Zurich
            <input
              required
              type="time"
              min="07:00"
              max="19:00"
              step="900"
              value={time}
              onInput={(e) => setTime(e.currentTarget.value)}
              onChange={(e) => setTime(e.target.value)}
            />
          </label>
        </div>
        <fieldset className="staff-picker">
          <legend>Assign team{bookingRegion !== 'Unassigned' ? ` · ${bookingRegion}` : ''}</legend>
          {bookingRegion === 'Unassigned' ? (
            <p className="booking-team-caption">Choose a service region to see the team.</p>
          ) : (
            <>
              {!staff.some(
                (member) => member.region === bookingRegion && canAssignWash(member),
              ) && (
                <div className="booking-team-setup">
                  <strong>No active washers in {bookingRegion}</strong>
                  {canAddStaff ? (
                    <>
                      <label className="field">
                        Team member name
                        <input
                          value={staffName}
                          onChange={(e) => setStaffName(e.target.value)}
                          placeholder="Full name"
                        />
                      </label>
                      <button
                        type="button"
                        className="btn"
                        disabled={!staffName.trim()}
                        onClick={() => {
                          const name = staffName.trim(),
                            id = crypto.randomUUID()
                          onAddStaff({
                            id,
                            name,
                            region: bookingRegion,
                            roles: ['washer'],
                            active: true,
                            initials: name
                              .split(/\s+/)
                              .slice(0, 2)
                              .map((part) => part[0])
                              .join(''),
                          })
                          setAssigned([id])
                          setStaffName('')
                        }}
                      >
                        Add & assign
                      </button>
                    </>
                  ) : (
                    <p>Ask an administrator to add the team for this region.</p>
                  )}
                </div>
              )}
              {staff
                .filter((member) => member.region === bookingRegion && canAssignWash(member))
                .map((member) => (
                  <label key={member.id}>
                    <input
                      type="checkbox"
                      checked={assigned.includes(member.id)}
                      onChange={(e) =>
                        setAssigned(
                          e.target.checked
                            ? [...assigned, member.id]
                            : assigned.filter((id) => id !== member.id),
                        )
                      }
                    />
                    <Avatar small name={member.name} />
                    {member.name}
                  </label>
                ))}
            </>
          )}
        </fieldset>
        {assigned.length > 0 &&
          store.bookings.some((existing) =>
            overlaps({ date, time, duration: bookingDuration, staffIds: assigned }, existing),
          ) && (
            <p className="booking-overlap-note" role="note">
              This time overlaps another booking. You can still create this booking.
            </p>
          )}
      </section>
      <details className="booking-optional-notes">
        <summary>
          Add booking notes <span>Optional</span>
        </summary>
        <label className="field">
          Booking notes
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Access instructions, special requests…"
          />
        </label>
      </details>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <div className="form-actions">
        <span className="booking-quote-summary">
          <strong>
            {price.trim() && Number.isFinite(Number(price))
              ? money(Number(price))
              : 'Enter a price'}
          </strong>
          <span>·</span>
          {bookingDuration || '—'} min
          {bookingRegion !== 'Unassigned' && (
            <>
              <span>·</span>
              {bookingRegion}
            </>
          )}
        </span>
        <button className="btn primary" type="submit" disabled={!s}>
          Create booking
        </button>
      </div>
    </form>
  )
}

function CreateCustomer({ onCreate }: { onCreate: (c: Customer, v: Vehicle) => void }) {
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const d = new FormData(e.currentTarget),
      get = (k: string) => String(d.get(k) ?? '').trim(),
      id = crypto.randomUUID()
    const address = get('address'),
      contact = get('contact') || get('name')
    onCreate(
      {
        id,
        name: get('name'),
        type: get('type') as Customer['type'],
        region: get('region') as Region,
        email: get('email'),
        phone: get('phone'),
        contact,
        contacts: [contact],
        address,
        addresses: address ? [address] : [],
        notes: get('notes'),
        whatsappOptIn: false,
      },
      {
        id: crypto.randomUUID(),
        customerId: id,
        model: get('model'),
        plate: get('plate'),
        color: '',
        size: get('size'),
        notes: '',
      },
    )
  }
  return (
    <form className="booking-form" onSubmit={submit}>
      <h2>New customer</h2>
      <div className="form-grid">
        <label className="field">
          Customer name
          <input required name="name" autoComplete="off" />
        </label>
        <label className="field">
          Type
          <FormSelect
            name="type"
            label="Customer type"
            initial="Private"
            options={['Private', 'Business']}
          />
        </label>
        <label className="field">
          Region
          <FormSelect
            name="region"
            label="Customer region"
            initial="Geneva"
            options={['Geneva', 'Ticino']}
          />
        </label>
        <label className="field">
          Contact name
          <input name="contact" />
        </label>
        <label className="field">
          Email
          <input name="email" type="email" />
        </label>
        <label className="field">
          Phone
          <input name="phone" type="tel" placeholder="+41 …" />
        </label>
        <label className="field full">
          Service address
          <input name="address" />
        </label>
        <label className="field">
          Vehicle make and model
          <input required name="model" placeholder="e.g. Porsche Cayenne" />
        </label>
        <label className="field">
          Registration
          <input name="plate" />
        </label>
        <label className="field">
          Vehicle size
          <FormSelect
            name="size"
            label="Vehicle size"
            initial=""
            options={['', 'Compact', 'Sedan', 'SUV', 'Custom']}
          />
        </label>
        <label className="field full">
          Internal notes
          <textarea name="notes" />
        </label>
      </div>
      <div className="form-actions">
        <button className="btn primary">Add customer</button>
      </div>
    </form>
  )
}

function FormSelect({
  name,
  label,
  initial,
  options,
}: {
  name: string
  label: string
  initial: string
  options: string[]
}) {
  const [value, setValue] = useState(
    initial === 'Estate' && options.includes('Sedan') ? 'Sedan' : initial,
  )
  return (
    <Select name={name} aria-label={label} value={value} onChange={(e) => setValue(e.target.value)}>
      {options.map((x) => (
        <option key={x} value={x}>
          {sizeLabels[x] ?? (x || 'Not set')}
        </option>
      ))}
    </Select>
  )
}
