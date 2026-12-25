import {
  createRequest,
  deleteRequest,
  getRequestById,
  listRequests,
  updateRequest,
  updateRequestStatus,
  uploadRequestImages,
} from '../services/maintenanceRequestService.js'
import {
  validateCreateRequestInput,
  validateRequestQuery,
  validateStatusInput,
  validateTriageInput,
  validateUpdateRequestInput,
} from '../validators/maintenanceRequestValidators.js'
import { createRequestReminder } from '../services/reminderService.js'
import { analyzeRequest } from '../services/aiSuggestionService.js'
import {
  deleteCloudinaryImages,
  isCloudinaryConfigured,
  startRequestImageUploads,
} from '../services/cloudinaryImageService.js'

function sendResult(response, result, successStatus = 200) {
  if (result?.statusCode) {
    return response.status(result.statusCode).json({ message: result.message })
  }
  if (successStatus === 204) {
    return response.status(204).end()
  }
  return response.status(successStatus).json(result)
}

function sendValidationError(response, errors) {
  response.status(400).json({
    message: Object.values(errors)[0],
    errors,
  })
}

export async function listMaintenanceRequests(request, response, next) {
  const { values, errors } = validateRequestQuery(request.query)
  if (Object.keys(errors).length > 0) {
    sendValidationError(response, errors)
    return
  }

  try {
    const result = await listRequests({ user: request.authUser, query: values })
    response.json(result)
  } catch (error) {
    next(error)
  }
}

export async function createMaintenanceRequest(request, response, next) {
  const { values, errors } = validateCreateRequestInput(request.body)
  if (Object.keys(errors).length > 0) {
    sendValidationError(response, errors)
    return
  }

  try {
    const result = await createRequest({ user: request.authUser, values })
    sendResult(response, result, 201)
  } catch (error) {
    next(error)
  }
}

export async function postMaintenanceRequestImages(request, response, next) {
  if (!isCloudinaryConfigured()) {
    response.status(503).json({ message: 'Image uploads are not configured' })
    return
  }

  try {
    const result = await uploadRequestImages({
      id: request.params.id,
      user: request.authUser,
      files: request.files,
    })
    if (result?.statusCode) {
      sendResult(response, result)
      return
    }

    void startRequestImageUploads(result.request._id, result.imageUploads, request.files)
      .catch((error) => {
        console.error(`Could not start image uploads for request ${result.request._id}:`, error)
      })
    response.status(202).json(result.request)
  } catch (error) {
    next(error)
  }
}

export async function postMaintenanceRequestTriage(request, response, next) {
  const { values, errors } = validateTriageInput(request.body)
  if (Object.keys(errors).length > 0) {
    sendValidationError(response, errors)
    return
  }

  try {
    response.json(await analyzeRequest(values.description))
  } catch (error) {
    next(error)
  }
}

export async function getMaintenanceRequest(request, response, next) {
  try {
    const result = await getRequestById({ id: request.params.id, user: request.authUser })
    sendResult(response, result)
  } catch (error) {
    next(error)
  }
}

export async function patchMaintenanceRequest(request, response, next) {
  const { values, errors } = validateUpdateRequestInput(request.body)
  if (Object.keys(errors).length > 0) {
    sendValidationError(response, errors)
    return
  }

  try {
    const result = await updateRequest({
      id: request.params.id,
      user: request.authUser,
      values,
    })
    sendResult(response, result)
  } catch (error) {
    next(error)
  }
}

export async function removeMaintenanceRequest(request, response, next) {
  try {
    const result = await deleteRequest({ id: request.params.id, user: request.authUser })
    if (result?.deleted) {
      void deleteCloudinaryImages(result.images)
        .catch((error) => console.error('Could not delete Cloudinary request images:', error))
    }
    sendResult(response, result, 204)
  } catch (error) {
    next(error)
  }
}

export async function patchMaintenanceRequestStatus(request, response, next) {
  const { values, errors } = validateStatusInput(request.body)
  if (Object.keys(errors).length > 0) {
    sendValidationError(response, errors)
    return
  }

  try {
    const result = await updateRequestStatus({
      id: request.params.id,
      user: request.authUser,
      targetStatus: values.status,
    })
    sendResult(response, result)
  } catch (error) {
    next(error)
  }
}

export async function postMaintenanceRequestReminder(request, response, next) {
  try {
    const result = await createRequestReminder({
      id: request.params.id,
      user: request.authUser,
    })
    sendResult(response, result, 201)
  } catch (error) {
    next(error)
  }
}