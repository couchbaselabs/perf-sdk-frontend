import type { DashboardInput } from '@/src/lib/dashboard/queries'
import { DataTransformers } from '@/src/shared/data/transformers'

export const CHART_CSV_HEADERS = [
  'Chart',
  'SDK',
  'SDK Version',
  'Performer Version',
  'Cluster Version',
  'Threads',
  'Metric',
  'Value',
  'Run Count',
  'Run IDs',
  'Last Run',
] as const

export type ChartCsvRow = Record<typeof CHART_CSV_HEADERS[number], string | number>

// The parts of a React Query cache entry that the CSV needs. The key is the one
// DashboardResults uses, ['dashboardResults', inputKey, selectedMetric, title].
export interface ChartQuery {
  queryKey: readonly unknown[]
  state: { status: string; data?: unknown }
}

interface BarChartResponse {
  data?: { type?: string; results?: unknown[]; selectedVersion?: string }
}

/**
 * One row per bar, for charts whose data has loaded. A chart that loads a new
 * selection has a new key with no data yet, so it adds no rows.
 */
export function buildChartCsvRows(queries: readonly ChartQuery[]): ChartCsvRow[] {
  return queries.flatMap(({ queryKey, state }) => {
    const chart = (state.data as BarChartResponse | undefined)?.data
    if (state.status !== 'success' || chart?.type !== 'bar') return []

    const input = JSON.parse(String(queryKey[1])) as DashboardInput
    const { cluster, impl, vars } = input.databaseCompare
    const yAxis = input.yAxes[0]
    const isScalingChart = input.hAxis.databaseField === 'vars.horizontalScaling'

    return DataTransformers.toBarChartFromDashboard(chart).map((bar) => {
      const runIds: string[] = bar.runIds
      return {
        'Chart': String(queryKey[3]),
        'SDK': impl.language,
        'SDK Version': isScalingChart ? chart.selectedVersion ?? '' : bar.name,
        'Performer Version': bar.performerVer ?? '',
        'Cluster Version': cluster.version,
        'Threads': isScalingChart ? bar.name : vars.horizontalScaling ?? '',
        'Metric': yAxis.type === 'buckets' ? yAxis.column : yAxis.type === 'metric' ? yAxis.metric : yAxis.type,
        'Value': bar.value,
        // Metric charts come back without run IDs, so the count is unknown and not zero.
        'Run Count': runIds.length || '',
        'Run IDs': runIds.join('; '),
        'Last Run': bar.datetime ?? '',
      }
    })
  })
}
