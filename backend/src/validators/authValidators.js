import { normalizeRoomNumber, roomNumberPattern } from './roomNumber.js'
import { normalizeResidenceCode, residenceCodePattern } from './residenceCode.js'

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function getPasswordErrors(password) {
  const errors = []

  if (typeof password !== 'string') {
    return ['Password is required']
  }

  if (password.length < 12) {
    errors.push('Password must be at least 12 characters long')
  }

  if (!/[a-z]/.test(password)) {
    errors.push('Password must include a lowercase letter')
  }

  if (!/[A-Z]/.test(password)) {
    errors.push('Password must include an uppercase letter')
  }

  if (!/[0-9]/.test(password)) {
    errors.push('Password must include a number')
  }

  if (!/[^A-Za-z0-9\s]/.test(password)) {
    errors.push('Password must include a special character')
  }

  if (/\s/.test(password)) {
    errors.push('Password cannot contain spaces')
  }

  if (Buffer.byteLength(password, 'utf8') > 72) {
    errors.push('Password must be no more than 72 UTF-8 bytes')
  }

  return errors
}

export function validateRegistrationInput(input = {}) {
  const body = input && typeof input === 'object' ? input : {}
  const errors = {}
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const residenceCode = normalizeResidenceCode(body.residenceCode)
  const roomNo = normalizeRoomNumber(body.roomNo)
  const password = body.password

  if (!name || name.length > 80) {
    errors.name = 'Name must be between 1 and 80 characters'
  }

  if (email.length > 254 || !emailPattern.test(email)) {
    errors.email = 'Enter a valid email address'
  }

  if (!residenceCodePattern.test(residenceCode)) {
    errors.residenceCode = 'Residence code must be exactly six digits'
  }

  if (!roomNumberPattern.test(roomNo)) {
    errors.roomNo = 'Room number must use a block letter and a three-digit number, such as B-204'
  }

  const passwordErrors = getPasswordErrors(password)
  if (passwordErrors.length > 0) {
    errors.password = passwordErrors[0]
  }

  return {
    values: { name, email, residenceCode, roomNo, password },
    errors,
  }
}

export function validateLoginInput(input = {}) {
  const body = input && typeof input === 'object' ? input : {}
  const errors = {}
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = body.password

  if (email.length > 254 || !emailPattern.test(email)) {
    errors.email = 'Enter a valid email address'
  }

  if (typeof password !== 'string' || password.length === 0 || Buffer.byteLength(password, 'utf8') > 72) {
    errors.password = 'Enter a valid password'
  }

  return {
    values: { email, password },
    errors,
  }
}