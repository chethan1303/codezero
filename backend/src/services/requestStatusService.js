function failure(statusCode, message) {
  return { statusCode, message }
}

export function getStatusTransitionError({
  currentStatus,
  targetStatus,
  userRole,
  owner,
  images = [],
}) {
  if (targetStatus === 'In Progress' || targetStatus === 'Resolved') {
    if (userRole !== 'Admin') {
      return failure(403, 'Only admins can move requests to In Progress or Resolved')
    }
    if (
      (currentStatus === 'Open' && targetStatus !== 'In Progress')
      || (currentStatus === 'In Progress' && targetStatus !== 'Resolved')
      || !['Open', 'In Progress'].includes(currentStatus)
    ) {
      return failure(409, `A request cannot move from ${currentStatus} to ${targetStatus}`)
    }
    if (
      targetStatus === 'In Progress'
      && images.some((image) => image.status !== 'Uploaded')
    ) {
      return failure(409, 'All request images must finish uploading before moving to In Progress')
    }
    return null
  }

  if (targetStatus === 'Closed' || targetStatus === 'Open') {
    if (userRole !== 'Resident' || !owner) {
      return failure(403, 'Only the owning resident can close or reopen a request')
    }
    if (
      (targetStatus === 'Closed' && currentStatus !== 'Resolved')
      || (targetStatus === 'Open' && !['Resolved', 'Closed'].includes(currentStatus))
    ) {
      return failure(409, `A request cannot move from ${currentStatus} to ${targetStatus}`)
    }
    return null
  }

  return failure(400, 'Unsupported request status')
}