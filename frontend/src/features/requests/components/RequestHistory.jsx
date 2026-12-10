import { Clock3 } from 'lucide-react'

export function RequestHistory({ entries }) {
  return (
    <div className="mt-4 rounded-2xl bg-slate-50/90 p-4">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
        <Clock3 aria-hidden="true" className="size-4 text-indigo-600" />
        Status history
      </h3>
      {entries.length === 0 ? (
        <p className="text-sm text-slate-500">No status changes have been recorded.</p>
      ) : (
        <ol className="space-y-3">
          {entries.map((entry, index) => (
            <li className="relative flex gap-3 text-sm" key={`${entry.status}-${entry.changedAt}-${index}`}>
              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-indigo-500 ring-4 ring-indigo-100" />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-slate-800">{entry.status}</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Changed by {entry.changedBy} · {new Date(entry.changedAt).toLocaleString()}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}