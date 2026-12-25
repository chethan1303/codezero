import assert from 'node:assert/strict'
import test from 'node:test'
import { isCloudinaryConfigured } from '../src/services/cloudinaryImageService.js'

function withEnvironment(values, run) {
  const original = Object.fromEntries(
    Object.keys(values).map((key) => [key, process.env[key]]),
  )

  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }

  try {
    run()
  } finally {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
}

test('Cloudinary recognizes CLOUDINARY_URL when it contains credentials and a cloud name', () => {
  withEnvironment({
    CLOUDINARY_URL: 'cloudinary://api-key:api-secret@example-cloud',
    CLOUDINARY_CLOUD_NAME: undefined,
    COULD_API_KEY: undefined,
    CLOUDINARY_API_SECRET: undefined,
  }, () => {
    assert.equal(isCloudinaryConfigured(), true)
  })
})

test('Cloudinary rejects malformed CLOUDINARY_URL configuration', () => {
  withEnvironment({
    CLOUDINARY_URL: 'https://example-cloud',
    CLOUDINARY_CLOUD_NAME: undefined,
    COULD_API_KEY: undefined,
    CLOUDINARY_API_SECRET: undefined,
  }, () => {
    assert.equal(isCloudinaryConfigured(), false)
  })
})
