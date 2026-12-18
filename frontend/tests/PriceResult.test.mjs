// Affiche le vrai composant et vérifie ce que voit le visiteur. Lancer avec npm test.
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { createServer } from 'vite'

const vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error' })
after(() => vite.close())
const { PriceResult } = await vite.ssrLoadModule('/src/components/PriceResult.tsx')
const { ApiError, predictPrice } = await vite.ssrLoadModule('/src/api.ts')
const { EMPTY_DRAFT } = await vite.ssrLoadModule('/src/listing.ts')

const CONTEXT = { count: 436, median_price: 189.58, nearby: true, coverage: 'bonne', typical_error: 0.195 }
const signal = new AbortController().signal

function show(estimate) {
  const html = renderToStaticMarkup(
    createElement(MemoryRouter, null, createElement(PriceResult, { estimate, nights: 2, onRetry() {} })),
  )
  return html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ')
}

const success = (context) => show({ status: 'success', price: 171.6, model: 'XGBoost optimisé', context })

/** Remplace la réponse du serveur le temps d'un appel. */
async function predictWith(status, body) {
  const original = globalThis.fetch
  globalThis.fetch = async () => Response.json(body, { status })
  try {
    return await predictPrice({ ...EMPTY_DRAFT, zone: 'paris', property_type: 'rental unit' }, signal)
  } finally {
    globalThis.fetch = original
  }
}

test('comparables disponibles : prix, modèle et médiane réelle', () => {
  const text = success(CONTEXT)
  assert.match(text, /172 €/)
  assert.match(text, /XGBoost optimisé/)
  assert.match(text, /436 annonces comparables Prix médian réel à moins de 1,5 km : 190 €/)
  assert.doesNotMatch(text, /indisponibles/)
})

test('comparables indisponibles : le prix reste, sans valeur fictive', () => {
  const text = success(undefined)
  assert.match(text, /172 €/)
  assert.match(text, /XGBoost optimisé/)
  assert.match(text, /Annonces comparables indisponibles/)
  assert.doesNotMatch(text, /médian|Aucun logement|Estimation indicative|%|\b0 annonce/)
})

test('cas rare : notification courte, sans détail technique', () => {
  const text = success({ count: 6, nearby: false, coverage: 'faible', typical_error: 0.344 })
  assert.match(text, /172 €/)
  assert.match(text, /Estimation indicative Peu de logements similaires sont disponibles dans nos données/)
  assert.doesNotMatch(text, /indisponibles|médian|%|juin|couverture/)
})

test('zéro annonce trouvée : message différent', () => {
  const text = success({ count: 0, nearby: false, coverage: 'faible', typical_error: 0.344 })
  assert.match(text, /Estimation indicative Aucun logement similaire/)
  assert.doesNotMatch(text, /indisponibles|médian/)
})

test('réponse sans contexte acceptée par le client', async () => {
  const prediction = await predictWith(200, { price: 171.6, model: 'XGBoost optimisé' })
  assert.equal(prediction.price, 171.6)
  assert.equal(prediction.context, undefined)
})

test('modèle indisponible : une erreur, jamais de prix', async () => {
  const error = await predictWith(503, { detail: "Aucun modèle n'est encore disponible." }).catch((cause) => cause)
  assert.ok(error instanceof ApiError)
  const text = show({ status: 'error', message: error.message })
  assert.match(text, /Estimation interrompue/)
  assert.doesNotMatch(text, /€/)
})
