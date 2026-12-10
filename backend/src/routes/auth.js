import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { User } from '../models/User.js'
import { authCookieName, getCookieOptions, requireAuth } from '../middleware/requireAuth.js'

export const authRouter = Router()

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many attempts. Please try again later.' },
})
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const tokenLifetimeSeconds = 7 * 24 * 60 * 60

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
  }
}

function setAuthCookie(response, user) {
  const token = jwt.sign({}, process.env.JWT_SECRET, {
    subject: user.id,
    expiresIn: tokenLifetimeSeconds,
  })

  response.cookie(authCookieName, token, {
    ...getCookieOptions(),
    maxAge: tokenLifetimeSeconds * 1000,
  })
}

authRouter.post('/register', loginLimiter, async (request, response, next) => {
  try {
    const { name, email, password } = request.body ?? {}
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : ''

    if (typeof name !== 'string' || name.trim().length < 1 || name.trim().length > 80) {
      response.status(400).json({ message: 'Name must be between 1 and 80 characters' })
      return
    }

    if (normalizedEmail.length > 254 || !emailPattern.test(normalizedEmail)) {
      response.status(400).json({ message: 'Enter a valid email address' })
      return
    }

    if (
      typeof password !== 'string'
      || password.length < 8
      || Buffer.byteLength(password, 'utf8') > 72
    ) {
      response.status(400).json({ message: 'Password must be 8–72 bytes long' })
      return
    }

    const passwordHash = await bcrypt.hash(password, 12)
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
    })

    setAuthCookie(response, user)
    response.status(201).json({ user: publicUser(user) })
  } catch (error) {
    if (error?.code === 11000) {
      response.status(409).json({ message: 'An account with this email already exists' })
      return
    }

    next(error)
  }
})

authRouter.post('/login', loginLimiter, async (request, response, next) => {
  try {
    const { email, password } = request.body ?? {}
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : ''
    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash')
    const passwordMatches = user && typeof password === 'string'
      ? await bcrypt.compare(password, user.passwordHash)
      : false

    if (!passwordMatches) {
      response.status(401).json({ message: 'Invalid email or password' })
      return
    }

    setAuthCookie(response, user)
    response.json({ user: publicUser(user) })
  } catch (error) {
    next(error)
  }
})

authRouter.post('/logout', (_request, response) => {
  response.clearCookie(authCookieName, getCookieOptions())
  response.status(204).end()
})

authRouter.get('/me', requireAuth, async (request, response, next) => {
  try {
    const user = await User.findById(request.userId)

    if (!user) {
      response.clearCookie(authCookieName, getCookieOptions())
      response.status(401).json({ message: 'Authentication required' })
      return
    }

    response.json({ user: publicUser(user) })
  } catch (error) {
    next(error)
  }
})
