import { Input } from './ui/input.jsx'

const blocks = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')

export function RoomNumberField({
  block,
  digits,
  onBlockChange,
  onDigitsChange,
  idPrefix = 'room',
}) {
  return (
    <div className="space-y-2">
      <span className="block text-sm font-medium text-slate-700">Room number</span>
      <div className="flex items-center gap-2">
        <label className="sr-only" htmlFor={`${idPrefix}-block`}>Building block</label>
        <select
          className="h-10 rounded-xl border border-input bg-white px-3 text-sm text-slate-900 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          id={`${idPrefix}-block`}
          name="roomBlock"
          onChange={(event) => onBlockChange(event.target.value)}
          required
          value={block}
        >
          {blocks.map((option) => <option key={option} value={option}>Block {option}</option>)}
        </select>
        <span aria-hidden="true" className="text-sm text-slate-500">-</span>
        <label className="sr-only" htmlFor={`${idPrefix}-digits`}>Three-digit room number</label>
        <Input
          autoComplete="off"
          id={`${idPrefix}-digits`}
          inputMode="numeric"
          maxLength={3}
          name="roomDigits"
          onChange={(event) => onDigitsChange(event.target.value)}
          pattern="[0-9]{3}"
          placeholder="204"
          required
          title="Enter the three-digit room number."
          value={digits}
        />
      </div>
      <p className="text-xs text-slate-500">Choose a block and enter its three-digit room number.</p>
    </div>
  )
}
