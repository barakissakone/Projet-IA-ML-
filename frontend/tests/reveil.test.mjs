// Réveil de l'API hébergée gratuitement. Lancer avec npm test.
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error' })
after(() => vite.close())
const { ApiError, WAKE, searchAddresses } = await vite.ssrLoadModule('/src/api.ts')
WAKE.delay = 1

const ADDRESS = [{ label: '1 rue de la Paix 75002 Paris', latitude: 48.87, longitude: 2.33 }]
const waking = () => new Response('<html>Service waking up</html>', { status: 503, headers: { 'Content-Type': 'text/html' } })

/** Répond successivement avec chaque réponse prévue et compte les appels. */
async function withResponses(answers, run) {
  const original = globalThis.fetch
  let calls = 0
  globalThis.fetch = async () => {
    const answer = answers[Math.min(calls++, answers.length - 1)]
    if (answer instanceof Error) throw answer
    return answer()
  }
  try {
    return { result: await run(), calls }
  } finally {
    globalThis.fetch = original
  }
}

test("pendant le réveil, l'appel est répété jusqu'à la réponse de l'API", async () => {
  const { result, calls } = await withResponses(
    [waking, new TypeError('réseau'), () => Response.json(ADDRESS)],
    () => searchAddresses('rue de la Paix', 'paris', new AbortController().signal),
  )
  assert.deepEqual(result, ADDRESS)
  assert.equal(calls, 3)
})

test("une erreur renvoyée par FastAPI n'est pas répétée", async () => {
  const unavailable = () => Response.json({ detail: "La recherche d'adresse est indisponible." }, { status: 503 })
  const { calls } = await withResponses([unavailable], () =>
    assert.rejects(searchAddresses('rue de la Paix', 'paris', new AbortController().signal), ApiError),
  )
  assert.equal(calls, 1)
})

test("l'attente s'arrête quand la demande est annulée", async () => {
  WAKE.delay = 1000
  const controller = new AbortController()
  setTimeout(() => controller.abort(), 20)
  await withResponses([waking], () =>
    assert.rejects(searchAddresses('rue de la Paix', 'paris', controller.signal), (error) => !(error instanceof ApiError)),
  )
  WAKE.delay = 1
})

test("après la limite, le site affiche que le service ne répond pas", async () => {
  WAKE.limit = 0
  await withResponses([waking], () =>
    assert.rejects(searchAddresses('rue de la Paix', 'paris', new AbortController().signal), /ne répond pas/),
  )
  WAKE.limit = 90000
})
