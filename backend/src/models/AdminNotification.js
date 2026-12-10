import mongoose from 'mongoose'

const adminNotificationSchema = new mongoose.Schema(
  {
    requestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MaintenanceRequest',
      required: true,
    },
    residentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    requestTitle: {
      type: String,
      required: true,
      trim: true,
    },
    roomNumber: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      required: true,
      enum: ['Open', 'In Progress'],
    },
    statusSince: {
      type: Date,
      required: true,
    },
    reminderAfterHours: {
      type: Number,
      required: true,
    },
    readBy: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    }],
  },
  { timestamps: true },
)

adminNotificationSchema.index(
  { requestId: 1, status: 1, statusSince: 1 },
  { unique: true },
)
adminNotificationSchema.index({ createdAt: -1 })

export const AdminNotification = mongoose.model(
  'AdminNotification',
  adminNotificationSchema,
)
