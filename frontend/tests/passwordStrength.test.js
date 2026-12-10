import assert from 'node:assert/strict'
import test from 'node:test'
import { getPasswordStrength } from '../src/features/auth/utils/passwordStrength.js'

test('a password that meets every rule is strong', () => {
  const result = getPasswordStrength('Resident1!Ab')

  assert.equal(result.isStrong, true)
  assert.equal(result.label, 'Strong')
})

test('passwords containing spaces do not pass the strength policy', () => {
  const result = getPasswordStrength('Resident Pass123!')

  assert.equal(result.isStrong, false)
  assert.equal(result.rules.find((rule) => rule.id === 'spaces').passed, false)
})

test('passwords exceeding bcrypt UTF-8 byte limit do not pass', () => {
  const result = getPasswordStrength(`ResidentPass123!${'é'.repeat(30)}`)

  assert.equal(result.isStrong, false)
  assert.equal(result.rules.find((rule) => rule.id === 'max-bytes').passed, false)
})
