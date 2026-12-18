import { Router } from 'express'
import {
  getAdminDashboardStats,
  getAdminRoom,
  getAdminRoomResidents,
  getAdminResidenceMembers,
  getAdminRooms,
  postAdminBulkResidents,
  deleteAdminResidentTestData,
  getAdminNotificationList,
  patchAdminNotificationRead,
  patchAdminReminderPolicy,
  postAdminInsights,
} from '../controllers/adminController.js'
import { requireAuth } from '../middleware/requireAuth.js'
import { loadAuthenticatedUser, requireRole } from '../middleware/requireRole.js'

export const adminRouter = Router()

adminRouter.use(requireAuth, loadAuthenticatedUser, requireRole('admin'))

adminRouter.get('/stats', getAdminDashboardStats)
adminRouter.post('/insights', postAdminInsights)
adminRouter.get('/rooms', getAdminRooms)
adminRouter.get('/rooms/:roomNumber/residents', getAdminRoomResidents)
adminRouter.get('/rooms/:roomNumber/requests', getAdminRoom)
adminRouter.get('/residences/:residenceCode/members', getAdminResidenceMembers)
adminRouter.post('/residents/bulk', postAdminBulkResidents)
adminRouter.delete('/residents/cleanup', deleteAdminResidentTestData)
adminRouter.patch('/requests/:id/reminder-threshold', patchAdminReminderPolicy)
adminRouter.get('/notifications', getAdminNotificationList)
adminRouter.patch('/notifications/:id/read', patchAdminNotificationRead)