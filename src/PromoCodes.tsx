import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Plus, RefreshCw, Search, X, CalendarDays, ChevronDown } from 'lucide-react'
import { PageHeader } from './PageHeader'
import { promoLabel, promoDiscount } from './promoRepository'
import { swissInstant } from './model'
import type { Promo, PromoApi, PromoInput } from './promoRepository'
import './PromoCodes.css'

const packages = ['Essential', 'Complete', 'Signature']
const regions = ['ticino', 'geneva']
function localTime(iso: string | null) {
  if (!iso) return ''
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Zurich',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(iso))
  const get = (type: string) => parts.find((p) => p.type === type)!.value
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`
}
function instant(value: string) {
  if (!value) return null
  const [date, time] = value.split('T')
  const milliseconds = swissInstant(date, time)
  if (!Number.isFinite(milliseconds)) throw new Error('Choose a valid date and time.')
  return new Date(milliseconds).toISOString()
}
function status(promo: Promo) {
  if (!promo.enabled) return 'Off'
  if (promo.starts_at && Date.parse(promo.starts_at) > Date.now()) return 'Scheduled'
  if (promo.ends_at && Date.parse(promo.ends_at) <= Date.now()) return 'Expired'
  return 'Active'
}
function editable(promo: Promo): PromoInput {
  return {
    code: promo.code,
    discount_type: promo.discount_type,
    discount_percent: promo.discount_percent,
    discount_amount_chf: promo.discount_amount_chf,
    packages: promo.packages,
    regions: promo.regions,
    first_wash_only: promo.first_wash_only,
    enabled: promo.enabled,
    starts_at: promo.starts_at,
    ends_at: promo.ends_at,
  }
}
export function PromoCodes({ api }: { api: PromoApi }) {
  const [items, setItems] = useState<Promo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')
  const [editor, setEditor] = useState<Promo | 'new' | null>(null)
  const [busy, setBusy] = useState('')
  const mounted = useRef(true)
  async function load() {
    setLoading(true)
    setError('')
    try {
      const next = await api.list()
      if (mounted.current) setItems(next)
    } catch (e) {
      if (mounted.current) setError(e instanceof Error ? e.message : 'Could not load promo codes.')
    } finally {
      if (mounted.current) setLoading(false)
    }
  }
  useEffect(() => {
    mounted.current = true
    void load()
    return () => {
      mounted.current = false
    }
  }, [api])
  function remember(next: Promo) {
    setItems((current) =>
      [...current.filter((item) => item.id !== next.id), next].sort((a, b) =>
        a.code.localeCompare(b.code),
      ),
    )
  }
  async function toggle(promo: Promo) {
    if (busy) return
    setBusy(promo.id)
    setError('')
    setNotice('')
    try {
      remember(await api.save({ ...editable(promo), enabled: !promo.enabled }, promo))
      setNotice(promo.enabled ? 'Code switched off.' : 'Code switched on.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not change this code.')
    } finally {
      setBusy('')
    }
  }
  const shown = items.filter((item) => item.code.includes(query.trim().toLowerCase()))
  return (
    <>
      <PageHeader
        title="Promo codes"
        meta="Changes apply to the website calculator."
        filters={
          <label className="promo-search">
            <Search size={15} />
            <input
              aria-label="Search promo codes"
              placeholder="Search codes"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        }
        actions={
          <>
            <button className="btn" disabled={loading || !!busy} onClick={() => void load()}>
              <RefreshCw size={15} />
              Refresh
            </button>
            <button className="btn primary" onClick={() => setEditor('new')}>
              <Plus size={15} />
              New code
            </button>
          </>
        }
      />
      <section className="promo-workspace" aria-busy={loading || !!busy}>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="promo-notice" role="status">
            {notice}
          </p>
        )}
        <div className="promo-table-wrap">
          <table className="promo-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Discount</th>
                <th>Packages</th>
                <th>Region</th>
                <th>Conditions</th>
                <th>Status</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((promo) => (
                <tr key={promo.id}>
                  <td>
                    <strong>{promo.code}</strong>
                  </td>
                  <td>
                    <strong>{promoLabel(promo)}</strong>
                    <small>
                      {promo.discount_type === 'amount' ? 'Fixed discount' : 'Percentage'}
                    </small>
                  </td>
                  <td>{promo.packages.join(', ')}</td>
                  <td>
                    {promo.regions
                      .map((region) => (region === 'geneva' ? 'Geneva' : 'Ticino'))
                      .join(', ')}
                  </td>
                  <td>
                    {promo.first_wash_only ? 'First wash' : 'Any wash'}
                    {promo.ends_at && (
                      <small>Until {localTime(promo.ends_at).replace('T', ' ')} · Zurich</small>
                    )}
                  </td>
                  <td>
                    <span
                      className={`promo-state ${status(promo) === 'Active' ? 'is-active' : ''}`}
                    >
                      {status(promo)}
                    </span>
                  </td>
                  <td>
                    <div className="promo-row-actions">
                      <button
                        className="btn small-btn"
                        disabled={!!busy}
                        onClick={() => setEditor(promo)}
                      >
                        Edit
                      </button>
                      <button
                        className="btn small-btn"
                        disabled={!!busy}
                        onClick={() => void toggle(promo)}
                      >
                        {promo.enabled ? 'Switch off' : 'Switch on'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!shown.length && (
            <p className="promo-empty">
              {loading
                ? 'Loading codes…'
                : query
                  ? 'No matching codes.'
                  : 'No promo codes yet. Create your first one.'}
            </p>
          )}
        </div>
      </section>
      {editor && (
        <PromoEditor
          key={editor === 'new' ? 'new' : editor.id}
          previous={editor === 'new' ? undefined : editor}
          onClose={() => setEditor(null)}
          onSave={async (draft) => {
            const next = await api.save(draft, editor === 'new' ? undefined : editor)
            remember(next)
            setEditor(null)
            setNotice('Code saved. Website checks use the new settings.')
          }}
        />
      )}
    </>
  )
}
function PromoEditor({
  previous,
  onClose,
  onSave,
}: {
  previous?: Promo
  onClose: () => void
  onSave: (draft: PromoInput) => Promise<void>
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState<PromoInput>(
    previous
      ? editable(previous)
      : {
          code: '',
          discount_type: 'percent',
          discount_percent: 10,
          discount_amount_chf: null,
          packages,
          regions,
          first_wash_only: true,
          enabled: true,
          starts_at: null,
          ends_at: null,
        },
  )
  const savedDiscounts = useRef({
    percent: previous?.discount_percent ?? 10,
    amount: previous?.discount_amount_chf ?? 20,
  })
  function chooseDiscount(type: PromoInput['discount_type']) {
    const current =
      draft.discount_type === 'percent' ? draft.discount_percent : draft.discount_amount_chf
    if (current != null) savedDiscounts.current[draft.discount_type] = current
    setDraft({
      ...draft,
      discount_type: type,
      discount_percent: type === 'percent' ? savedDiscounts.current.percent : null,
      discount_amount_chf: type === 'amount' ? savedDiscounts.current.amount : null,
    })
  }
  const [start, setStart] = useState(localTime(draft.starts_at)),
    [end, setEnd] = useState(localTime(draft.ends_at))
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  useEffect(() => {
    ref.current?.showModal()
    ref.current?.querySelector<HTMLInputElement>('input')?.focus()
  }, [])
  function select(key: 'packages' | 'regions', value: string) {
    setDraft({
      ...draft,
      [key]: draft[key].includes(value)
        ? draft[key].filter((item) => item !== value)
        : [...draft[key], value],
    })
  }
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setError('')
    if (!/^[a-z0-9][a-z0-9_-]{2,31}$/i.test(draft.code.trim())) {
      setError('Use 3–32 letters, numbers, hyphens or underscores.')
      return
    }
    const value =
      draft.discount_type === 'amount' ? draft.discount_amount_chf : draft.discount_percent
    if (
      value == null ||
      !Number.isFinite(value) ||
      value <= 0 ||
      (draft.discount_type === 'percent'
        ? !Number.isInteger(value) || value > 100
        : value > 100000 || Math.abs(value * 100 - Math.round(value * 100)) > 0.00001)
    ) {
      setError(
        draft.discount_type === 'amount'
          ? 'Enter a CHF amount from 0.01 to 100,000, with up to two decimals.'
          : 'Enter a whole percentage from 1 to 100.',
      )
      return
    }
    if (!draft.packages.length || !draft.regions.length) {
      setError('Choose at least one package and region.')
      return
    }
    try {
      const starts_at = instant(start),
        ends_at = instant(end)
      if (starts_at && ends_at && ends_at <= starts_at)
        throw new Error('The end must be after the start.')
      setBusy(true)
      await onSave({ ...draft, starts_at, ends_at })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save this code.')
      setBusy(false)
    }
  }
  return (
    <dialog
      ref={ref}
      className="promo-dialog"
      aria-labelledby="promo-editor-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
    >
      <div className="dialog-top">
        <h2 id="promo-editor-title">{previous ? 'Edit promo code' : 'New promo code'}</h2>
        <button
          type="button"
          className="icon-btn"
          aria-label="Close promo editor"
          disabled={busy}
          onClick={onClose}
        >
          <X size={18} />
        </button>
      </div>
      <form onSubmit={submit} aria-busy={busy}>
        <fieldset disabled={busy} className="promo-editor-fields">
          <section className="promo-editor-section">
            <label className="field">
              Code
              <input
                autoFocus
                autoComplete="off"
                required
                maxLength={32}
                placeholder="e.g. welcome20"
                value={draft.code}
                onChange={(e) => setDraft({ ...draft, code: e.target.value.toLowerCase() })}
              />
            </label>
            <div className="promo-discount-controls">
              <div className="promo-discount-type" role="group" aria-label="Discount type">
                {(['percent', 'amount'] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    aria-pressed={draft.discount_type === type}
                    onClick={() => chooseDiscount(type)}
                  >
                    {type === 'percent' ? 'Percentage · %' : 'Fixed amount · CHF'}
                  </button>
                ))}
              </div>
              <label className="field">
                {draft.discount_type === 'amount' ? 'Discount · CHF' : 'Discount · %'}
                <input
                  type="number"
                  min={draft.discount_type === 'amount' ? 0.01 : 1}
                  max={draft.discount_type === 'amount' ? 100000 : 100}
                  step={draft.discount_type === 'amount' ? '0.01' : '1'}
                  required
                  value={
                    (draft.discount_type === 'amount'
                      ? draft.discount_amount_chf
                      : draft.discount_percent) ?? ''
                  }
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      [draft.discount_type === 'amount'
                        ? 'discount_amount_chf'
                        : 'discount_percent']:
                        e.target.value === '' ? null : Number(e.target.value),
                    })
                  }
                />
              </label>
            </div>
            <p className="promo-preview">
              On CHF 100:{' '}
              <strong>CHF {(100 - promoDiscount(100, draft)).toLocaleString('en-CH')}</strong>
              <span> after discount</span>
            </p>
          </section>
          <section className="promo-editor-section">
            <fieldset className="promo-options">
              <legend>Packages</legend>
              {packages.map((item) => (
                <label key={item}>
                  <input
                    type="checkbox"
                    checked={draft.packages.includes(item)}
                    onChange={() => select('packages', item)}
                  />
                  {item}
                </label>
              ))}
            </fieldset>
            <fieldset className="promo-options">
              <legend>Regions</legend>
              {regions.map((item) => (
                <label key={item}>
                  <input
                    type="checkbox"
                    checked={draft.regions.includes(item)}
                    onChange={() => select('regions', item)}
                  />
                  {item === 'geneva' ? 'Geneva' : 'Ticino'}
                </label>
              ))}
            </fieldset>
          </section>
          <section className="promo-editor-section">
            <div className="promo-condition-toggles">
              <label className="promo-checkbox">
                <input
                  type="checkbox"
                  checked={draft.first_wash_only}
                  onChange={(e) => setDraft({ ...draft, first_wash_only: e.target.checked })}
                />
                First wash only
              </label>
              <label className="promo-checkbox">
                <input
                  type="checkbox"
                  checked={draft.enabled}
                  onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
                />
                Enabled
              </label>
            </div>
            <details className="promo-validity" open={!!previous?.starts_at || !!previous?.ends_at}>
              <summary>
                <CalendarDays size={15} />
                <span>Validity dates</span>
                <small>{start || end ? 'Date limits set' : 'No date limits'}</small>
                <ChevronDown size={14} />
              </summary>
              <div className="form-grid">
                <label className="field">
                  Starts · Europe/Zurich
                  <input
                    type="datetime-local"
                    value={start}
                    onChange={(e) => setStart(e.target.value)}
                  />
                </label>
                <label className="field">
                  Ends · Europe/Zurich
                  <input
                    type="datetime-local"
                    value={end}
                    onChange={(e) => setEnd(e.target.value)}
                  />
                </label>
              </div>
            </details>
          </section>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="promo-editor-actions">
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button className="btn primary">{busy ? 'Saving…' : 'Save code'}</button>
          </div>
        </fieldset>
      </form>
    </dialog>
  )
}
