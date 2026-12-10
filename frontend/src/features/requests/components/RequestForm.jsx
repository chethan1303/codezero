import { useState } from 'react'
import { Button } from '../../../components/ui/button.jsx'
import { Input } from '../../../components/ui/input.jsx'
import { RoomNumberField } from '../../../components/RoomNumberField.jsx'
import { splitRoomNumber } from '../../../lib/roomNumber.js'

const categories = ['Plumbing', 'Electrical', 'HVAC', 'Appliance', 'General']

export function RequestForm({ request, roomNo, onCancel, onSave }) {
  const initialRoom = splitRoomNumber(request?.roomNo ?? roomNo ?? '')
  const [values, setValues] = useState({
    title: request?.title ?? '',
    description: request?.description ?? '',
    category: request?.category ?? 'Plumbing',
    priority: request?.priority ?? 'Medium',
    roomBlock: initialRoom.block,
    roomDigits: initialRoom.digits,
  })
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  function updateField(event) {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setIsSaving(true)
    const { roomBlock, roomDigits, ...requestValues } = values
    try {
      await onSave({ ...requestValues, roomNo: `${roomBlock}-${roomDigits}` })
    } catch (saveError) {
      setError(saveError.message || 'Unable to save this request')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <form
      className="space-y-5 rounded-3xl border border-white/80 bg-white/85 p-5 shadow-[0_24px_70px_-38px_rgba(15,23,42,0.3)] backdrop-blur-xl sm:p-7"
      onSubmit={handleSubmit}
    >
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">
          {request ? 'Update request' : 'New maintenance request'}
        </p>
        <h2 className="mt-2 text-xl font-semibold tracking-tight text-slate-900">
          {request ? 'Edit the request details' : 'Tell us what needs attention'}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Include enough detail to help the maintenance team get started.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-2 text-sm font-medium text-slate-700 sm:col-span-2">
          Request title
          <Input
            autoFocus
            maxLength={120}
            name="title"
            onChange={updateField}
            placeholder="e.g. Leaking kitchen faucet"
            required
            value={values.title}
          />
        </label>

        <label className="space-y-2 text-sm font-medium text-slate-700 sm:col-span-2">
          Description
          <textarea
            className="min-h-28 w-full resize-y rounded-xl border border-slate-200 bg-white/80 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus-visible:border-indigo-400 focus-visible:ring-3 focus-visible:ring-indigo-100"
            maxLength={2000}
            name="description"
            onChange={updateField}
            placeholder="Describe the issue and when you first noticed it."
            required
            value={values.description}
          />
        </label>

        <label className="space-y-2 text-sm font-medium text-slate-700">
          Category
          <select
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus-visible:border-indigo-400 focus-visible:ring-3 focus-visible:ring-indigo-100"
            name="category"
            onChange={updateField}
            value={values.category}
          >
            {categories.map((category) => <option key={category}>{category}</option>)}
          </select>
        </label>

        <label className="space-y-2 text-sm font-medium text-slate-700">
          Priority
          <select
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus-visible:border-indigo-400 focus-visible:ring-3 focus-visible:ring-indigo-100"
            name="priority"
            onChange={updateField}
            value={values.priority}
          >
            {['Low', 'Medium', 'High'].map((priority) => <option key={priority}>{priority}</option>)}
          </select>
        </label>

        <div className="sm:col-span-2">
          <RoomNumberField
            block={values.roomBlock}
            digits={values.roomDigits}
            idPrefix="request-room"
            onBlockChange={(roomBlock) => setValues((current) => ({ ...current, roomBlock }))}
            onDigitsChange={(roomDigits) => setValues((current) => ({ ...current, roomDigits }))}
          />
        </div>
      </div>

      {error && <p className="text-sm text-rose-700" role="alert">{error}</p>}

      <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
        <Button disabled={isSaving} onClick={onCancel} type="button" variant="outline">
          Cancel
        </Button>
        <Button className="bg-indigo-600 text-white hover:bg-indigo-700" disabled={isSaving} type="submit">
          {isSaving ? 'Saving…' : request ? 'Save changes' : 'Submit request'}
        </Button>
      </div>
    </form>
  )
}