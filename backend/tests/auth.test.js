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
    residenceCode: ' 001204 ',
    roomNo: ' b 204 ',
    password: 'ResidentPass123!',
    role: 'Admin',
  })

  assert.deepEqual(result.errors, {})
  assert.deepEqual(result.values, {
    name: 'Resident Name',
    email: 'resident@example.com',
    residenceCode: '001204',
    roomNo: 'B-204',
    password: 'ResidentPass123!',
  })
  assert.equal('role' in result.values, false)
})

test('registration rejects weak passwords', () => {
  const result = validateRegistrationInput({
    name: 'Resident',
    email: 'resident@example.com',
    residenceCode: '001204',
    roomNo: 'A-204',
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
    residenceCode: '001204',
    roomNo: 'A-204',
    password: `ResidentPass123!${'é'.repeat(40)}`,
  })

  assert.ok(result.errors.password)
  assert.ok(getPasswordErrors(result.values.password).some((error) => error.includes('72 UTF-8 bytes')))
})

test('registration canonicalizes equivalent room number formats', () => {
  for (const roomNo of ['B-204', 'b204', ' B 204 ']) {
    const result = validateRegistrationInput({
      name: 'Resident',
      email: 'resident@example.com',
      residenceCode: '001204',
      roomNo,
      password: 'ResidentPass123!',
    })
    assert.deepEqual(result.errors, {})
    assert.equal(result.values.roomNo, 'B-204')
  }
})

test('registration requires a six-digit residence code and preserves leading zeros', () => {
  const valid = validateRegistrationInput({
    name: 'Resident',
    email: 'resident@example.com',
    residenceCode: '012345',
    roomNo: 'A-204',
    password: 'ResidentPass123!',
  })

  assert.deepEqual(valid.errors, {})
  assert.equal(valid.values.residenceCode, '012345')
  for (const residenceCode of ['12345', '1234567', '12A456', 123456, '']) {
    assert.ok(validateRegistrationInput({
      name: 'Resident',
      email: 'resident@example.com',
      residenceCode,
      roomNo: 'A-204',
      password: 'ResidentPass123!',
    }).errors.residenceCode)
  }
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