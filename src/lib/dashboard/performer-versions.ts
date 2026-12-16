// performerVer is a number in a run's vars. It goes up when a performer changes in a way
// that affects results, so results of different versions must not be averaged together.

// URL search param that carries a bar's performerVer to its version page.
export const PERFORMER_VER_PARAM = 'performerVer'

// Links without the param come from charts that only showed performerVer 1.
const DEFAULT_PERFORMER_VER = 1

/** Reads a performerVer from run vars or from a SQL text column. Null when missing. */
export function toPerformerVer(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null
  if (value === '') return null
  const performerVer = Number(value)
  return Number.isFinite(performerVer) ? performerVer : null
}

/** Ascending order, with missing values last. */
export function comparePerformerVer(a: number | null | undefined, b: number | null | undefined): number {
  const left = a ?? Infinity
  const right = b ?? Infinity
  return left === right ? 0 : left < right ? -1 : 1
}

/** Identifies one bar, as bars of different performer versions can share a name. */
export function performerVerBarKey(name: string, performerVer: number | null | undefined): string {
  return performerVer == null ? name : `${name}|p${performerVer}`
}

/** Short form for axis labels, explained by a note under the chart. */
export function performerVerTag(performerVer: number): string {
  return `p${performerVer}`
}

export function parsePerformerVerParam(value: string | null | undefined): number {
  return value && /^\d+$/.test(value) ? Number(value) : DEFAULT_PERFORMER_VER
}

export function isPerformerVerList(value: unknown): value is number[] {
  return Array.isArray(value) && value.every((item) => Number.isInteger(item))
}

/**
 * The performer versions to show, highest first. Uses the user's pick where it still
 * exists, else the highest version. Empty only when none are available.
 */
export function resolvePerformerVers(available: readonly number[], pick: readonly number[] | null): number[] {
  const highestFirst = [...available].sort((a, b) => b - a)
  const picked = highestFirst.filter((version) => pick?.includes(version))
  return picked.length > 0 ? picked : highestFirst.slice(0, 1)
}

/** Ticks or unticks a version. The last ticked version stays ticked. */
export function togglePerformerVer(selected: readonly number[], version: number): number[] {
  if (!selected.includes(version)) return [...selected, version]
  return selected.length > 1 ? selected.filter((item) => item !== version) : [...selected]
}

/** One average per performer version, lowest version first. Skips bars without a version. */
export function averagesByPerformerVer(
  bars: ReadonlyArray<{ value?: number; performerVer?: number | null }>
): Array<{ performerVer: number; value: number }> {
  const totals = new Map<number, { sum: number; count: number }>()
  for (const { value, performerVer } of bars) {
    if (performerVer == null) continue
    const total = totals.get(performerVer) ?? { sum: 0, count: 0 }
    totals.set(performerVer, { sum: total.sum + (value ?? 0), count: total.count + 1 })
  }
  return Array.from(totals, ([performerVer, { sum, count }]) => ({ performerVer, value: sum / count }))
    .sort((a, b) => a.performerVer - b.performerVer)
}

/** Link to a version's runs page. The page needs the bar's performerVer to show the same chart value. */
export function versionRunsHref(version: string, params: URLSearchParams, performerVer: number | null | undefined): string {
  const query = new URLSearchParams(params)
  if (performerVer != null) query.set(PERFORMER_VER_PARAM, String(performerVer))
  return `/versions/${encodeURIComponent(version)}/runs?${query}`
}
