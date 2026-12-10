import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import {
  getCurrentUser,
  login,
  logout,
  register,
} from '../controllers/authController.js'
import { requireAuth } from '../middleware/requireAuth.js'

export const authRouter = Router()

const authAttemptLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many attempts. Please try again later.' },
})

authRouter.post('/register', authAttemptLimiter, register)
authRouter.post('/login', authAttemptLimiter, login)
authRouter.post('/logout', logout)
authRouter.get('/me', requireAuth, getCurrentUser)
