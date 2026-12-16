import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { pollWhileVisible } from './visibilityPolling'
let doc: EventTarget & { visibilityState: string }, win: EventTarget, network: { onLine: boolean }
let stop: (() => void) | undefined
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-16T12:00:00Z'))
  doc = Object.assign(new EventTarget(), { visibilityState: 'visible' })
  win = new EventTarget()
  network = { onLine: true }
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', win)
  vi.stubGlobal('navigator', network)
})
afterEach(() => {
  stop?.()
  stop = undefined
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
describe('visible-tab revision checks', () => {
  it('waits 30 seconds after initial loading and stops when disposed', async () => {
    const check = vi.fn(async () => {})
    stop = pollWhileVisible(check)
    await vi.advanceTimersByTimeAsync(29999)
    expect(check).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(check).toHaveBeenCalledTimes(1)
    stop()
    await vi.advanceTimersByTimeAsync(120000)
    expect(check).toHaveBeenCalledTimes(1)
  })
  it('makes no requests in a hidden tab and checks once on overdue return', async () => {
    const check = vi.fn(async () => {})
    doc.visibilityState = 'hidden'
    stop = pollWhileVisible(check)
    await vi.advanceTimersByTimeAsync(120000)
    expect(check).not.toHaveBeenCalled()
    doc.visibilityState = 'visible'
    doc.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(0)
    expect(check).toHaveBeenCalledTimes(1)
  })
  it('pauses offline and resumes without an immediate burst', async () => {
    const check = vi.fn(async () => {})
    stop = pollWhileVisible(check)
    network.onLine = false
    win.dispatchEvent(new Event('offline'))
    await vi.advanceTimersByTimeAsync(120000)
    expect(check).not.toHaveBeenCalled()
    network.onLine = true
    win.dispatchEvent(new Event('online'))
    await vi.advanceTimersByTimeAsync(0)
    expect(check).toHaveBeenCalledTimes(1)
    win.dispatchEvent(new Event('online'))
    doc.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(100)
    expect(check).toHaveBeenCalledTimes(1)
  })
  it('never overlaps a slow request even when visibility changes', async () => {
    let finish!: () => void
    const check = vi.fn(
      () =>
        new Promise<void>((r) => {
          finish = r
        }),
    )
    stop = pollWhileVisible(check)
    await vi.advanceTimersByTimeAsync(30000)
    await vi.advanceTimersByTimeAsync(120000)
    doc.dispatchEvent(new Event('visibilitychange'))
    expect(check).toHaveBeenCalledTimes(1)
    finish()
    await vi.advanceTimersByTimeAsync(29999)
    expect(check).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(check).toHaveBeenCalledTimes(2)
    finish()
  })
  it('backs off to the scheduled interval after a failed read instead of spinning', async () => {
    const check = vi.fn(async () => {
      throw new Error('network interrupted')
    })
    stop = pollWhileVisible(check)
    await vi.advanceTimersByTimeAsync(30000)
    expect(check).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(29999)
    expect(check).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(check).toHaveBeenCalledTimes(2)
  })
})
