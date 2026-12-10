import { Search, SlidersHorizontal } from 'lucide-react'
import { Input } from '../../../components/ui/input.jsx'

const selectClassName = 'h-10 rounded-xl border border-slate-200 bg-white/80 px-3 text-sm text-slate-700 outline-none transition focus-visible:border-indigo-400 focus-visible:ring-3 focus-visible:ring-indigo-100'

export function RequestFilters({ filters, onChange }) {
  function updateFilter(event) {
    const { name, value } = event.target
    onChange({ ...filters, [name]: value })
  }

  return (
    <section
      aria-label="Filter maintenance requests"
      className="rounded-2xl border border-white/80 bg-white/75 p-4 shadow-sm backdrop-blur-xl"
    >
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700">
        <SlidersHorizontal aria-hidden="true" className="size-4 text-indigo-600" />
        Find a request
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        <label className="relative md:col-span-2 xl:col-span-1">
          <span className="sr-only">Search by title</span>
          <Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            className="h-10 rounded-xl border-slate-200 bg-white/80 pl-9"
            name="query"
            onChange={updateFilter}
            placeholder="Search title"
            value={filters.query}
          />
        </label>
        <label>
          <span className="sr-only">Filter by status</span>
          <select className={selectClassName + ' w-full'} name="status" onChange={updateFilter} value={filters.status}>
            <option value="">All statuses</option>
            {['Open', 'In Progress', 'Resolved', 'Closed'].map((status) => <option key={status}>{status}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">Filter by category</span>
          <select className={selectClassName + ' w-full'} name="category" onChange={updateFilter} value={filters.category}>
            <option value="">All categories</option>
            {['Plumbing', 'Electrical', 'HVAC', 'Appliance', 'General'].map((category) => <option key={category}>{category}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">Filter by priority</span>
          <select className={selectClassName + ' w-full'} name="priority" onChange={updateFilter} value={filters.priority}>
            <option value="">All priorities</option>
            {['High', 'Medium', 'Low'].map((priority) => <option key={priority}>{priority}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">Sort requests</span>
          <select className={selectClassName + ' w-full'} name="sort" onChange={updateFilter} value={filters.sort}>
            <option value="date">Newest first</option>
            <option value="priority">Priority</option>
          </select>
        </label>
      </div>
    </section>
  )
}