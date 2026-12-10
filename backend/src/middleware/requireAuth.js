import jwt from 'jsonwebtoken'

export const authCookieName = 'codezero_auth'

export function requireAuth(request, response, next) {
  const token = request.cookies[authCookieName]

  if (!token) {
    response.status(401).json({ message: 'Authentication required' })
    return
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET)
    request.userId = payload.sub
    next()
  } catch {
    response.clearCookie(authCookieName, getCookieOptions())
    response.status(401).json({ message: 'Authentication required' })
  }
}

export function getCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  }
}
