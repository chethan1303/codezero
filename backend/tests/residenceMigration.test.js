import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import mongoose from 'mongoose'
import { User } from '../src/models/User.js'
import {
  migrateExistingResidenceCodes,
  validateResidenceMigrationConfig,
} from '../src/scripts/migrateResidenceCodes.js'

test('residence migration config requires a URI and six-digit code', () => {
  assert.throws(
    () => validateResidenceMigrationConfig({ RESIDENCE_CODE: '001204' }),
    /MONGODB_URI must be set/,
  )
  assert.throws(
    () => validateResidenceMigrationConfig({
      MONGODB_URI: 'mongodb://localhost/test',
      RESIDENCE_CODE: '1204',
    }),
    /RESIDENCE_CODE must be exactly six digits/,
  )
  assert.deepEqual(validateResidenceMigrationConfig({
    MONGODB_URI: 'mongodb://localhost/test',
    RESIDENCE_CODE: ' 001204 ',
  }), {
    MONGODB_URI: 'mongodb://localhost/test',
    residenceCode: '001204',
  })
})

test('residence migration updates both roles and removes room number from admins', async () => {
  const connect = mock.method(mongoose, 'connect', async (uri) => {
    assert.equal(uri, 'mongodb://localhost/test')
  })
  const disconnect = mock.method(mongoose, 'disconnect', async () => {})
  const updateMany = mock.method(User, 'updateMany', async (filter, update) => {
    if (filter.role === 'Resident') {
      assert.deepEqual(update, { $set: { residenceCode: '001204' } })
      return { matchedCount: 4 }
    }

    assert.deepEqual(filter, { role: 'Admin' })
    assert.deepEqual(update, {
      $set: { residenceCode: '001204' },
      $unset: { roomNo: '' },
    })
    return { matchedCount: 2 }
  })

  try {
    assert.deepEqual(await migrateExistingResidenceCodes({
      MONGODB_URI: 'mongodb://localhost/test',
      RESIDENCE_CODE: '001204',
    }), {
      residentsMatched: 4,
      adminsMatched: 2,
    })
  } finally {
    connect.mock.restore()
    disconnect.mock.restore()
    updateMany.mock.restore()
  }

  assert.equal(connect.mock.callCount(), 1)
  assert.equal(disconnect.mock.callCount(), 1)
  assert.equal(updateMany.mock.callCount(), 2)
})
