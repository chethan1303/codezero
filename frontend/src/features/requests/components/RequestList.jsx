import { useEffect, useState } from 'react'
import { ArrowUpRight, Bell, MessageSquare, Pencil, Send, Trash2 } from 'lucide-react'
import { Button } from '../../../components/ui/button.jsx'
import { RequestHistory } from './RequestHistory.jsx'
import { RequestImages } from './RequestImages.jsx'
import {
  createMaintenanceRequestComment,
  listMaintenanceRequestComments,
  sendMaintenanceRequestReminder,
} from '../services/maintenanceRequestService.js'

const statusStyles = {
  Open: 'bg-sky-50 text-sky-700 ring-sky-200',
  'In Progress': 'bg-amber-50 text-amber-700 ring-amber-200',
  Resolved: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Closed: 'bg-slate-100 text-slate-600 ring-slate-200',
}

const priorityStyles = {
  High: 'text-rose-700',
  Medium: 'text-amber-700',
  Low: 'text-slate-500',
}

function formatDate(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Unknown date' : date.toLocaleString()
}

function RequestCard({ request, onDelete, onEdit, onTransition, onLoadHistory, now }) {
  const [showHistory, setShowHistory] = useState(false)
  const [history, setHistory] = useState(null)
  const [isLoadingHistory, setIsLoadingHistory] = useState(false)
  const [historyError, setHistoryError] = useState('')
  const [showComments, setShowComments] = useState(false)
  const [comments, setComments] = useState(null)
  const [commentsLoading, setCommentsLoading] = useState(false)
  const [commentsError, setCommentsError] = useState('')
  const [commentDraft, setCommentDraft] = useState('')
  const [commentSubmitting, setCommentSubmitting] = useState(false)
  const [reminderSending, setReminderSending] = useState(false)
  const [reminderSent, setReminderSent] = useState(Boolean(request.reminderSent))
  const [reminderError, setReminderError] = useState('')
  const reminderAfterHours = request.reminderAfterHours ?? 24
  const statusSince = new Date(request.statusSince || request.createdAt).getTime()
  const reminderAvailable = (
    ['Open', 'In Progress'].includes(request.status)
    && reminderAfterHours > 0
    && now >= statusSince + reminderAfterHours * 60 * 60 * 1000
  )

  async function toggleHistory() {
    const shouldShow = !showHistory
    setShowHistory(shouldShow)
    if (!shouldShow || history) return

    setHistoryError('')
    setIsLoadingHistory(true)
    try {
      const details = await onLoadHistory(request)
      setHistory(details.history)
    } catch (error) {
      setHistoryError(error.message || 'Unable to load request history')
    } finally {
      setIsLoadingHistory(false)
    }
  }

  async function toggleComments() {
    const shouldShow = !showComments
    setShowComments(shouldShow)
    if (!shouldShow || comments !== null) return

    setCommentsError('')
    setCommentsLoading(true)
    try {
      const result = await listMaintenanceRequestComments(request.id)
      setComments(result.comments ?? [])
    } catch (error) {
      setCommentsError(error.message || 'Unable to load comments')
    } finally {
      setCommentsLoading(false)
    }
  }

  async function submitComment(event) {
    event.preventDefault()
    const content = commentDraft.trim()
    if (!content || request.status !== 'Open') return

    setCommentsError('')
    setCommentSubmitting(true)
    try {
      const created = await createMaintenanceRequestComment(request.id, content)
      setComments((current) => [...(current ?? []), created])
      setCommentDraft('')
    } catch (error) {
      setCommentsError(error.message || 'Unable to add your comment')
    } finally {
      setCommentSubmitting(false)
    }
  }

  async function remindAdmin() {
    setReminderError('')
    setReminderSending(true)
    try {
      await sendMaintenanceRequestReminder(request.id)
      setReminderSent(true)
    } catch (error) {
      setReminderError(error.message || 'Unable to remind the admin')
    } finally {
      setReminderSending(false)
    }
  }

  return (
    <article className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-slate-200/60 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${statusStyles[request.status]}`}>
              {request.status}
            </span>
            <span className="text-xs font-medium text-slate-400">{request.id}</span>
          </div>
          <h3 className="text-base font-semibold text-slate-900">{request.title}</h3>
          <p className="mt-1 line-clamp-2 text-sm leading-6 text-slate-500">{request.description}</p>
          <RequestImages images={request.images} />
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {request.status === 'Open' && (
            <>
              <Button
                aria-label={`Edit ${request.title}`}
                className="size-9"
                onClick={() => onEdit(request)}
                size="icon"
                title="Edit request"
                variant="outline"
              >
                <Pencil aria-hidden="true" />
              </Button>
              <Button
                aria-label={`Delete ${request.title}`}
                className="size-9 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                onClick={() => onDelete(request)}
                size="icon"
                title="Delete request"
                variant="outline"
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </>
          )}
          {request.status === 'Resolved' && (
            <>
              <Button onClick={() => onTransition(request, 'Closed')} size="sm" variant="outline">
                Close request
              </Button>
              <Button onClick={() => onTransition(request, 'Open')} size="sm" variant="outline">
                Reopen
              </Button>
            </>
          )}
          {request.status === 'Closed' && (
            <Button onClick={() => onTransition(request, 'Open')} size="sm" variant="outline">
              Reopen
            </Button>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span>{request.category}</span>
        <span className={priorityStyles[request.priority]}>
          {request.priority} priority
        </span>
        <span>Room {request.roomNo}</span>
        <span>{new Date(request.createdAt).toLocaleDateString()}</span>
        <button
          aria-expanded={showHistory}
          className="ml-auto inline-flex items-center gap-1 font-semibold text-indigo-600 transition hover:text-indigo-800"
          onClick={toggleHistory}
          type="button"
        >
          {showHistory ? 'Hide history' : 'View history'}
          <ArrowUpRight aria-hidden="true" className="size-3.5" />
        </button>
        <button
          aria-expanded={showComments}
          className="inline-flex items-center gap-1 font-semibold text-indigo-600 transition hover:text-indigo-800"
          onClick={toggleComments}
          type="button"
        >
          {showComments ? 'Hide comments' : 'Comments'}
          <MessageSquare aria-hidden="true" className="size-3.5" />
        </button>
        {['Open', 'In Progress'].includes(request.status) && (
          <Button
            aria-label={
              reminderSent
                ? 'Admin reminded for this stage'
                : 'Remind admin about this request'
            }
            className="ml-auto"
            disabled={
              reminderSent
              || !reminderAvailable
              || reminderSending
            }
            onClick={remindAdmin}
            size="sm"
            title={
              reminderSent
                ? 'Admin already reminded for this stage'
                : reminderAfterHours === 0
                  ? 'Reminders are disabled for this request'
                  : reminderAvailable
                    ? 'Remind the admin that this request is still in the same stage'
                    : `Reminder available after ${formatDate(statusSince + reminderAfterHours * 60 * 60 * 1000)}`
            }
            variant="outline"
          >
            <Bell aria-hidden="true" className="mr-1 size-3.5" />
            {reminderSending ? 'Sending...' : reminderSent ? 'Admin reminded' : 'Remind admin'}
          </Button>
        )}
      </div>

      {reminderError && (
        <p className="mt-3 text-sm text-rose-700" role="alert">
          {reminderError}
        </p>
      )}

      {showHistory && (
        isLoadingHistory
          ? <p className="mt-4 text-sm text-slate-500" role="status">Loading request history…</p>
          : historyError
            ? <p className="mt-4 text-sm text-rose-700" role="alert">{historyError}</p>
            : history && <RequestHistory entries={history} />
      )}

      {showComments && (
        <section className="mt-4 rounded-2xl bg-slate-50/90 p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
            <MessageSquare aria-hidden="true" className="size-4 text-indigo-600" />
            Progress discussion
          </h3>
          {commentsLoading ? (
            <p className="text-sm text-slate-500" role="status">Loading comments…</p>
          ) : commentsError && comments === null ? (
            <p className="text-sm text-rose-700" role="alert">{commentsError}</p>
          ) : comments?.length ? (
            <ol className="space-y-3">
              {comments.map((item) => (
                <li className="rounded-xl border border-slate-200 bg-white p-3" key={item.id}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-800">
                      {item.author?.name || 'Unknown user'}
                      {item.author?.role && (
                        <span className="ml-2 text-xs font-normal text-slate-500">
                          {item.author.role}
                        </span>
                      )}
                    </p>
                    <time className="text-xs text-slate-500">
                      {formatDate(item.createdAt)}
                    </time>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-5 text-slate-600">
                    {item.content}
                  </p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-slate-500">
              {request.status === 'Open'
                ? 'No comments yet. Start the progress discussion.'
                : 'No comments were added while this request was Open.'}
            </p>
          )}

          {commentsError && comments !== null && (
            <p className="mt-2 text-sm text-rose-700" role="alert">{commentsError}</p>
          )}

          <form className="mt-4 space-y-2" onSubmit={submitComment}>
            {request.status !== 'Open' && (
              <p className="text-xs text-slate-500">
                Comments can only be added while this request is Open.
              </p>
            )}
            <label className="sr-only" htmlFor={`comment-${request.id}`}>
              Add a comment about request progress
            </label>
            <textarea
              id={`comment-${request.id}`}
              className="min-h-20 w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-indigo-500"
              disabled={request.status !== 'Open' || commentSubmitting}
              maxLength={2000}
              onChange={(event) => setCommentDraft(event.target.value)}
              placeholder="Reply to the progress update or add more details..."
              value={commentDraft}
            />
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-slate-400">{commentDraft.length}/2000</span>
              <Button
                className="gap-2 bg-indigo-600 text-white hover:bg-indigo-700"
                disabled={
                  request.status !== 'Open'
                  || !commentDraft.trim()
                  || commentSubmitting
                }
                size="sm"
                type="submit"
              >
                <Send aria-hidden="true" className="size-3.5" />
                {commentSubmitting
                  ? 'Sending...'
                  : request.status === 'Open'
                    ? 'Add comment'
                    : 'Comments unavailable'}
              </Button>
            </div>
          </form>
        </section>
      )}
    </article>
  )
}

export function RequestList({ requests, onDelete, onEdit, onTransition, onLoadHistory }) {
  const [now, setNow] = useState(0)

  useEffect(() => {
    const initialTimer = window.setTimeout(() => setNow(Date.now()), 0)
    const interval = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => {
      window.clearTimeout(initialTimer)
      window.clearInterval(interval)
    }
  }, [])

  if (requests.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 px-6 py-12 text-center">
        <h3 className="font-semibold text-slate-800">No requests match those filters</h3>
        <p className="mt-1 text-sm text-slate-500">Try changing your search or filter selections.</p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {requests.map((request) => (
        <RequestCard
          key={`${request.id}-${request.status}-${request.updatedAt || ''}`}
          onDelete={onDelete}
          onEdit={onEdit}
          onLoadHistory={onLoadHistory}
          onTransition={onTransition}
          request={request}
          now={now}
        />
      ))}
    </div>
  )
}