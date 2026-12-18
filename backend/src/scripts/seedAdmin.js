import 'dotenv/config'
import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { User } from '../models/User.js'
import { getPasswordErrors } from '../validators/authValidators.js'
import { normalizeResidenceCode, residenceCodePattern } from '../validators/residenceCode.js'

async function seedAdmin() {
  const { MONGODB_URI, ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_RESIDENCE_CODE } = process.env
  const missing = [
    ['MONGODB_URI', MONGODB_URI],
    ['ADMIN_NAME', ADMIN_NAME],
    ['ADMIN_EMAIL', ADMIN_EMAIL],
    ['ADMIN_PASSWORD', ADMIN_PASSWORD],
    ['ADMIN_RESIDENCE_CODE', ADMIN_RESIDENCE_CODE],
  ].filter(([, value]) => !value)

  if (missing.length > 0) {
    throw new Error(`Set the required environment variables: ${missing.map(([name]) => name).join(', ')}`)
  }

  const name = ADMIN_NAME.trim()
  const email = ADMIN_EMAIL.trim().toLowerCase()
  const residenceCode = normalizeResidenceCode(ADMIN_RESIDENCE_CODE)
  const passwordErrors = getPasswordErrors(ADMIN_PASSWORD)

  if (!name || name.length > 80) {
    throw new Error('ADMIN_NAME must be between 1 and 80 characters')
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('ADMIN_EMAIL must be a valid email address')
  }
  if (!residenceCodePattern.test(residenceCode)) {
    throw new Error('ADMIN_RESIDENCE_CODE must be exactly six digits')
  }
  if (passwordErrors.length > 0) {
    throw new Error(`ADMIN_PASSWORD is invalid: ${passwordErrors[0]}`)
  }

  await mongoose.connect(MONGODB_URI)
  try {
    const existing = await User.findOne({ email })
    if (existing) {
      if (existing.role === 'Admin') {
        console.log('An admin account with this email already exists; no changes made.')
        return
      }
      throw new Error('An account with ADMIN_EMAIL already exists and will not be promoted automatically')
    }

    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12)
    await User.create({
      name,
      email,
      residenceCode,
      passwordHash,
      role: 'Admin',
    })
    console.log(`Created admin account for ${email}`)
  } finally {
    await mongoose.disconnect()
  }
}

seedAdmin().catch((error) => {
  console.error('Admin seed failed:', error.message)
  process.exitCode = 1
})