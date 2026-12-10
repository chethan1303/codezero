import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getPasswordErrors,
  validateLoginInput,
  validateRegistrationInput,
} from '../src/validators/authValidators.js'

test('registration normalizes email and creates resident-only input', () => {
  const result = validateRegistrationInput({
    name: ' Resident Name ',
    email: ' RESIDENT@example.com ',
    roomNo: ' A-204 ',
    password: 'ResidentPass123!',
    role: 'Admin',
  })

  assert.deepEqual(result.errors, {})
  assert.deepEqual(result.values, {
    name: 'Resident Name',
    email: 'resident@example.com',
    roomNo: 'A-204',
    password: 'ResidentPass123!',
  })
  assert.equal('role' in result.values, false)
})

test('registration rejects weak passwords', () => {
  const result = validateRegistrationInput({
    name: 'Resident',
    email: 'resident@example.com',
    roomNo: '204',
    password: 'weakpass',
  })

  assert.ok(result.errors.password)
  assert.ok(getPasswordErrors('weakpass').length > 1)
})

test('registration rejects invalid room numbers', () => {
  const result = validateRegistrationInput({
    name: 'Resident',
    email: 'resident@example.com',
    roomNo: '###',
    password: 'ResidentPass123!',
  })

  assert.ok(result.errors.roomNo)
})

test('registration rejects oversized UTF-8 passwords', () => {
  const result = validateRegistrationInput({
    name: 'Resident',
    email: 'resident@example.com',
    roomNo: '204',
    password: `ResidentPass123!${'é'.repeat(40)}`,
  })

  assert.ok(result.errors.password)
  assert.ok(getPasswordErrors(result.values.password).some((error) => error.includes('72 UTF-8 bytes')))
})

test('login accepts an existing password without reapplying signup policy', () => {
  const result = validateLoginInput({
    email: ' RESIDENT@example.com ',
    password: 'Legacy9!',
  })

  assert.deepEqual(result.errors, {})
  assert.equal(result.values.email, 'resident@example.com')
})

test('validators reject non-object request bodies without throwing', () => {
  assert.ok(validateRegistrationInput(null).errors.name)
  assert.ok(validateLoginInput(null).errors.email)
})