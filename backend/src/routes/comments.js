import { Router } from 'express'
import {
  getRequestComments,
  postRequestComment,
} from '../controllers/commentController.js'

export const commentsRouter = Router({ mergeParams: true })

commentsRouter.get('/', getRequestComments)
commentsRouter.post('/', postRequestComment)