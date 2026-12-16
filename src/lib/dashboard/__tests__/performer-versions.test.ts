import { buildDashboardInputForVersion } from '@/src/lib/dashboard/query-factory'
import {
  averagesByPerformerVer,
  comparePerformerVer,
  isPerformerVerList,
  parsePerformerVerParam,
  performerVerBarKey,
  resolvePerformerVers,
  togglePerformerVer,
  toPerformerVer,
  versionRunsHref,
} from '@/src/lib/dashboard/performer-versions'
import { getChartLanguage } from '@/src/lib/sdk-version-service'

describe('selection', () => {
  test('defaults to the highest version', () => {
    expect(resolvePerformerVers([1, 10, 2], null)).toEqual([10])
    expect(resolvePerformerVers([], null)).toEqual([])
  })

  test('uses the pick, highest first, and ignores versions that are gone', () => {
    expect(resolvePerformerVers([3, 2, 1], [1, 3])).toEqual([3, 1])
    expect(resolvePerformerVers([2, 1], [1, 7])).toEqual([1])
    expect(resolvePerformerVers([2, 1], [7])).toEqual([2])
  })

  test('toggles versions and keeps the last one ticked', () => {
    expect(togglePerformerVer([2], 1)).toEqual([2, 1])
    expect(togglePerformerVer([2, 1], 2)).toEqual([1])
    expect(togglePerformerVer([1], 1)).toEqual([1])
  })
})

test('the version list is queried with the language the charts query', () => {
  expect(getChartLanguage('dotnet')).toBe('.NET')
  expect(getChartLanguage('node')).toBe('Node')
  expect(getChartLanguage('quarkus', 'Quarkus Native')).toBe('Quarkus Native')
})

test('reads and orders performerVer values', () => {
  expect([toPerformerVer(2), toPerformerVer('2'), toPerformerVer(null), toPerformerVer(undefined), toPerformerVer('x')])
    .toEqual([2, 2, null, null, null])
  expect([null, 10, 2].sort(comparePerformerVer)).toEqual([2, 10, null])
})

test('a request field must be an array of integers', () => {
  expect([[], [1, 2]].every(isPerformerVerList)).toBe(true)
  expect([null, 1, '1', ['1'], [1.5], [null]].some(isPerformerVerList)).toBe(false)
})

test('bars that share a name get different keys', () => {
  expect(performerVerBarKey('3.10.2', 1)).not.toBe(performerVerBarKey('3.10.2', 2))
  expect(performerVerBarKey('3.10.2', null)).toBe('3.10.2')
})

test('averages never mix performer versions', () => {
  expect(averagesByPerformerVer([
    { value: 100, performerVer: 2 },
    { value: 10, performerVer: 1 },
    { value: 20, performerVer: 1 },
    { value: 999 },
  ])).toEqual([{ performerVer: 1, value: 15 }, { performerVer: 2, value: 100 }])
})

describe('version page', () => {
  test('links carry the performer version of the bar', () => {
    const href = versionRunsHref('main@a1b2c3d', new URLSearchParams({ metric: 'duration_average_us', sdk: 'C++' }), 2)
    const url = new URL(href, 'http://localhost')
    expect(url.pathname).toBe('/versions/main%40a1b2c3d/runs')
    expect(Object.fromEntries(url.searchParams)).toEqual({ metric: 'duration_average_us', sdk: 'C++', performerVer: '2' })
  })

  test('a link without a valid param means 1', () => {
    expect([null, '', 'abc', '2'].map(parsePerformerVerParam)).toEqual([1, 1, 1, 2])
  })

  test.each([
    {},
    { horizontalScaling: '20' },
    { systemMetric: 'processCpu', metric: 'processCpu' },
    { transactionThreads: '1', metric: 'operations_total' },
    { reactiveAPI: 'ASYNC' },
  ])('queries only its performer version for %j', (params) => {
    const input = buildDashboardInputForVersion({ sdk: '.NET', metric: 'duration_average_us', performerVer: 2, ...params })
    expect(input.performerVers).toEqual([2])
    expect(input.databaseCompare.vars).not.toHaveProperty('performerVer')
  })
})
