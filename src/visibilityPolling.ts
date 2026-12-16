// Poll only while this tab can use the result. Resume once when due, and never overlap.
export function pollWhileVisible(check: () => Promise<void>, intervalMs = 30_000) {
  let stopped = false,
    inFlight = false,
    nextAt = Date.now() + intervalMs
  let timer: ReturnType<typeof setTimeout> | undefined
  const visible = () => document.visibilityState === 'visible' && navigator.onLine !== false
  const schedule = () => {
    clearTimeout(timer)
    if (!stopped && !inFlight && visible())
      timer = setTimeout(run, Math.max(0, nextAt - Date.now()))
  }
  const run = async () => {
    if (stopped || inFlight || !visible()) return
    inFlight = true
    try {
      await check()
    } catch {
      /* Retry reads only on the next scheduled check. */
    } finally {
      inFlight = false
      nextAt = Date.now() + intervalMs
      schedule()
    }
  }
  document.addEventListener('visibilitychange', schedule)
  window.addEventListener('online', schedule)
  window.addEventListener('offline', schedule)
  schedule()
  return () => {
    stopped = true
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', schedule)
    window.removeEventListener('online', schedule)
    window.removeEventListener('offline', schedule)
  }
}
