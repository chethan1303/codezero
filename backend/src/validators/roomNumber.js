export const roomNumberPattern = /^[A-Z]-\d{3}$/

export function normalizeRoomNumber(value) {
  if (typeof value !== 'string') return ''

  const trimmed = value.trim().toUpperCase()
  const canonical = trimmed.replace(/^([A-Z])[ -]*(\d{3})$/, '$1-$2')
  return canonical
}
