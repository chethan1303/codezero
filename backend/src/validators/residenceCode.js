export const residenceCodePattern = /^\d{6}$/

export function normalizeResidenceCode(value) {
  return typeof value === 'string' ? value.trim() : ''
}
