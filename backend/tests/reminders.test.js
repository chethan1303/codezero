import assert from 'node:assert/strict'
import test from 'node:test'
import mongoose from 'mongoose'

import { MaintenanceRequest } from '../src/models/MaintenanceRequest.js'
import {
  getCurrentStatusSince,
  getReminderEligibility,
} from '../src/services/reminderService.js'
import { validateAdminReminderPolicyInput } from '../src/validators/adminValidators.js'

test('admin reminder policy accepts whole-hour thresholds and zero disables reminders', () => {
  for (const reminderAfterHours of [0, 24, 8760]) {
    const result = validateAdminReminderPolicyInput({ reminderAfterHours })
    assert.deepEqual(result.errors, {})
    assert.equal(result.values.reminderAfterHours, reminderAfterHours)
  }

  assert.ok(validateAdminReminderPolicyInput({ reminderAfterHours: -1 }).errors.reminderAfterHours)
  assert.ok(validateAdminReminderPolicyInput({ reminderAfterHours: 1.5 }).errors.reminderAfterHours)
  assert.ok(validateAdminReminderPolicyInput({ reminderAfterHours: '24' }).errors.reminderAfterHours)
  assert.ok(validateAdminReminderPolicyInput({
    reminderAfterHours: 24,
    role: 'Admin',
  }).errors.role)
})

test('new maintenance requests default to a 24-hour reminder threshold', async () => {
  const residentId = new mongoose.Types.ObjectId()
  const request = new MaintenanceRequest({
    title: 'Leaking faucet',
    description: 'The kitchen faucet is leaking.',
    category: 'Plumbing',
    priority: 'High',
    roomNumber: 'A-204',
    phoneNumber: '+14155552671',
    residentId,
    history: [{ status: 'Open', changedBy: residentId }],
  })

  assert.equal(request.reminderAfterHours, 24)
  await request.validate()
})

test('manual reminder eligibility uses the current stage start and per-request threshold', () => {
  const statusSince = new Date('2026-12-10T00:00:00.000Z')
  const beforeThreshold = getReminderEligibility({
    status: 'Open',
    reminderAfterHours: 24,
    statusSince,
    now: new Date('2026-12-10T23:59:59.999Z'),
  })
  assert.equal(beforeThreshold.eligible, false)

  const atThreshold = getReminderEligibility({
    status: 'In Progress',
    reminderAfterHours: 24,
    statusSince,
    now: new Date('2026-12-11T00:00:00.000Z'),
  })
  assert.equal(atThreshold.eligible, true)

  assert.equal(getReminderEligibility({
    status: 'Open',
    reminderAfterHours: 0,
    statusSince,
    now: new Date('2026-12-12T00:00:00.000Z'),
  }).eligible, false)
  assert.equal(getReminderEligibility({
    status: 'Resolved',
    reminderAfterHours: 24,
    statusSince,
    now: new Date('2026-12-12T00:00:00.000Z'),
  }).eligible, false)
})

test('reminder timing falls back to request creation when history does not match status', () => {
  const createdAt = new Date('2026-12-10T00:00:00.000Z')
  const request = {
    createdAt,
    status: 'In Progress',
    history: [{ status: 'Open', changedAt: new Date('2026-12-11T00:00:00.000Z') }],
  }

  assert.equal(getCurrentStatusSince(request).getTime(), createdAt.getTime())
})
