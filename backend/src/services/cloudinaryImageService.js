import { Readable } from 'node:stream'
import { v2 as cloudinary } from 'cloudinary'
import { MaintenanceRequest } from '../models/MaintenanceRequest.js'

export function isCloudinaryConfigured() {
  if (process.env.CLOUDINARY_URL) {
    try {
      const url = new URL(process.env.CLOUDINARY_URL)
      return Boolean(
        url.protocol === 'cloudinary:'
        && url.hostname
        && url.username
        && url.password,
      )
    } catch {
      return false
    }
  }

  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME
    && process.env.COULD_API_KEY
    && process.env.CLOUDINARY_API_SECRET,
  )
}

function configureCloudinary() {
  if (!isCloudinaryConfigured()) {
    throw new Error(
      'Image uploads require a valid CLOUDINARY_URL or CLOUDINARY_CLOUD_NAME, COULD_API_KEY, and CLOUDINARY_API_SECRET',
    )
  }

  if (process.env.CLOUDINARY_URL) {
    cloudinary.config(true)
    if (
      !cloudinary.config().cloud_name
      || !cloudinary.config().api_key
      || !cloudinary.config().api_secret
    ) {
      throw new Error('CLOUDINARY_URL must contain an API key, API secret, and cloud name')
    }
    cloudinary.config({ secure: true })
    return
  }

  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.COULD_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  })
}

function uploadBuffer(buffer) {
  configureCloudinary()

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'codezero/maintenance-requests',
        resource_type: 'image',
      },
      (error, result) => {
        if (error) {
          reject(error)
          return
        }
        if (!result?.public_id || !result.secure_url) {
          reject(new Error('Cloudinary returned an incomplete image result'))
          return
        }
        resolve({
          publicId: result.public_id,
          secureUrl: result.secure_url,
          format: result.format,
          bytes: result.bytes,
        })
      },
    )
    Readable.from([buffer]).pipe(stream)
  })
}

export async function deleteCloudinaryImages(images = []) {
  const uploadedImages = images.filter((image) => image.publicId)
  if (uploadedImages.length === 0) return
  if (!isCloudinaryConfigured()) {
    throw new Error('Cannot delete stored request images because Cloudinary is not configured')
  }

  configureCloudinary()
  await Promise.all(uploadedImages.map(async ({ publicId }) => {
    const result = await cloudinary.uploader.destroy(publicId, { resource_type: 'image' })
    if (result.result !== 'ok' && result.result !== 'not found') {
      throw new Error(`Cloudinary did not delete image ${publicId}`)
    }
  }))
}

async function markImageFailed(requestId, imageId, startedAt) {
  await MaintenanceRequest.updateOne(
    {
      _id: requestId,
      images: { $elemMatch: { _id: imageId, status: 'Uploading', startedAt } },
    },
    { $set: { 'images.$.status': 'Failed' } },
  )
}

async function uploadRequestImage(requestId, imageId, startedAt, file) {
  let uploaded
  try {
    uploaded = await uploadBuffer(file.buffer)
    const update = await MaintenanceRequest.updateOne(
      {
        _id: requestId,
        images: { $elemMatch: { _id: imageId, status: 'Uploading', startedAt } },
      },
      {
        $set: {
          'images.$.status': 'Uploaded',
          'images.$.publicId': uploaded.publicId,
          'images.$.secureUrl': uploaded.secureUrl,
          'images.$.format': uploaded.format,
          'images.$.bytes': uploaded.bytes,
        },
      },
    )

    if (update.modifiedCount === 0) {
      await cloudinary.uploader.destroy(uploaded.publicId, { resource_type: 'image' })
    }
  } catch (error) {
    console.error(`Image upload failed for maintenance request ${requestId}:`, error)
    if (uploaded) {
      try {
        await cloudinary.uploader.destroy(uploaded.publicId, { resource_type: 'image' })
      } catch (cleanupError) {
        console.error(`Could not clean up Cloudinary image for request ${requestId}:`, cleanupError)
      }
    }
    try {
      await markImageFailed(requestId, imageId, startedAt)
    } catch (updateError) {
      console.error(`Could not record image upload failure for request ${requestId}:`, updateError)
    }
  }
}

export function startRequestImageUploads(requestId, imageUploads, files) {
  return Promise.all(
    files.map((file, index) => uploadRequestImage(
      requestId,
      imageUploads[index].id,
      imageUploads[index].startedAt,
      file,
    )),
  )
}
