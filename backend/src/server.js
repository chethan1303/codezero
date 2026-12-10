import 'dotenv/config'
import mongoose from 'mongoose'
import { app } from './app.js'

const port = Number(process.env.PORT || 5000)
const jwtSecret = process.env.JWT_SECRET

if (!process.env.MONGODB_URI) {
  throw new Error('MONGODB_URI must be set')
}

if (typeof jwtSecret !== 'string' || jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters long')
}

try {
  await mongoose.connect(process.env.MONGODB_URI)
  app.listen(port, () => {
    console.log(`API listening on port ${port}`)
  })
} catch (error) {
  console.error('Failed to connect to MongoDB:', error)
  process.exitCode = 1
}
