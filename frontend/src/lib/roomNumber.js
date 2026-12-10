export function splitRoomNumber(value = '') {
  const match = /^([A-Z])[\s-]*(\d{3})$/i.exec(value.trim())
  return match
    ? { block: match[1].toUpperCase(), digits: match[2] }
    : { block: 'A', digits: '' }
}
