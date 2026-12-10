import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { adminRouter } from './routes/admin.js'
import { authRouter } from './routes/auth.js'
import { maintenanceRequestRouter } from './routes/maintenanceRequests.js'

const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173'

export const app = express()

app.disable('x-powered-by')
app.use(helmet())
app.use(cors({
  origin(origin, callback) {
    if (!origin || origin === clientUrl) {
      callback(null, true)
      return
    }

    callback(new Error('Origin is not allowed by CORS'))
  },
  credentials: true,
}))
app.use(express.json({ limit: '10kb' }))
app.use(cookieParser())

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok' })
})

function requireClientOrigin(request, response, next) {
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)
  const origin = request.get('origin')

  if (isMutation && origin && origin !== clientUrl) {
    response.status(403).json({ message: 'Request origin is not allowed' })
    return
  }

  next()
}

app.use('/api/auth', requireClientOrigin, authRouter)
app.use('/api/requests', requireClientOrigin, maintenanceRequestRouter)
app.use('/api/admin', requireClientOrigin, adminRouter)

app.use((_request, response) => {
  response.status(404).json({ message: 'Not found' })
})

app.use((error, _request, response, _next) => {
  if (response.headersSent) {
    return
  }

  if (error instanceof SyntaxError && 'body' in error) {
    response.status(400).json({ message: 'Invalid JSON body' })
    return
  }

  if (error.message === 'Origin is not allowed by CORS') {
    response.status(403).json({ message: 'Request origin is not allowed' })
    return
  }

  console.error(error)
  response.status(500).json({ message: 'An unexpected server error occurred' })
})
