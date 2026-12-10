import { Comment } from '../models/Comment.js'
import { MaintenanceRequest } from '../models/MaintenanceRequest.js'

const objectIdPattern = /^[a-f\d]{24}$/i

function failure(statusCode, message) {
  return { statusCode, message }
}

function hasRequestAccess(request, user) {
  return user.role === 'Admin' || request.residentId.equals(user._id)
}

export function getCommentAccessError({ request, user }) {
  if (!request) return failure(404, 'Request not found')
  if (!hasRequestAccess(request, user)) {
    return failure(403, 'You do not have permission to access comments on this request')
  }
  return null
}

export function getCommentCreationError({ request, user }) {
  const accessError = getCommentAccessError({ request, user })
  if (accessError) return accessError
  if (user.role !== 'Admin' && request.status !== 'Open') {
    return failure(409, 'Residents can only comment while the request is Open')
  }
  return null
}

function toPublicComment(comment) {
  return {
    id: comment._id,
    content: comment.content,
    createdAt: comment.createdAt,
    updatedAt: comment.updatedAt,
    author: comment.authorId
      ? {
          id: comment.authorId._id,
          name: comment.authorId.name,
          email: comment.authorId.email,
          role: comment.authorId.role,
        }
      : null,
  }
}

async function findAccessibleRequest(requestId, user) {
  if (typeof requestId !== 'string' || !objectIdPattern.test(requestId)) {
    return failure(400, 'Request ID must be a valid 24-character hexadecimal ObjectId')
  }

  const request = await MaintenanceRequest.findById(requestId).select('residentId status')
  const accessError = getCommentAccessError({ request, user })
  if (accessError) return accessError

  return request
}

export async function listRequestComments({ requestId, user }) {
  const request = await findAccessibleRequest(requestId, user)
  if (request?.statusCode) return request

  const comments = await Comment.find({ requestId: request._id })
    .sort({ createdAt: 1 })
    .populate('authorId', 'name email role')

  return { comments: comments.map(toPublicComment) }
}

export async function createRequestComment({ requestId, user, content }) {
  const request = await findAccessibleRequest(requestId, user)
  if (request?.statusCode) return request
  const creationError = getCommentCreationError({ request, user })
  if (creationError) return creationError

  const comment = await Comment.create({
    requestId: request._id,
    authorId: user._id,
    content,
  })

  const populated = await Comment.findById(comment._id).populate('authorId', 'name email role')
  return toPublicComment(populated)
}
