import mongoose from 'mongoose'
import {
  requestCategories,
  requestPriorities,
  requestStatuses,
} from '../constants/maintenanceRequests.js'
import { normalizeRoomNumber, roomNumberPattern } from '../validators/roomNumber.js'

const historyEntrySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: requestStatuses,
      required: true,
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    changedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  { _id: false },
)

const requestImageSchema = new mongoose.Schema({
  publicId: {
    type: String,
    trim: true,
  },
  secureUrl: {
    type: String,
    trim: true,
  },
  status: {
    type: String,
    enum: ['Uploading', 'Uploaded', 'Failed'],
    required: true,
  },
  startedAt: {
    type: Date,
    required: true,
    default: Date.now,
  },
  format: String,
  bytes: {
    type: Number,
    min: 0,
  },
})

const maintenanceRequestSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    category: {
      type: String,
      enum: requestCategories,
      required: true,
    },
    priority: {
      type: String,
      enum: requestPriorities,
      required: true,
    },
    roomNumber: {
      type: String,
      required: true,
      trim: true,
      set: normalizeRoomNumber,
      match: roomNumberPattern,
    },
    phoneNumber: {
      type: String,
      required: true,
      trim: true,
      maxlength: 16,
    },
    images: {
      type: [requestImageSchema],
      default: [],
      validate: {
        validator: (images) => images.length <= 4,
        message: 'A request can have no more than 4 images',
      },
    },
    residentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: requestStatuses,
      default: 'Open',
      required: true,
      index: true,
    },
    aiSuggestion: {
      type: String,
      trim: true,
      maxlength: 2000,
    },
    aiAccepted: {
      type: Boolean,
      default: false,
    },
    reminderAfterHours: {
      type: Number,
      min: 0,
      max: 8760,
      default: 24,
      validate: {
        validator: Number.isInteger,
        message: 'Reminder threshold must be a whole number of hours',
      },
    },
    history: {
      type: [historyEntrySchema],
      default: [],
    },
  },
  { timestamps: true },
)

maintenanceRequestSchema.index({ residentId: 1, createdAt: -1 })
maintenanceRequestSchema.index({ roomNumber: 1, createdAt: -1 })

export const MaintenanceRequest = mongoose.model(
  'MaintenanceRequest',
  maintenanceRequestSchema,
)