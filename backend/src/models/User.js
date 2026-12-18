import mongoose from 'mongoose'
import { normalizeResidenceCode, residenceCodePattern } from '../validators/residenceCode.js'
import { normalizeRoomNumber, roomNumberPattern } from '../validators/roomNumber.js'

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    residenceCode: {
      type: String,
      required: true,
      trim: true,
      set: normalizeResidenceCode,
      match: residenceCodePattern,
    },
    roomNo: {
      type: String,
      required() {
        return this.role === 'Resident'
      },
      trim: true,
      set: normalizeRoomNumber,
      match: roomNumberPattern,
    },
    role: {
      type: String,
      enum: ['Resident', 'Admin'],
      default: 'Resident',
      required: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
  },
  { timestamps: true },
)

export const User = mongoose.model('User', userSchema)
