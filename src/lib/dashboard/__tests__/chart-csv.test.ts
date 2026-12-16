import { buildChartCsvRows, type ChartQuery } from '@/src/lib/dashboard/chart-csv'
import {
  createHorizontalScalingInput,
  createKVOperationInput,
  createSystemMetricInput,
  type DashboardInput,
} from '@/src/lib/dashboard/queries'

function chartQuery(title: string, input: DashboardInput, chart?: object, status = chart ? 'success' : 'pending'): ChartQuery {
  return {
    queryKey: ['dashboardResults', JSON.stringify(input), 'duration_average_us', title],
    state: { status, data: chart && { success: true, data: { type: 'bar', ...chart } } },
  }
}

const bar = { grouping: '3.10.2', value: 12.5, performerVer: 2, runIds: ['a', 'b'], lastRun: '2026-12-01T00:00:00Z' }

test('writes one row per bar', () => {
  const results = [{ ...bar, performerVer: 1 }, bar]
  const rows = buildChartCsvRows([chartQuery('KV Get - .NET', createKVOperationInput('.NET', 'get'), { results })])
  expect(rows).toHaveLength(2)
  expect(rows[0]['Performer Version']).toBe(1)
  expect(rows[1]).toEqual({
    'Chart': 'KV Get - .NET',
    'SDK': '.NET',
    'SDK Version': '3.10.2',
    'Performer Version': 2,
    'Cluster Version': '8.0.0-3777-enterprise',
    'Threads': 20,
    'Metric': 'duration_average_us',
    'Value': 12.5,
    'Run Count': 2,
    'Run IDs': 'a; b',
    'Last Run': '2026-12-01T00:00:00Z',
  })
})

test('a scaling chart takes threads from the bar and the SDK version from the response', () => {
  const [row] = buildChartCsvRows([
    chartQuery('Scaling', createHorizontalScalingInput('.NET'), { results: [{ ...bar, grouping: '100' }], selectedVersion: '3.10.1' }),
  ])
  expect(row).toMatchObject({ 'SDK Version': '3.10.1', 'Threads': '100' })
})

test('a system metric chart writes its own metric and no run count', () => {
  const [row] = buildChartCsvRows([
    chartQuery('Memory', createSystemMetricInput('.NET', 'memHeapUsedMB'), { results: [{ ...bar, runIds: undefined }] }),
  ])
  expect(row).toMatchObject({ 'Metric': 'memHeapUsedMB', 'Run Count': '', 'Run IDs': '' })
})

test('skips charts that are loading or failed', () => {
  const input = createKVOperationInput('.NET', 'get')
  expect(buildChartCsvRows([
    chartQuery('Loading', input),
    chartQuery('Failed', input, { results: [bar] }, 'error'),
  ])).toEqual([])
})
