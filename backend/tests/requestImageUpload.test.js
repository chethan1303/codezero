import assert from 'node:assert/strict'
import test from 'node:test'
import express from 'express'
import { parseRequestImages } from '../src/middleware/requestImageUpload.js'

async function withImageUploadServer(run) {
  const app = express()
  app.post('/images', parseRequestImages, (request, response) => {
    response.status(202).json({ count: request.files.length })
  })
  const server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))

  try {
    await run(`http://127.0.0.1:${server.address().port}/images`)
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve())
    })
  }
}

function imageForm(count, type = 'image/png') {
  const form = new FormData()
  for (let index = 0; index < count; index += 1) {
    form.append('images', new Blob(['image bytes'], { type }), `image-${index}.png`)
  }
  return form
}

test('image upload parser accepts up to four supported image files', async () => {
  await withImageUploadServer(async (url) => {
    const response = await fetch(url, { method: 'POST', body: imageForm(4) })
    assert.equal(response.status, 202)
    assert.deepEqual(await response.json(), { count: 4 })
  })
})

test('image upload parser rejects more than four files and unsupported media types', async () => {
  await withImageUploadServer(async (url) => {
    const tooMany = await fetch(url, { method: 'POST', body: imageForm(5) })
    assert.equal(tooMany.status, 400)
    assert.match((await tooMany.json()).message, /Too many files/)

    const unsupported = await fetch(url, { method: 'POST', body: imageForm(1, 'application/pdf') })
    assert.equal(unsupported.status, 400)
    assert.match((await unsupported.json()).message, /Only JPEG, PNG, GIF, or WEBP/)
  })
})
