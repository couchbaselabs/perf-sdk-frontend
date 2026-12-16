import type { Pool } from 'pg'
import { DashboardService } from '@/src/lib/dashboard-service'
import type { Input } from '@/src/lib/dashboard/dashboard-query-types'
import {
  createHorizontalScalingInput,
  createKVOperationInput,
  createSystemMetricInput,
  type DashboardInput,
} from '@/src/lib/dashboard/queries'
import { DatabaseService } from '@/src/lib/database-service'

interface Query { sql: string; params?: unknown[] }
type Row = Record<string, unknown>

// Records every query. `rowsFor` gives the rows to return.
function fakeDatabase(rowsFor: (sql: string) => Row[] = () => []) {
  const queries: Query[] = []
  const pool = {
    query: async (sql: string, params?: unknown[]) => {
      queries.push({ sql, params })
      return { rows: rowsFor(sql) }
    },
  }
  return { queries, database: new DatabaseService(pool as unknown as Pool) }
}

const isRunsQuery = (sql: string) => sql.includes('#-')

function run(id: string, version: string, performerVer: number | undefined, image: Row = {}, horizontalScaling = 20): Row {
  const params = { impl: { language: '.NET', version, image }, vars: { performerVer, horizontalScaling } }
  return { ...params, params, run_id: id, datetime: String(image.created ?? '2026-01-01T00:00:00Z') }
}

const asInput = (input: DashboardInput, performerVers?: number[]) =>
  ({ ...input, performerVers, annotations: [] }) as unknown as Input

const compare = () => ({ impl: { language: ".NET's" }, vars: { experimentName: null } })

beforeEach(() => { jest.spyOn(console, 'info').mockImplementation(() => {}) })
afterEach(() => { jest.restoreAllMocks() })

describe('getRuns', () => {
  test('sends every value as a parameter', async () => {
    const { queries, database } = fakeDatabase()
    await database.getRuns(compare(), '{impl,version}', [2, 1])
    expect(queries[0].sql).toContain('($1::jsonb #- $2::text[])')
    expect(queries[0].sql).toContain("(params->'vars'->>'performerVer') = ANY($3::text[])")
    expect(queries[0].sql).not.toContain('.NET')
    expect(queries[0].params).toEqual([
      JSON.stringify({ impl: { language: ".NET's" }, vars: {} }), '{impl,version}', ['1', '2'],
    ])
  })

  test('has no condition without performerVers, and matches nothing for an empty list', async () => {
    const { queries, database } = fakeDatabase()
    await database.getRuns(compare(), '{}')
    await database.getRuns(compare(), '{}', [])
    expect(queries[0].sql).not.toContain('performerVer')
    expect(queries[0].params).toHaveLength(2)
    expect(queries[1].params?.[2]).toEqual([])
  })

  test('caches each selection separately, in any order', async () => {
    const { queries, database } = fakeDatabase()
    for (const performerVers of [undefined, [], [1], [2], [1, 2], [2, 1]]) {
      await database.getRuns(compare(), '{}', performerVers)
    }
    expect(queries).toHaveLength(5)
  })
})

test('getPerformerVersions returns integers, highest first', async () => {
  const { queries, database } = fakeDatabase(() => ['2', '10', '1.5', '1'].map((performer_ver) => ({ performer_ver })))
  await expect(database.getPerformerVersions('.NET')).resolves.toEqual([10, 2, 1])
  expect(queries[0].params).toEqual(['.NET'])
  expect(queries[0].sql).toContain("= 'number'")
})

describe('charts', () => {
  // Runs a chart and returns its queries and response. `bars` are the rows of the aggregate query.
  async function chart(input: Input, runs: Row[], bars: Row[] = []) {
    const { queries, database } = fakeDatabase((sql) => (isRunsQuery(sql) ? runs : bars))
    const response = await new DashboardService(database).genGraph(input)
    return { queries, response, aggregateSql: queries[1]?.sql ?? '' }
  }

  test.each([
    ['bucket', createKVOperationInput('.NET', 'get')],
    ['metric', createSystemMetricInput('.NET', 'processCpu')],
    ['scaling', createHorizontalScalingInput('.NET')],
  ])('%s charts filter by performerVer and group by it in its own column', async (_name, input) => {
    const { queries, aggregateSql } = await chart(asInput(input, [2]), [run('a', '3.10.2', 2)])
    expect(queries[0].params?.[2]).toEqual(['2'])
    expect(aggregateSql).toContain("params->'vars'->>'performerVer'")
    expect(aggregateSql).toMatch(/GROUP BY (grouping|groupBy), performer_ver/)
  })

  // 12 commits of main for each performer version, with the thread count given.
  const mainRuns = [1, 2].flatMap((performerVer) => Array.from({ length: 12 }, (_, i) => {
    const commit = String(i).padStart(2, '0')
    return run(`p${performerVer}-${commit}`, 'main', performerVer, {
      revision: `${commit}aaaaaaa`, created: `2026-01-${String(i + 1).padStart(2, '0')}T00:00:00Z`,
    })
  }))

  test('a version chart keeps 10 commits of main for each performer version', async () => {
    const { response } = await chart(asInput(createKVOperationInput('.NET', 'get'), [1, 2]), mainRuns)
    const ids: string[] = response.runs.map((item: { id: string }) => item.id)
    for (const prefix of ['p1-', 'p2-']) {
      const kept = ids.filter((id) => id.startsWith(prefix))
      expect(kept).toHaveLength(10)
      expect(kept).not.toContain(`${prefix}00`)
    }
  })

  test('a scaling chart keeps 1 commit of main for each performer version', async () => {
    const { response } = await chart(asInput(createHorizontalScalingInput('.NET'), [1, 2]), mainRuns)
    expect(response.runs.map((item: { id: string }) => item.id)).toEqual(['p1-11', 'p2-11'])
  })

  test('bars of one version stay adjacent, lowest performerVer first, with their own image and last run', async () => {
    const image = (revision: string, day: number) => ({ revision, created: `2026-01-0${day}T00:00:00Z` })
    // main@aaaaaaa was built first for performerVer 2 and last for performerVer 1.
    const runs = [
      run('a2', 'main', 2, image('aaaaaaa', 1)),
      run('b1', 'main', 1, image('bbbbbbb', 2)),
      run('a1', 'main', 1, image('aaaaaaa', 3)),
    ]
    const bars = [
      { grouping: 'main@aaaaaaa', performer_ver: '2', value: 1 },
      { grouping: 'main@aaaaaaa', performer_ver: '1', value: 2 },
      { grouping: 'main@bbbbbbb', performer_ver: '1', value: 3 },
    ]
    const { response } = await chart(asInput(createSystemMetricInput('.NET', 'processCpu'), [1, 2]), runs, bars)
    expect(response.results).toMatchObject([
      { grouping: 'main@bbbbbbb', performerVer: 1, lastRun: '2026-01-02T00:00:00Z' },
      { grouping: 'main@aaaaaaa', performerVer: 1, lastRun: '2026-01-03T00:00:00Z', image: { created: '2026-01-03T00:00:00Z' } },
      { grouping: 'main@aaaaaaa', performerVer: 2, lastRun: '2026-01-01T00:00:00Z', image: { created: '2026-01-01T00:00:00Z' } },
    ])
  })

  test('metric bars carry the runs they cover, so a commit bar can link to them', async () => {
    const runs = ['a', 'b'].map((id) => run(id, 'main', 2, { revision: 'aaaaaaa1' }))
    const bars = [{ grouping: 'main@aaaaaaa', performer_ver: '2', value: 1, run_ids: ['a', 'b'] }]
    const { response, aggregateSql } = await chart(asInput(createSystemMetricInput('.NET', 'processCpu'), [2]), runs, bars)
    expect(aggregateSql).toContain('array_agg(DISTINCT run_id) AS run_ids')
    expect(response.results[0].runIds).toEqual(['a', 'b'])
  })

  test('scaling bars sort by thread count, then performerVer', async () => {
    const bars = [['20', '2'], ['1', '2'], ['20', '1']].map(([grouping, performer_ver]) => ({ grouping, performer_ver, value: 1 }))
    const { response } = await chart(asInput(createHorizontalScalingInput('.NET'), [1, 2]), [run('a', '3.10.2', 1)], bars)
    expect(response.results.map((bar: { grouping: string; performerVer: number }) => [bar.grouping, bar.performerVer]))
      .toEqual([['1', 2], ['20', 1], ['20', 2]])
  })
})
