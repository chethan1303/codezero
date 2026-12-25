import { z } from 'zod'
import { getAdminStats } from './adminService.js'
import { extractJson, requestAiCompletion } from './aiProviderService.js'

const aiSummarySchema = z.object({
  summary: z.string().trim().min(1).max(1200),
})

export async function generateTrendSummary({
  getStats = getAdminStats,
  requestCompletion = requestAiCompletion,
} = {}) {
  const stats = await getStats()
  const activeCount = stats.byStatus.Open + stats.byStatus['In Progress']
  const highPriority = stats.activeHighPriorityCount

  const fallbackSummary = stats.total === 0
    ? 'No maintenance requests have been reported yet.'
    : `${stats.total} maintenance request${stats.total === 1 ? '' : 's'} recorded. `
      + `${activeCount} ${activeCount === 1 ? 'is' : 'are'} active, including `
      + `${highPriority} high-priority ${highPriority === 1 ? 'request' : 'requests'}.`

  const content = await requestCompletion([
    {
      role: 'system',
      content: 'You summarize aggregate maintenance request statistics for an administrator. Use only the supplied counts, do not infer causes or invent facts, and give a concise useful summary. Return a JSON object with one string field named summary.',
    },
    { role: 'user', content: JSON.stringify(stats) },
  ])
  const json = extractJson(content)
  if (json) {
    try {
      const parsed = aiSummarySchema.safeParse(JSON.parse(json))
      if (parsed.success) {
        return { aiAvailable: true, summary: parsed.data.summary }
      }
    } catch {
      // Invalid model output falls back to the data-based summary.
    }
  }

  return {
    aiAvailable: false,
    summary: `AI trend generation is unavailable. ${fallbackSummary}`,
  }
}