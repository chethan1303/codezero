import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowUpRight,
  ClipboardList,
  Clock3,
  Plus,
  ShieldCheck,
  Wrench,
} from 'lucide-react'
import { Button } from '../../../components/ui/button.jsx'
import GradualBlur from '../../../components/GradualBlur.jsx'
import { useAuth } from '../../auth/hooks/useAuth.js'
import { RequestFilters } from '../components/RequestFilters.jsx'
import { RequestForm } from '../components/RequestForm.jsx'
import { RequestList } from '../components/RequestList.jsx'
import { useRequests } from '../hooks/useRequests.js'

function SummaryCard({ label, value, description, icon: Icon, tone, delay }) {
  return (
    <article
      className="resident-reveal rounded-2xl border border-white/80 bg-white/75 p-4 shadow-sm backdrop-blur-xl sm:p-5"
      style={{ '--reveal-delay': delay }}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">{value}</p>
          <p className="mt-1 text-xs text-slate-500">{description}</p>
        </div>
        <span className={`flex size-10 items-center justify-center rounded-xl ${tone}`}>
          <Icon aria-hidden="true" className="size-5" />
        </span>
      </div>
    </article>
  )
}

export function ResidentHomePage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState({
    query: '',
    status: '',
    category: '',
    priority: '',
    sort: 'date',
  })
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingRequest, setEditingRequest] = useState(null)
  const [logoutError, setLogoutError] = useState('')
  const [actionError, setActionError] = useState('')
  const {
    requests,
    meta,
    isLoading,
    error: loadError,
    refresh,
    create,
    update,
    remove,
    changeStatus,
    getDetails,
  } = useRequests(filters, page)

  function updateFilters(nextFilters) {
    setPage(1)
    setFilters(nextFilters)
  }

  function openCreateForm() {
    setActionError('')
    setEditingRequest(null)
    setIsFormOpen(true)
  }

  async function saveRequest(values) {
    setActionError('')
    if (editingRequest) {
      await update(editingRequest.id, values)
    } else {
      setPage(1)
      await create(values)
    }

    setIsFormOpen(false)
    setEditingRequest(null)
  }

  function editRequest(request) {
    setActionError('')
    setEditingRequest(request)
    setIsFormOpen(true)
  }

  async function deleteRequest(request) {
    if (window.confirm(`Delete "${request.title}"?`)) {
      setActionError('')
      try {
        await remove(request.id)
        if (requests.length === 1 && page > 1) {
          setPage((current) => current - 1)
        }
      } catch (error) {
        setActionError(error.message || 'Unable to delete this request')
      }
    }
  }

  async function transitionRequest(request, status) {
    setActionError('')
    try {
      await changeStatus(request.id, status)
    } catch (error) {
      setActionError(error.message || 'Unable to update request status')
    }
  }

  async function handleLogout() {
    setLogoutError('')
    try {
      await logout()
      navigate('/login', { replace: true })
    } catch (error) {
      setLogoutError(error.message)
    }
  }

  return (
    <main className="resident-dashboard relative min-h-screen overflow-hidden bg-[#f5f7fb] text-slate-900">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-32 -top-32 size-[28rem] rounded-full bg-indigo-200/55 blur-[100px]" />
        <div className="absolute -right-36 top-64 size-[30rem] rounded-full bg-cyan-100/70 blur-[110px]" />
        <div className="absolute bottom-0 left-1/3 size-96 rounded-full bg-violet-100/60 blur-[100px]" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 pb-14 sm:px-6 lg:px-8">
        <header className="resident-reveal flex items-center justify-between border-b border-slate-200/70 py-5" style={{ '--reveal-delay': '40ms' }}>
          <Link aria-label="CodeZero home" className="flex items-center gap-3" to="/account">
            <span className="flex size-10 items-center justify-center rounded-xl bg-indigo-600 text-lg font-bold text-white shadow-lg shadow-indigo-200">
              C
            </span>
            <span>
              <span className="block text-base font-semibold tracking-tight">CodeZero</span>
              <span className="block text-xs text-slate-500">Resident portal</span>
            </span>
          </Link>
          <div className="flex items-center gap-2 sm:gap-4">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-slate-800">{user?.name || 'Resident'}</p>
              <p className="text-xs text-slate-500">Room {user?.roomNo || '—'}</p>
            </div>
            <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-700">
              {(user?.name || 'R').charAt(0).toUpperCase()}
            </span>
            <Button onClick={handleLogout} size="sm" variant="outline">
              Sign out
            </Button>
          </div>
        </header>

        {(logoutError || actionError || loadError) && (
          <p className="mt-3 text-sm text-rose-700" role="alert">
            {logoutError || actionError || loadError?.message}
          </p>
        )}

        <section className="resident-reveal flex flex-col gap-5 py-8 sm:flex-row sm:items-end sm:justify-between sm:py-10" style={{ '--reveal-delay': '100ms' }}>
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-indigo-700">
              <ShieldCheck aria-hidden="true" className="size-4" />
              Your home, taken care of
            </p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
              Good to see you, {user?.name?.split(' ')[0] || 'Resident'}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
              Track maintenance requests, share an issue with your building team, and stay up to date.
            </p>
          </div>
          <Button
            className="h-11 shrink-0 gap-2 rounded-xl bg-indigo-600 px-5 text-white shadow-lg shadow-indigo-200/80 hover:bg-indigo-700"
            onClick={openCreateForm}
          >
            <Plus aria-hidden="true" className="size-4" />
            New request
          </Button>
        </section>

        <section aria-label="Request summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            delay="140ms"
            description="Across your maintenance history"
            icon={ClipboardList}
            label="Total requests"
            tone="bg-indigo-50 text-indigo-700"
            value={meta.total}
          />
          <SummaryCard
            delay="210ms"
            description="On this page"
            icon={Clock3}
            label="Open"
            tone="bg-sky-50 text-sky-700"
            value={requests.filter((request) => request.status === 'Open').length}
          />
          <SummaryCard
            delay="280ms"
            description="On this page"
            icon={Wrench}
            label="In progress"
            tone="bg-amber-50 text-amber-700"
            value={requests.filter((request) => request.status === 'In Progress').length}
          />
          <SummaryCard
            delay="350ms"
            description="On this page"
            icon={ShieldCheck}
            label="Completed"
            tone="bg-emerald-50 text-emerald-700"
            value={requests.filter((request) => ['Resolved', 'Closed'].includes(request.status)).length}
          />
        </section>

        {isFormOpen && (
          <section className="resident-reveal mt-6" style={{ '--reveal-delay': '40ms' }}>
            <RequestForm
              key={editingRequest?.id || 'new-request'}
              onCancel={() => {
                setIsFormOpen(false)
                setEditingRequest(null)
              }}
              onSave={saveRequest}
              request={editingRequest}
              roomNo={user?.roomNo}
            />
          </section>
        )}

        <section className="mt-9">
          <div className="resident-reveal mb-4 flex items-end justify-between gap-3" style={{ '--reveal-delay': '100ms' }}>
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-slate-900">Your requests</h2>
              <p className="mt-1 text-sm text-slate-500">
                {meta.total} matching {meta.total === 1 ? 'request' : 'requests'}
              </p>
            </div>
            <span className="hidden items-center gap-1.5 text-xs text-slate-500 sm:flex">
              <ArrowUpRight aria-hidden="true" className="size-3.5" />
              Status updates appear in history
            </span>
          </div>

          <div className="resident-reveal space-y-4" style={{ '--reveal-delay': '170ms' }}>
            <RequestFilters filters={filters} onChange={updateFilters} />
            {isLoading ? (
              <p className="rounded-2xl bg-white/70 px-5 py-10 text-center text-sm text-slate-500" role="status">
                Loading your requests…
              </p>
            ) : loadError ? (
              <div className="rounded-2xl bg-white/70 px-5 py-10 text-center">
                <p className="text-sm text-slate-600">Could not load your requests.</p>
                <Button className="mt-3" onClick={refresh} variant="outline">
                  Retry
                </Button>
              </div>
            ) : (
              <>
                <RequestList
                  onDelete={deleteRequest}
                  onEdit={editRequest}
                  onLoadHistory={(request) => getDetails(request.id)}
                  onTransition={transitionRequest}
                  requests={requests}
                />
                {meta.pages > 1 && (
                  <nav aria-label="Request pages" className="flex items-center justify-center gap-3 pt-2">
                    <Button
                      disabled={page <= 1 || isLoading}
                      onClick={() => setPage((current) => current - 1)}
                      variant="outline"
                    >
                      Previous
                    </Button>
                    <span className="text-sm text-slate-500">
                      Page {meta.page} of {meta.pages}
                    </span>
                    <Button
                      disabled={page >= meta.pages || isLoading}
                      onClick={() => setPage((current) => current + 1)}
                      variant="outline"
                    >
                      Next
                    </Button>
                  </nav>
                )}
              </>
            )}
          </div>
        </section>

        <p className="mt-6 text-center text-xs text-slate-400">
          Your requests are private to your resident account.
        </p>
      </div>
        <GradualBlur
          height="4rem"
          layers={8}
          opacity={0.7}
          position="bottom"
          strength={1}
          target="page"
          tint="rgba(245, 247, 251, 0.4)"
          zIndex={1}
        />
    </main>
  )
}
