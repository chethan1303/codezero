import assert from 'node:assert/strict'
import test from 'node:test'
import { splitRoomNumber } from '../src/lib/roomNumber.js'

test('room number input parses canonical and common alternate forms', () => {
  for (const roomNumber of ['B-204', 'b204', ' B 204 ']) {
    assert.deepEqual(splitRoomNumber(roomNumber), { block: 'B', digits: '204' })
  }
})

test('room number input leaves an unrecognized value incomplete', () => {
  assert.deepEqual(splitRoomNumber('204'), { block: 'A', digits: '' })
})
