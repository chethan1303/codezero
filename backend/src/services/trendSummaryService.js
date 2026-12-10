import { getAdminStats } from './adminService.js'

export async function generateTrendSummary() {
  const stats = await getAdminStats()
  const activeCount = stats.byStatus.Open + stats.byStatus['In Progress']
  const highPriority = stats.activeHighPriorityCount

  const summary = stats.total === 0
    ? 'No maintenance requests have been reported yet.'
    : `${stats.total} maintenance request${stats.total === 1 ? '' : 's'} recorded. `
      + `${activeCount} ${activeCount === 1 ? 'is' : 'are'} active, including `
      + `${highPriority} high-priority ${highPriority === 1 ? 'request' : 'requests'}.`

  return {
    aiAvailable: false,
    summary: `AI trend generation is not configured. ${summary}`,
  }
}