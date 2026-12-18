import 'dotenv/config'
import mongoose from 'mongoose'
import { pathToFileURL } from 'node:url'
import { User } from '../models/User.js'
import { normalizeResidenceCode, residenceCodePattern } from '../validators/residenceCode.js'

export function validateResidenceMigrationConfig(environment) {
  const MONGODB_URI = environment.MONGODB_URI
  const residenceCode = normalizeResidenceCode(environment.RESIDENCE_CODE)

  if (!MONGODB_URI) {
    throw new Error('MONGODB_URI must be set')
  }
  if (!residenceCodePattern.test(residenceCode)) {
    throw new Error('RESIDENCE_CODE must be exactly six digits')
  }

  return { MONGODB_URI, residenceCode }
}

export async function migrateExistingResidenceCodes(environment = process.env) {
  const { MONGODB_URI, residenceCode } = validateResidenceMigrationConfig(environment)
  await mongoose.connect(MONGODB_URI)
  try {
    const [residents, admins] = await Promise.all([
      User.updateMany(
        { role: 'Resident' },
        { $set: { residenceCode } },
      ),
      User.updateMany(
        { role: 'Admin' },
        { $set: { residenceCode }, $unset: { roomNo: '' } },
      ),
    ])

    return {
      residentsMatched: residents.matchedCount,
      adminsMatched: admins.matchedCount,
    }
  } finally {
    await mongoose.disconnect()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  migrateExistingResidenceCodes()
    .then(({ residentsMatched, adminsMatched }) => {
      console.log(`Updated ${residentsMatched} residents and ${adminsMatched} admins.`)
    })
    .catch((error) => {
      console.error('Residence code migration failed:', error.message)
      process.exitCode = 1
    })
}
