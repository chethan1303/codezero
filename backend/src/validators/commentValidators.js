export function validateCreateCommentInput(input) {
  const errors = {}
  const body = input !== null && typeof input === 'object' && !Array.isArray(input)
    ? input
    : {}

  if (body !== input) {
    errors.body = 'A JSON object is required'
  }

  for (const field of Object.keys(body)) {
    if (field !== 'content') errors[field] = 'This field is not allowed'
  }

  if (typeof body.content !== 'string') {
    errors.content = 'Comment content is required'
  } else {
    const content = body.content.trim()
    if (!content || content.length > 2000) {
      errors.content = 'Comment must be between 1 and 2000 characters'
    }

    return { values: { content }, errors }
  }

  return { values: {}, errors }
}