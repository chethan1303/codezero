import { User } from '../models/User.js'

export async function loadAuthenticatedUser(request, response, next) {
  try {
    const user = await User.findById(request.userId).select('name email residenceCode roomNo role')

    if (!user) {
      response.status(401).json({ message: 'Authentication required' })
      return
    }

    request.authUser = user
    next()
  } catch (error) {
    next(error)
  }
}

export function requireRole(...allowedRoles) {
  return (request, response, next) => {
    if (!request.authUser) {
      response.status(401).json({ message: 'Authentication required' })
      return
    }

    const role = typeof request.authUser.role === 'string'
      ? request.authUser.role.toLowerCase()
      : ''
    if (!allowedRoles.some((allowedRole) => (
      typeof allowedRole === 'string' && allowedRole.toLowerCase() === role
    ))) {
      response.status(403).json({ message: 'You do not have permission to perform this action' })
      return
    }

    next()
  }
}