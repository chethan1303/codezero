import { Router } from 'express'
import {
  createMaintenanceRequest,
  getMaintenanceRequest,
  listMaintenanceRequests,
  patchMaintenanceRequest,
  patchMaintenanceRequestStatus,
  postMaintenanceRequestReminder,
  removeMaintenanceRequest,
} from '../controllers/maintenanceRequestController.js'
import { commentsRouter } from './comments.js'
import { requireAuth } from '../middleware/requireAuth.js'
import { loadAuthenticatedUser, requireRole } from '../middleware/requireRole.js'

export const maintenanceRequestRouter = Router()

maintenanceRequestRouter.use(requireAuth, loadAuthenticatedUser)

maintenanceRequestRouter.get('/', listMaintenanceRequests)
maintenanceRequestRouter.post('/', requireRole('Resident'), createMaintenanceRequest)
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