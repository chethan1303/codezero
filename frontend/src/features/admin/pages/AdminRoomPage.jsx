import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeftIcon } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { AdminLayout } from '@/features/admin/components/AdminLayout'
import { RequestImages } from '@/features/requests/components/RequestImages'
import {
  getAdminRoomResidents,
  getAdminRoomRequests,
  updateRequestReminderThreshold,
} from '@/features/admin/services/adminService'
import {
  createMaintenanceRequestComment,
  listMaintenanceRequestComments,
  updateMaintenanceRequestStatus,
} from '@/features/requests/services/maintenanceRequestService'

const categories = ['Plumbing', 'Electrical', 'HVAC', 'Appliance', 'General']
const priorities = ['Low', 'Medium', 'High']
const statuses = ['Open', 'In Progress', 'Resolved', 'Closed']

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
}

function getNextAdminStatus(status) {
  if (status === 'Open') return 'In Progress'
  if (status === 'In Progress') return 'Resolved'
  return ''
}

export function AdminRoomPage() {
  const { roomNumber = '' } = useParams()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedRequestId = searchParams.get('requestId')
  const [filters, setFilters] = useState({
    status: '',
    category: '',
    priority: '',
  })
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [room, setRoom] = useState(null)
  const [residentState, setResidentState] = useState({
    roomNumber: null,
    residents: [],
    error: '',
  })
  const residentsMatchRoom = residentState.roomNumber === roomNumber
  const residents = residentsMatchRoom ? residentState.residents : []
  const residentsError = residentsMatchRoom ? residentState.error : ''
  const residentsLoading = !residentsMatchRoom
  const requestKey = JSON.stringify([roomNumber, filters, refreshVersion])
  const [loadedRequestKey, setLoadedRequestKey] = useState(null)
  const loading = loadedRequestKey !== requestKey
  const [error, setError] = useState('')
  const selectedRequest = room?.requests?.find(
    (request) => request.id === selectedRequestId,
  ) ?? null
  const [targetStatus, setTargetStatus] = useState('')
  const [reminderThresholdDraft, setReminderThresholdDraft] = useState(null)
  const reminderThreshold = reminderThresholdDraft?.requestId === selectedRequestId
    ? reminderThresholdDraft.value
    : String(selectedRequest?.reminderAfterHours ?? 24)
  const [reminderPolicySaving, setReminderPolicySaving] = useState(false)
  const [reminderPolicyError, setReminderPolicyError] = useState('')
  const [reminderPolicySuccess, setReminderPolicySuccess] = useState('')
  const [comment, setComment] = useState('')
  const [comments, setComments] = useState([])
  const [commentsRequestId, setCommentsRequestId] = useState(null)
  const [commentsError, setCommentsError] = useState('')
  const commentsLoading = Boolean(selectedRequest && commentsRequestId !== selectedRequestId)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submissionError, setSubmissionError] = useState('')
  const [submissionSuccess, setSubmissionSuccess] = useState('')

  useEffect(() => {
    let active = true
    getAdminRoomRequests(roomNumber, filters)
      .then((result) => {
        if (active) {
          setRoom(result)
          setError('')
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoadedRequestKey(requestKey)
      })
    return () => {
      active = false
    }
  }, [roomNumber, filters, requestKey])

  useEffect(() => {
    let active = true

    getAdminRoomResidents(roomNumber)
      .then((result) => {
        if (active) {
          setResidentState({
            roomNumber,
            residents: result.residents ?? [],
            error: '',
          })
        }
      })
      .catch((requestError) => {
        if (active) {
          setResidentState({
            roomNumber,
            residents: [],
            error: requestError.message,
          })
        }
      })

    return () => {
      active = false
    }
  }, [roomNumber])

  useEffect(() => {
    if (!selectedRequestId) return undefined

    let active = true
    const requestId = selectedRequestId
    listMaintenanceRequestComments(requestId)
      .then((result) => {
        if (active) {
          setComments(result.comments ?? [])
          setCommentsError('')
        }
      })
      .catch((requestError) => {
        if (active) setCommentsError(requestError.message)
      })
      .finally(() => {
        if (active) setCommentsRequestId(requestId)
      })

    return () => {
      active = false
    }
  }, [selectedRequestId])

  function updateFilter(event) {
    const { name, value } = event.target
    const params = new URLSearchParams(searchParams)
    params.delete('requestId')
    setSearchParams(params, { replace: true })
    setFilters((current) => ({ ...current, [name]: value }))
  }

  function openRequest(request) {
    const params = new URLSearchParams(searchParams)
    params.set('requestId', request.id)
    setSearchParams(params, { replace: true })
    setTargetStatus('')
    setReminderThresholdDraft({
      requestId: request.id,
      value: String(request.reminderAfterHours ?? 24),
    })
    setComment('')
    setComments([])
    setCommentsRequestId(null)
    setCommentsError('')
    setSubmissionError('')
    setSubmissionSuccess('')
    setReminderPolicyError('')
    setReminderPolicySuccess('')
  }

  function closeRequest() {
    const params = new URLSearchParams(searchParams)
    params.delete('requestId')
    setSearchParams(params, { replace: true })
  }

  async function saveReminderPolicy() {
    if (!selectedRequest) return

    setReminderPolicySaving(true)
    setReminderPolicyError('')
    setReminderPolicySuccess('')
    try {
      const { reminderAfterHours } = await updateRequestReminderThreshold(
        selectedRequest.id,
        Number(reminderThreshold),
      )
      setRoom((current) => ({
        ...current,
        requests: current.requests.map((request) => (
          request.id === selectedRequest.id
            ? { ...request, reminderAfterHours }
            : request
        )),
      }))
      setReminderThresholdDraft({
        requestId: selectedRequest.id,
        value: String(reminderAfterHours),
      })
      setReminderPolicySuccess(
        reminderAfterHours === 0
          ? 'Admin reminders are disabled for this request.'
          : `Admin reminder threshold set to ${reminderAfterHours} hours.`,
      )
    } catch (requestError) {
      setReminderPolicyError(requestError.message)
    } finally {
      setReminderPolicySaving(false)
    }
  }

  async function submitRequestChanges(event) {
    event.preventDefault()
    if (!selectedRequest || (!targetStatus && !comment.trim())) return

    setIsSubmitting(true)
    setSubmissionError('')
    setSubmissionSuccess('')
    let updatedRequest = selectedRequest
    let statusUpdated = false

    try {
      if (targetStatus) {
        updatedRequest = await updateMaintenanceRequestStatus(
          selectedRequest.id,
          targetStatus,
        )
        statusUpdated = true
        setRoom((current) => ({
          ...current,
          requests: current.requests.map((request) => (
            request.id === updatedRequest.id ? updatedRequest : request
          )),
        }))
        setTargetStatus('')
        setRefreshVersion((version) => version + 1)
      }

      if (comment.trim()) {
        const newComment = await createMaintenanceRequestComment(
          selectedRequest.id,
          comment.trim(),
        )
        setComments((current) => [...current, newComment])
        setCommentsRequestId(selectedRequest.id)
        setCommentsError('')
        setComment('')
      }

      setSubmissionSuccess(
        targetStatus && comment.trim()
          ? 'Status updated and comment added.'
          : targetStatus
            ? `Problem moved to ${updatedRequest.status}.`
            : 'Comment added.',
      )
    } catch (requestError) {
      setSubmissionError(
        statusUpdated
          ? `Status updated to ${updatedRequest.status}, but the comment could not be added: ${requestError.message}`
          : requestError.message,
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AdminLayout title={`Room ${roomNumber}`}>
      <div className="flex flex-1 flex-col gap-6 p-4 py-6 lg:px-6">
        <div>
          <Button
            variant="ghost"
            className="-ml-2 mb-3"
            onClick={() => navigate('/admin#rooms')}
          >
            <ArrowLeftIcon className="mr-2 size-4" />
            Back to admin
          </Button>
          <h2 className="text-2xl font-semibold tracking-tight">
            Room {roomNumber}
          </h2>
          <p className="text-sm text-muted-foreground">
            Maintenance requests and residents who reported them.
          </p>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        <section aria-label="Room summary" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {[
            ['Total problems', room?.summary?.totalCount],
            ['Open', room?.summary?.countsByStatus?.Open],
            ['In progress', room?.summary?.countsByStatus?.['In Progress']],
            ['Resolved', room?.summary?.countsByStatus?.Resolved],
            ['Closed', room?.summary?.countsByStatus?.Closed],
            ['Active high priority', room?.summary?.activeHighPriorityCount],
          ].map(([label, count]) => (
            <div key={label} className="rounded-xl border bg-card p-4">
              <p className="text-sm text-muted-foreground">{label}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">
                {loading ? '—' : count ?? 0}
              </p>
            </div>
          ))}
        </section>

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold">Reported problems</h3>
              <p className="text-sm text-muted-foreground">
                Latest report: {formatDate(room?.summary?.lastReportedAt)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="sr-only" htmlFor="request-status-filter">
                Filter by status
              </label>
              <select
                id="request-status-filter"
                name="status"
                value={filters.status}
                onChange={updateFilter}
                className="h-8 rounded-lg border border-input bg-background px-2 text-sm"
              >
                <option value="">All statuses</option>
                {statuses.map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
              <label className="sr-only" htmlFor="request-category-filter">
                Filter by category
              </label>
              <select
                id="request-category-filter"
                name="category"
                value={filters.category}
                onChange={updateFilter}
                className="h-8 rounded-lg border border-input bg-background px-2 text-sm"
              >
                <option value="">All categories</option>
                {categories.map((category) => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
              <label className="sr-only" htmlFor="request-priority-filter">
                Filter by priority
              </label>
              <select
                id="request-priority-filter"
                name="priority"
                value={filters.priority}
                onChange={updateFilter}
                className="h-8 rounded-lg border border-input bg-background px-2 text-sm"
              >
                <option value="">All priorities</option>
                {priorities.map((priority) => (
                  <option key={priority} value={priority}>{priority}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Problem</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Resident</TableHead>
                  <TableHead>Reported</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                      Loading room requests...
                    </TableCell>
                  </TableRow>
                ) : room?.requests?.length ? (
                  room.requests.map((request) => (
                    <TableRow
                      key={request.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`Review problem: ${request.title}`}
                      className="cursor-pointer"
                      onClick={() => openRequest(request)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault()
                          openRequest(request)
                        }
                      }}
                    >
                      <TableCell className="min-w-56 whitespace-normal">
                        <p className="font-medium">{request.title}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {request.description}
                        </p>
                      </TableCell>
                      <TableCell>{request.category}</TableCell>
                      <TableCell>
                        <Badge variant={request.priority === 'High' ? 'destructive' : 'outline'}>
                          {request.priority}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{request.status}</Badge>
                      </TableCell>
                      <TableCell>
                        <p>{request.resident?.name || 'Unknown resident'}</p>
                        <p className="text-xs text-muted-foreground">
                          {request.resident?.email || ''}
                        </p>
                      </TableCell>
                      <TableCell>{formatDate(request.createdAt)}</TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                      No requests match these filters.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </section>

        <aside aria-labelledby="room-residents-heading" className="rounded-xl border bg-card">
          <div className="border-b p-4">
            <h3 id="room-residents-heading" className="font-semibold">
              Residents
              {!residentsLoading && !residentsError && (
                <span className="ml-2 text-sm font-normal text-muted-foreground">
                  ({residents.length})
                </span>
              )}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              People registered in room {roomNumber}.
            </p>
          </div>
          <div className="space-y-3 p-4">
            {residentsLoading ? (
              <p role="status" className="text-sm text-muted-foreground">
                Loading residents...
              </p>
            ) : residentsError ? (
              <p role="alert" className="text-sm text-destructive">
                {residentsError}
              </p>
            ) : residents.length ? (
              residents.map((resident) => (
                <div key={resident.id} className="rounded-lg border p-3">
                  <p className="font-medium">{resident.name}</p>
                  <p className="mt-1 break-all text-sm text-muted-foreground">
                    {resident.email}
                  </p>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">
                No residents registered for this room.
              </p>
            )}
          </div>
        </aside>
        </div>

        <Sheet
          open={Boolean(selectedRequestId && selectedRequest)}
          onOpenChange={(open) => {
            if (!open) closeRequest()
          }}
        >
          <SheetContent
            side="right"
            className="w-full sm:max-w-xl"
          >
            {selectedRequest && (
              <>
                <SheetHeader className="border-b pr-12">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">{selectedRequest.status}</Badge>
                    <Badge
                      variant={selectedRequest.priority === 'High' ? 'destructive' : 'outline'}
                    >
                      {selectedRequest.priority} priority
                    </Badge>
                  </div>
                  <SheetTitle>{selectedRequest.title}</SheetTitle>
                  <SheetDescription>
                    Problem reported in room {selectedRequest.roomNumber || roomNumber}
                  </SheetDescription>
                </SheetHeader>

                <div className="flex-1 space-y-6 overflow-y-auto px-4 py-4">
                  <dl className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-lg border p-3">
                      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Room number
                      </dt>
                      <dd className="mt-1 font-medium">
                        {selectedRequest.roomNumber || roomNumber}
                      </dd>
                    </div>
                    <div className="rounded-lg border p-3">
                      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Action category
                      </dt>
                      <dd className="mt-1 font-medium">{selectedRequest.category}</dd>
                    </div>
                  </dl>

                  <section className="space-y-2">
                    <h3 className="text-sm font-semibold">Description</h3>
                    <p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                      {selectedRequest.description}
                    </p>
                  </section>

                  <RequestImages images={selectedRequest.images} />

                  <section className="space-y-3">
                    <h3 className="text-sm font-semibold">Comments</h3>
                    {commentsLoading ? (
                      <p role="status" className="text-sm text-muted-foreground">
                        Loading comments...
                      </p>
                    ) : commentsError ? (
                      <p role="alert" className="text-sm text-destructive">
                        {commentsError}
                      </p>
                    ) : comments.length ? (
                      <div className="space-y-3">
                        {comments.map((item) => (
                          <article key={item.id} className="rounded-lg border p-3">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <p className="text-sm font-medium">
                                {item.author?.name || 'Unknown user'}
                                {item.author?.role && (
                                  <span className="ml-2 text-xs font-normal text-muted-foreground">
                                    {item.author.role}
                                  </span>
                                )}
                              </p>
                              <time className="text-xs text-muted-foreground">
                                {formatDate(item.createdAt)}
                              </time>
                            </div>
                            <p className="mt-2 whitespace-pre-wrap text-sm leading-5">
                              {item.content}
                            </p>
                          </article>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        No comments yet.
                      </p>
                    )}
                  </section>

                  <form
                    id="problem-action-form"
                    className="space-y-4 border-t pt-4"
                    onSubmit={submitRequestChanges}
                  >
                    <section className="space-y-3 rounded-lg border p-3">
                      <div>
                        <h3 className="text-sm font-semibold">Stuck-stage reminder</h3>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Residents can remind admins after this request stays in
                          the same active stage for the selected number of hours.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-end gap-3">
                        <div className="min-w-32 flex-1 space-y-2">
                          <label
                            htmlFor="reminder-threshold"
                            className="text-sm font-medium"
                          >
                            Hours in one stage
                          </label>
                          <input
                            id="reminder-threshold"
                            type="number"
                            min="0"
                            max="8760"
                            step="1"
                            required
                            value={reminderThreshold}
                            onChange={(event) => setReminderThresholdDraft({
                              requestId: selectedRequest.id,
                              value: event.target.value,
                            })}
                            className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                          />
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={
                            reminderPolicySaving
                            || reminderThreshold === ''
                            || !Number.isInteger(Number(reminderThreshold))
                            || Number(reminderThreshold) < 0
                            || Number(reminderThreshold) > 8760
                            || Number(reminderThreshold) === (selectedRequest.reminderAfterHours ?? 24)
                          }
                          onClick={saveReminderPolicy}
                        >
                          {reminderPolicySaving ? 'Saving...' : 'Save reminder'}
                        </Button>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Set to 0 to disable reminders. Default is 24 hours.
                      </p>
                      {reminderPolicyError && (
                        <p role="alert" className="text-sm text-destructive">
                          {reminderPolicyError}
                        </p>
                      )}
                      {reminderPolicySuccess && (
                        <p role="status" className="text-sm text-emerald-700">
                          {reminderPolicySuccess}
                        </p>
                      )}
                    </section>

                    <div className="space-y-2">
                      <label
                        htmlFor="next-status"
                        className="text-sm font-medium"
                      >
                        Move to next stage
                      </label>
                      <select
                        id="next-status"
                        value={targetStatus}
                        onChange={(event) => setTargetStatus(event.target.value)}
                        className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                      >
                        <option value="">No status change</option>
                        {getNextAdminStatus(selectedRequest.status) && (
                          <option value={getNextAdminStatus(selectedRequest.status)}>
                            {getNextAdminStatus(selectedRequest.status)}
                          </option>
                        )}
                      </select>
                      {!getNextAdminStatus(selectedRequest.status) && (
                        <p className="text-xs text-muted-foreground">
                          This problem has no further admin status transition.
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <label
                        htmlFor="problem-comment"
                        className="text-sm font-medium"
                      >
                        Add a comment
                      </label>
                      <textarea
                        id="problem-comment"
                        value={comment}
                        onChange={(event) => setComment(event.target.value)}
                        maxLength={2000}
                        rows={4}
                        placeholder="Write an update for this problem..."
                        className="w-full resize-y rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                      />
                      <p className="text-right text-xs text-muted-foreground">
                        {comment.length}/2000
                      </p>
                    </div>

                    {submissionError && (
                      <p role="alert" className="text-sm text-destructive">
                        {submissionError}
                      </p>
                    )}
                    {submissionSuccess && (
                      <p role="status" className="text-sm text-emerald-700">
                        {submissionSuccess}
                      </p>
                    )}
                  </form>
                </div>

                <SheetFooter className="border-t bg-background">
                  <Button
                    form="problem-action-form"
                    type="submit"
                    disabled={isSubmitting || (!targetStatus && !comment.trim())}
                  >
                    {isSubmitting ? 'Submitting...' : 'Submit changes'}
                  </Button>
                </SheetFooter>
              </>
            )}
          </SheetContent>
        </Sheet>
      </div>
    </AdminLayout>
  )
}
