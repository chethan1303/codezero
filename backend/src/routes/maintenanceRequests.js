import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import {
  createMaintenanceRequest,
  getMaintenanceRequest,
  listMaintenanceRequests,
  patchMaintenanceRequest,
  patchMaintenanceRequestStatus,
  postMaintenanceRequestImages,
  postMaintenanceRequestTriage,
  postMaintenanceRequestReminder,
  removeMaintenanceRequest,
} from '../controllers/maintenanceRequestController.js'
import { commentsRouter } from './comments.js'
import { requireAuth } from '../middleware/requireAuth.js'
import { loadAuthenticatedUser, requireRole } from '../middleware/requireRole.js'
import { parseRequestImages } from '../middleware/requestImageUpload.js'

export const maintenanceRequestRouter = Router()

export const triageLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many AI triage requests. Please try again later.' },
})

maintenanceRequestRouter.use(requireAuth, loadAuthenticatedUser)

maintenanceRequestRouter.get('/', listMaintenanceRequests)
maintenanceRequestRouter.post(
  '/triage',
  requireRole('Resident'),
  triageLimiter,
  postMaintenanceRequestTriage,
)
maintenanceRequestRouter.post('/', requireRole('Resident'), createMaintenanceRequest)
maintenanceRequestRouter.post(
  '/:id/images',
  requireRole('Resident'),
  parseRequestImages,
  postMaintenanceRequestImages,
)
maintenanceRequestRouter.use('/:id/comments', commentsRouter)
maintenanceRequestRouter.post(
  '/:id/reminders',
  requireRole('Resident'),
  postMaintenanceRequestReminder,
)
maintenanceRequestRouter.get('/:id', getMaintenanceRequest)
maintenanceRequestRouter.patch('/:id/status', patchMaintenanceRequestStatus)
maintenanceRequestRouter.patch('/:id', requireRole('Resident'), patchMaintenanceRequest)
maintenanceRequestRouter.delete('/:id', requireRole('Resident'), removeMaintenanceRequest)