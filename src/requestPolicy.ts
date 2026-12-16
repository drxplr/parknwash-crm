// A CRM write with an unknown outcome must be reviewed, never replayed by the SDK.
// Startup reads retain the explicit, bounded retry in connectionRecovery.ts.
export const crmDatabaseOptions = { retry: false } as const
export const revisionConflictMessage =
  'Someone else changed this workspace. Reload the latest data, then apply your edit again.'
export function isRevisionConflict(error: unknown) {
  if (!error || typeof error !== 'object') return false
  const code = (error as { code?: string }).code
  return code === 'PNW01' || code === '40001'
}
