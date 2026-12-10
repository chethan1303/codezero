import {
  createRequestComment,
  listRequestComments,
} from '../services/commentService.js'
import { validateCreateCommentInput } from '../validators/commentValidators.js'

function sendResult(response, result, successStatus = 200) {
  if (result?.statusCode) {
    return response.status(result.statusCode).json({ message: result.message })
  }
  return response.status(successStatus).json(result)
}

function sendValidationError(response, errors) {
  response.status(400).json({
    message: Object.values(errors)[0],
    errors,
  })
}

export async function getRequestComments(request, response, next) {
  try {
    const result = await listRequestComments({
      requestId: request.params.id,
      user: request.authUser,
    })
    sendResult(response, result)
  } catch (error) {
    next(error)
  }
}

export async function postRequestComment(request, response, next) {
  const { values, errors } = validateCreateCommentInput(request.body)
  if (Object.keys(errors).length > 0) {
    sendValidationError(response, errors)
    return
  }

  try {
    const result = await createRequestComment({
      requestId: request.params.id,
      user: request.authUser,
      content: values.content,
    })
    sendResult(response, result, 201)
  } catch (error) {
    next(error)
  }
}