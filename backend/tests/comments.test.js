import assert from 'node:assert/strict'
import test from 'node:test'
import mongoose from 'mongoose'
import {
  getCommentAccessError,
  getCommentCreationError,
} from '../src/services/commentService.js'
import { Comment } from '../src/models/Comment.js'
import { validateCreateCommentInput } from '../src/validators/commentValidators.js'

test('comment validation trims content and rejects untrusted fields', () => {
  const valid = validateCreateCommentInput({ content: '  Faucet is still leaking.  ' })
  assert.deepEqual(valid.errors, {})
  assert.equal(valid.values.content, 'Faucet is still leaking.')

  assert.ok(validateCreateCommentInput({ content: '  ' }).errors.content)
  assert.ok(validateCreateCommentInput({ content: 'A'.repeat(2001) }).errors.content)
  assert.ok(validateCreateCommentInput({
    content: 'Message',
    authorId: new mongoose.Types.ObjectId().toString(),
  }).errors.authorId)
})

test('comment schema requires request, author, and content', async () => {
  const userId = new mongoose.Types.ObjectId()
  const requestId = new mongoose.Types.ObjectId()
  const comment = new Comment({
    requestId,
    authorId: userId,
    content: '  Resident comment  ',
  })

  await comment.validate()
  assert.equal(comment.content, 'Resident comment')

  const invalidComment = new Comment({})
  await assert.rejects(invalidComment.validate(), (error) => (
    Boolean(error.errors.requestId && error.errors.authorId && error.errors.content)
  ))
})

test('comments are visible to admins and the request owner only', () => {
  const ownerId = new mongoose.Types.ObjectId()
  const otherId = new mongoose.Types.ObjectId()
  const request = { residentId: ownerId }

  assert.equal(getCommentAccessError({
    request,
    user: { _id: ownerId, role: 'Resident' },
  }), null)
  assert.equal(getCommentAccessError({
    request,
    user: { _id: otherId, role: 'Resident' },
  }).statusCode, 403)
  assert.equal(getCommentAccessError({
    request,
    user: { _id: otherId, role: 'Admin' },
  }), null)
})

test('residents can add comments only while a request is Open; admins can comment at any status', () => {
  const ownerId = new mongoose.Types.ObjectId()
  const resident = { _id: ownerId, role: 'Resident' }
  const admin = { _id: new mongoose.Types.ObjectId(), role: 'Admin' }
  const request = { residentId: ownerId, status: 'Open' }

  assert.equal(getCommentCreationError({ request, user: resident }), null)
  for (const status of ['In Progress', 'Resolved', 'Closed']) {
    assert.equal(
      getCommentCreationError({
        request: { ...request, status },
        user: resident,
      }).statusCode,
      409,
    )
    assert.equal(
      getCommentCreationError({
        request: { ...request, status },
        user: admin,
      }),
      null,
    )
  }
})