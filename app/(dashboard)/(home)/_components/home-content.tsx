"use client"

import { useState, useEffect, useCallback } from "react"
import { useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from "next/navigation"
import { getChartLanguage, getSdkVersionById, QUARKUS_PERF_LANGUAGES, type QuarkusRuntime } from "@/src/lib/sdk-version-service"
import { Tabs, TabsList, TabsTrigger } from "@/src/components/ui/tabs"
import { DEFAULT_CLUSTERS } from '@/src/lib/config/defaults'
import { useRefreshHandler } from '@/src/shared/hooks/use-common-handlers'
import { logger } from '@/src/lib/utils/logger'
import { usePerformerVersions } from '@/src/shared/hooks/use-performer-versions'
import { buildChartCsvRows, CHART_CSV_HEADERS } from '@/src/lib/dashboard/chart-csv'
import { exportToCSV } from '@/src/lib/utils/exports'

// Import centralized constants
import {
  CORE_OPERATIONS,
  SCALING_OPERATIONS,
  SYSTEM_METRICS,
  TRANSACTION_OPERATIONS,
  SDK_API_COMPARISONS
} from '@/src/lib/config/constants'

// Import new sections
import { HeaderSection } from './sections/HeaderSection'
import { FiltersSection } from './sections/FiltersSection'
import { TabsSection } from './sections/TabsSection'
import { PerformerVersionsNotice } from './sections/PerformerVersionsNotice'

interface HomeContentProps {
  initialData: {
    availableMetrics: string[]
    availableVersions: string[]
    clusterVersions: any[]
    sdkVersions: any[]
    defaultClusters: string[]
  }
}

export default function HomeContent({ initialData }: HomeContentProps) {
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()

  const [activeTab, setActiveTab] = useState("classic")
  const [excludeSnapshots, setExcludeSnapshots] = useState(true)
  const [excludeGerrit, setExcludeGerrit] = useState(true)
  const [selectedClusterVersion, setSelectedClusterVersion] = useState<string>(DEFAULT_CLUSTERS[0])
  const [visibleOperations, setVisibleOperations] = useState<string[]>(CORE_OPERATIONS.slice(0, 3).map((op) => op.id))
  const [visibleScaling, setVisibleScaling] = useState<string[]>(SCALING_OPERATIONS.map((op) => op.id))
  const [visibleMetrics, setVisibleMetrics] = useState<string[]>(SYSTEM_METRICS.map((op) => op.id))
  const [visibleTransactions, setVisibleTransactions] = useState<string[]>(TRANSACTION_OPERATIONS.map((op) => op.id))
  const [visibleApiComparisons, setVisibleApiComparisons] = useState<string[]>(
    (Object.values(SDK_API_COMPARISONS) as readonly (typeof SDK_API_COMPARISONS[keyof typeof SDK_API_COMPARISONS])[]).flat().map((op) => op.id)
  )
  const [selectedMetric, setSelectedMetric] = useState("duration_average_us")
  const [currentSdk, setCurrentSdk] = useState<string>(() => {
    const urlSdk = searchParams?.get('sdk')
    return urlSdk || "java"
  })

  const [quarkusRuntime, setQuarkusRuntime] = useState<QuarkusRuntime>("jvm")
  const perfLanguage = currentSdk === "quarkus" ? QUARKUS_PERF_LANGUAGES[quarkusRuntime] : undefined

  const performerVersions = usePerformerVersions(getChartLanguage(currentSdk, perfLanguage))
  const [reloadTrigger, setReloadTrigger] = useState(0)

  // SDK change logging
  useEffect(() => {
    logger.debug('SDK state changed:', { currentSdk })
  }, [currentSdk])

  // Cancel any in-flight chart requests when leaving the performance page,
  // so navigating away does not leave database calls running in the background.
  useEffect(() => {
    return () => {
      queryClient.cancelQueries({ queryKey: ['dashboardResults'] })
    }
  }, [queryClient])

  // Listen for URL parameter changes
  useEffect(() => {
    const urlSdk = searchParams?.get('sdk')
    if (urlSdk && urlSdk !== currentSdk) {
      logger.debug('SDK from URL parameter:', { urlSdk })
      setCurrentSdk(urlSdk)
    }
  }, [searchParams?.get('sdk'), currentSdk])

  // Listen for SDK changes from AppLayout
  useEffect(() => {
    const handleSdkChange = (event: CustomEvent<string>) => {
      const newSdk = event.detail
      logger.debug('SDK changed via event:', { newSdk })
      setCurrentSdk(newSdk)
      setReloadTrigger(prev => prev + 1)
    }

    window.addEventListener('sdkChange', handleSdkChange as EventListener)
    return () => {
      window.removeEventListener('sdkChange', handleSdkChange as EventListener)
    }
  }, [])

  // Event handlers
  const handleExcludeSnapshotsChange = (checked: boolean) => setExcludeSnapshots(checked)
  const handleExcludeGerritChange = (checked: boolean) => setExcludeGerrit(checked)
  const { handleRefresh } = useRefreshHandler(async () => {
    // Charts refetch via the reloadTrigger bump (it is part of their keyProp).
    await performerVersions.refetch()
    setReloadTrigger(prev => prev + 1)
  })
  const activeClusterVersion = selectedClusterVersion || DEFAULT_CLUSTERS[0]

  const toggleOperation = useCallback((operationId: string) => {
    if (visibleOperations.includes(operationId)) {
      setVisibleOperations(visibleOperations.filter((id) => id !== operationId))
    } else {
      setVisibleOperations([...visibleOperations, operationId])
    }
  }, [visibleOperations])

  const toggleScaling = useCallback((operationId: string) => {
    if (visibleScaling.includes(operationId)) {
      setVisibleScaling(visibleScaling.filter((id) => id !== operationId))
    } else {
      setVisibleScaling([...visibleScaling, operationId])
    }
  }, [visibleScaling])

  const toggleMetric = useCallback((operationId: string) => {
    if (visibleMetrics.includes(operationId)) {
      setVisibleMetrics(visibleMetrics.filter((id) => id !== operationId))
    } else {
      setVisibleMetrics([...visibleMetrics, operationId])
    }
  }, [visibleMetrics])

  const toggleTransaction = useCallback((operationId: string) => {
    if (visibleTransactions.includes(operationId)) {
      setVisibleTransactions(visibleTransactions.filter((id) => id !== operationId))
    } else {
      setVisibleTransactions([...visibleTransactions, operationId])
    }
  }, [visibleTransactions])

  const toggleApiComparison = useCallback((operationId: string) => {
    if (visibleApiComparisons.includes(operationId)) {
      setVisibleApiComparisons(visibleApiComparisons.filter((id) => id !== operationId))
    } else {
      setVisibleApiComparisons([...visibleApiComparisons, operationId])
    }
  }, [visibleApiComparisons])

  const generateTitle = useCallback(() => {
    const sdkInfo = getSdkVersionById(currentSdk)
    const versionMatch = selectedClusterVersion.match(/^(\d+\.\d+\.\d+)/)
    const versionLabel = versionMatch ? versionMatch[1] : selectedClusterVersion
    return `${perfLanguage || sdkInfo?.name || "SDK"} Performance: Cluster ${versionLabel}`
  }, [currentSdk, perfLanguage, selectedClusterVersion])

  const exportAllData = useCallback(() => {
    const charts = queryClient.getQueryCache().findAll({ queryKey: ['dashboardResults'], type: 'active' })
    exportToCSV(buildChartCsvRows(charts), 'comprehensive_performance_data', [...CHART_CSV_HEADERS])
  }, [queryClient])

  return (
    <>
      <div className="container mx-auto py-6 px-6 max-w-7xl overflow-x-hidden">
        {/* Use the new HeaderSection */}
        <HeaderSection
          title={generateTitle()}
          onRefresh={handleRefresh}
          onExport={exportAllData}
        />

        {currentSdk === "quarkus" && (
          <div className="flex items-center gap-3 mb-6">
            <span className="text-sm font-medium">Runtime</span>
            <Tabs value={quarkusRuntime} onValueChange={(value) => setQuarkusRuntime(value as QuarkusRuntime)}>
              <TabsList className="bg-white dark:bg-slate-800">
                <TabsTrigger value="jvm">JVM</TabsTrigger>
                <TabsTrigger value="native">Native</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        )}

        {/* Use the new FiltersSection */}
        <FiltersSection
          selectedClusterVersion={selectedClusterVersion}
          onClusterVersionChange={setSelectedClusterVersion}
          excludeSnapshots={excludeSnapshots}
          onExcludeSnapshotsChange={handleExcludeSnapshotsChange}
          excludeGerrit={excludeGerrit}
          onExcludeGerritChange={handleExcludeGerritChange}
        />

        {/* Use the new TabsSection */}
        <TabsSection
          activeTab={activeTab}
          onTabChange={setActiveTab}
          selectedMetric={selectedMetric}
          onMetricChange={setSelectedMetric}
          currentSdk={currentSdk}
          perfLanguage={perfLanguage}
          clusterVersion={activeClusterVersion}
          availablePerformerVers={performerVersions.available}
          chartsNotice={performerVersions.available.length > 0 ? undefined : (
            <PerformerVersionsNotice
              status={performerVersions.status}
              sdkName={perfLanguage || getSdkVersionById(currentSdk)?.name || "this SDK"}
              onRetry={performerVersions.refetch}
            />
          )}
          excludeSnapshots={excludeSnapshots}
          excludeGerrit={excludeGerrit}
          reloadTrigger={reloadTrigger}
          visibleOperations={visibleOperations}
          toggleOperation={toggleOperation}
          visibleScaling={visibleScaling}
          toggleScaling={toggleScaling}
          visibleMetrics={visibleMetrics}
          toggleMetric={toggleMetric}
          visibleTransactions={visibleTransactions}
          toggleTransaction={toggleTransaction}
          visibleApiComparisons={visibleApiComparisons}
          toggleApiComparison={toggleApiComparison}
        />
      </div>
    </>
  )
}