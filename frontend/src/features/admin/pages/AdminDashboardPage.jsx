import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { RefreshCwIcon } from 'lucide-react'

import { ChartRadialStacked } from '@/components/chart-area-interactive'
import { SectionCards } from '@/components/section-cards'
import { Button } from '@/components/ui/button'
import { AdminLayout } from '@/features/admin/components/AdminLayout'
import { AdminRoomsPage } from '@/features/admin/pages/AdminRoomsPage'
import {
  getAdminInsights,
  getAdminStats,
} from '@/features/admin/services/adminService'

function ErrorMessage({ children }) {
  if (!children) return null
  return (
    <p
      role="alert"
      className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
    >
      {children}
    </p>
  )
}

export function AdminDashboardPage() {
  const { hash } = useLocation()
  return hash === '#rooms' ? <AdminRoomsPage /> : <AdminOverviewPage />
}

function AdminOverviewPage() {
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [stats, setStats] = useState(null)
  const [statsLoadedVersion, setStatsLoadedVersion] = useState(null)
  const statsLoading = statsLoadedVersion !== refreshVersion
  const [statsError, setStatsError] = useState('')
  const [insights, setInsights] = useState(null)
  const [insightsError, setInsightsError] = useState('')

  useEffect(() => {
    let active = true
    getAdminStats()
      .then((result) => {
        if (active) {
          setStats(result)
          setStatsError('')
        }
      })
      .catch((error) => {
        if (active) setStatsError(error.message)
      })
      .finally(() => {
        if (active) setStatsLoadedVersion(refreshVersion)
      })
    return () => {
      active = false
    }
  }, [refreshVersion])

  useEffect(() => {
    let active = true
    getAdminInsights()
      .then((result) => {
        if (active) {
          setInsights(result)
          setInsightsError('')
        }
      })
      .catch((error) => {
        if (active) setInsightsError(error.message)
      })
    return () => {
      active = false
    }
  }, [refreshVersion])

  return (
    <AdminLayout title="Maintenance dashboard">
      <div className="@container/main flex flex-1 flex-col gap-6 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 lg:px-6">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Overview</h2>
            <p className="text-sm text-muted-foreground">
              Monitor reported maintenance problems across resident rooms.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => setRefreshVersion((version) => version + 1)}
            aria-label="Refresh dashboard data"
          >
            <RefreshCwIcon className="mr-2 size-4" />
            Refresh
          </Button>
        </div>

        {statsError && (
          <div className="px-4 lg:px-6">
            <ErrorMessage>{statsError}</ErrorMessage>
          </div>
        )}
        <SectionCards stats={stats} isLoading={statsLoading} />

        <div className="grid gap-4 px-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)] lg:px-6">
          <ChartRadialStacked stats={stats} isLoading={statsLoading} />
          <section className="rounded-xl border bg-card p-5">
            <div className="mb-3">
              <h2 className="font-semibold">Maintenance insights</h2>
              <p className="text-sm text-muted-foreground">
                Summary of current request trends
              </p>
            </div>
            {insightsError ? (
              <ErrorMessage>{insightsError}</ErrorMessage>
            ) : insights ? (
              <>
                <p className="text-sm leading-6">{insights.summary}</p>
                <p className="mt-4 text-xs text-muted-foreground">
                  {insights.aiAvailable
                    ? 'AI-generated summary'
                    : 'Data-based summary; AI insights are unavailable'}
                </p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Preparing the latest summary...
              </p>
            )}
          </section>
        </div>

      </div>
    </AdminLayout>
  )
}