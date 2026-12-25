import { useState } from 'react'
import { LoaderCircle, Sparkles } from 'lucide-react'
import { Button } from '../../../components/ui/button.jsx'
import { Input } from '../../../components/ui/input.jsx'
import { RoomNumberField } from '../../../components/RoomNumberField.jsx'
import { splitRoomNumber } from '../../../lib/roomNumber.js'
import { triageMaintenanceRequest } from '../services/maintenanceRequestService.js'

const categories = ['Plumbing', 'Electrical', 'HVAC', 'Appliance', 'General']
const priorities = ['Low', 'Medium', 'High']

export function RequestForm({ request, roomNo, onCancel, onSave }) {
  const initialRoom = splitRoomNumber(request?.roomNo ?? roomNo ?? '')
  const [values, setValues] = useState({
    title: request?.title ?? '',
    description: request?.description ?? '',
    category: request?.category ?? 'Plumbing',
    priority: request?.priority ?? 'Medium',
    phoneNumber: request?.phoneNumber ?? '',
    roomBlock: initialRoom.block,
    roomDigits: initialRoom.digits,
  })
  const [images, setImages] = useState([])
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [isSuggesting, setIsSuggesting] = useState(false)
  const [aiUnavailable, setAiUnavailable] = useState(false)
  const [hasAiSuggestion, setHasAiSuggestion] = useState(false)

  function updateField(event) {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
    if (name === 'description') {
      setAiUnavailable(false)
      setHasAiSuggestion(false)
    }
  }

  function updateImages(event) {
    const files = Array.from(event.target.files || [])
    if (files.length > 4) {
      setImages([])
      event.target.value = ''
      setError('Choose no more than 4 images at a time.')
      return
    }

    setError('')
    setImages(files)
  }

  async function suggestFields() {
    setAiUnavailable(false)
    setIsSuggesting(true)
    try {
      const suggestion = await triageMaintenanceRequest(values.description.trim())
      if (
        !suggestion.aiAvailable
        || !categories.includes(suggestion.category)
        || !priorities.includes(suggestion.priority)
      ) {
        setAiUnavailable(true)
        return
      }

      setValues((current) => ({
        ...current,
        category: suggestion.category,
        priority: suggestion.priority,
      }))
      setHasAiSuggestion(true)
    } catch {
      setAiUnavailable(true)
    } finally {
      setIsSuggesting(false)
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setIsSaving(true)
    const { roomBlock, roomDigits, ...requestValues } = values
    try {
      await onSave({
        ...requestValues,
        roomNo: `${roomBlock}-${roomDigits}`,
        images,
      })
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
          <span className="block text-xs font-normal text-slate-400">
            Don&apos;t include personal details.
          </span>
        </label>

        <div className="-mt-2 flex flex-wrap items-center gap-3 sm:col-span-2">
          <Button
            className="gap-2"
            disabled={values.description.trim().length < 20 || isSuggesting}
            onClick={suggestFields}
            type="button"
            variant="outline"
          >
            {isSuggesting
              ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
              : <Sparkles aria-hidden="true" className="size-4" />}
            {isSuggesting ? 'Suggesting…' : 'Suggest with AI'}
          </Button>
          {aiUnavailable && (
            <span className="text-xs font-normal text-slate-500" role="status">
              Couldn&apos;t generate suggestions. Please choose manually.
            </span>
          )}
        </div>

        {hasAiSuggestion && (
          <span className="w-fit rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-600 sm:col-span-2">
            AI suggested
          </span>
        )}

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
            {priorities.map((priority) => <option key={priority}>{priority}</option>)}
          </select>
        </label>

        <label className="space-y-2 text-sm font-medium text-slate-700">
          Contact phone
          <Input
            autoComplete="tel"
            maxLength={24}
            name="phoneNumber"
            onChange={updateField}
            placeholder="e.g. +1 415 555 2671"
            required
            type="tel"
            value={values.phoneNumber}
          />
        </label>

        <label className="space-y-2 text-sm font-medium text-slate-700 sm:col-span-2">
          Problem images (optional, up to 4)
          <Input
            accept="image/jpeg,image/png,image/gif,image/webp"
            multiple
            onChange={updateImages}
            type="file"
          />
          {images.length > 0 && (
            <span className="block text-xs font-normal text-slate-500">
              Selected: {images.map((image) => image.name).join(', ')}
            </span>
          )}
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