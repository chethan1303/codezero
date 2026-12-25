import multer from 'multer'

export const maxRequestImages = 4
export const maxRequestImageSize = 10 * 1024 * 1024

const allowedImageTypes = new Set([
  'image/gif',
  'image/jpeg',
  'image/png',
  'image/webp',
])

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: maxRequestImages,
    fileSize: maxRequestImageSize,
  },
  fileFilter(_request, file, callback) {
    if (!allowedImageTypes.has(file.mimetype)) {
      callback(new Error('Only JPEG, PNG, GIF, or WEBP images are allowed'))
      return
    }
    callback(null, true)
  },
})

export function parseRequestImages(request, response, next) {
  upload.array('images', maxRequestImages)(request, response, (error) => {
    if (!error) {
      next()
      return
    }

    if (error instanceof multer.MulterError) {
      const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400
      response.status(status).json({ message: error.message })
      return
    }

    if (error.message === 'Only JPEG, PNG, GIF, or WEBP images are allowed') {
      response.status(400).json({ message: error.message })
      return
    }

    next(error)
  })
}
