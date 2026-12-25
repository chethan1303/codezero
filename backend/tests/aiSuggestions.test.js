import assert from 'node:assert/strict'
import test from 'node:test'
import { postMaintenanceRequestTriage } from '../src/controllers/maintenanceRequestController.js'
import { analyzeRequest } from '../src/services/aiSuggestionService.js'
import { validateTriageInput } from '../src/validators/maintenanceRequestValidators.js'
import { triageLimiter } from '../src/routes/maintenanceRequests.js'
import express from 'express'

function providerResponse(content) {
  return new Response(JSON.stringify({
    choices: [{ message: { content } }],
  }), { status: 200 })
}

function configuredClient(content) {
  return {
    baseUrl: 'https://provider.example/v1/',
    apiKey: 'test-key',
    model: 'test-model',
    fetchImpl: async (url, options) => {
      assert.equal(url, 'https://provider.example/v1/chat/completions')
      assert.equal(options.method, 'POST')
      assert.equal(JSON.parse(options.body).messages[1].role, 'user')
      return providerResponse(content)
    },
  }
}

test('AI triage parses valid JSON and JSON wrapped in code fences', async () => {
  for (const content of [
    '{"category":"Plumbing","priority":"Medium"}',
    '```json\n{"category":"Plumbing","priority":"Medium"}\n```',
  ]) {
    assert.deepEqual(
      await analyzeRequest('The sink drain is blocked and water backs up.', configuredClient(content)),
      { aiAvailable: true, category: 'Plumbing', priority: 'Medium' },
    )
  }
})

test('AI triage rejects invalid category and non-JSON model output', async () => {
  for (const content of [
    '{"category":"Water Issue","priority":"Low"}',
    'I think this sounds like a plumbing issue.',
  ]) {
    assert.deepEqual(
      await analyzeRequest('The sink drain is blocked and water backs up.', configuredClient(content)),
      { aiAvailable: false },
    )
  }
})

test('AI triage treats provider failures as unavailable', async () => {
  const result = await analyzeRequest('The sink drain is blocked and water backs up.', {
    ...configuredClient(''),
    fetchImpl: async () => { throw new Error('provider timeout') },
  })
  assert.deepEqual(result, { aiAvailable: false })
})

test('AI triage forces High priority for sparks and water near electrical equipment', async () => {
  const lowPriority = configuredClient('{"category":"Electrical","priority":"Low"}')
  assert.deepEqual(
    await analyzeRequest('There are sparks coming from the socket by my desk.', lowPriority),
    { aiAvailable: true, category: 'Electrical', priority: 'High' },
  )

  const waterHazard = configuredClient('{"category":"Electrical","priority":"Low"}')
  assert.deepEqual(
    await analyzeRequest('Water is dripping near the switchboard.', waterHazard),
    { aiAvailable: true, category: 'Electrical', priority: 'High' },
  )
})

test('triage input requires a 20-character description', () => {
  assert.ok(validateTriageInput({ description: 'Too short.' }).errors.description)
  assert.deepEqual(validateTriageInput({
    description: 'The kitchen sink drain is blocked.',
  }).errors, {})
})

test('triage returns 400 for descriptions under 20 characters', async () => {
  const response = {
    statusCode: 200,
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }

  await postMaintenanceRequestTriage(
    { body: { description: 'Too short.' } },
    response,
    (error) => { throw error },
  )

  assert.equal(response.statusCode, 400)
})

test('triage responds with aiAvailable false when provider configuration is absent', async () => {
  const env = {
    AI_BASE_URL: process.env.AI_BASE_URL,
    AI_API_KEY: process.env.AI_API_KEY,
    AI_MODEL: process.env.AI_MODEL,
  }
  delete process.env.AI_BASE_URL
  delete process.env.AI_API_KEY
  delete process.env.AI_MODEL

  const response = {
    body: undefined,
    json(body) {
      this.body = body
      return this
    },
  }

  try {
    await postMaintenanceRequestTriage(
      { body: { description: 'The kitchen sink drain is blocked.' } },
      response,
      (error) => { throw error },
    )
  } finally {
    for (const [key, value] of Object.entries(env)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }

  assert.deepEqual(response.body, { aiAvailable: false })
})

test('triage rate limit rejects the 11th call in one minute', async (context) => {
  const app = express()
  app.post('/triage', triageLimiter, (_request, response) => response.json({ aiAvailable: false }))
  const server = app.listen(0)
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  }))

  await new Promise((resolve) => server.once('listening', resolve))
  const { port } = server.address()
  const statuses = []
  for (let index = 0; index < 11; index += 1) {
    const response = await fetch(`http://127.0.0.1:${port}/triage`, { method: 'POST' })
    statuses.push(response.status)
  }

  assert.deepEqual(statuses.slice(0, 10), Array(10).fill(200))
  assert.equal(statuses[10], 429)
})