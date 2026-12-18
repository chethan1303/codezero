import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { User } from '../models/User.js'
import { authCookieName, getCookieOptions } from '../middleware/requireAuth.js'
import { validateLoginInput, validateRegistrationInput } from '../validators/authValidators.js'

const tokenLifetimeSeconds = 7 * 24 * 60 * 60

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    residenceCode: user.residenceCode,
    roomNo: user.roomNo,
    role: user.role,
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

export async function register(request, response, next) {
  const { values, errors } = validateRegistrationInput(request.body)

  if (Object.keys(errors).length > 0) {
    response.status(400).json({
      message: Object.values(errors)[0],
      errors,
    })
    return
  }

  try {
    const passwordHash = await bcrypt.hash(values.password, 12)
    const user = await User.create({
      name: values.name,
      email: values.email,
      residenceCode: values.residenceCode,
      roomNo: values.roomNo,
      passwordHash,
      role: 'Resident',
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
}

export async function login(request, response, next) {
  const { values, errors } = validateLoginInput(request.body)

  if (Object.keys(errors).length > 0) {
    response.status(400).json({
      message: Object.values(errors)[0],
      errors,
    })
    return
  }

  try {
    const user = await User.findOne({ email: values.email }).select('+passwordHash')
    const passwordMatches = user
      ? await bcrypt.compare(values.password, user.passwordHash)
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
}

export function logout(_request, response) {
  response.clearCookie(authCookieName, getCookieOptions())
  response.status(204).end()
}

export async function getCurrentUser(request, response, next) {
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
}