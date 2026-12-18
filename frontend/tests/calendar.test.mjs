// Règles du calendrier et chiffres repris à l'écran. Lancer avec npm test.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error' })
after(() => vite.close())
const { addMonths, canPick, monthDays, pick } = await vite.ssrLoadModule('/src/calendar.ts')
const { JUNE_GAP } = await vite.ssrLoadModule('/src/pages/PerformancePage.tsx')

const TODAY = '2026-12-17'
const NONE = { start: null, end: null }
const ARRIVAL = { start: '2026-12-21', end: null }

test('le premier choix est l’arrivée, le second le départ', () => {
  assert.deepEqual(pick('2026-12-21', NONE), ARRIVAL)
  assert.deepEqual(pick('2026-12-24', ARRIVAL), { start: '2026-12-21', end: '2026-12-24' })
})

test('un jour égal ou antérieur à l’arrivée recommence la période', () => {
  assert.deepEqual(pick('2026-12-21', ARRIVAL), ARRIVAL)
  assert.deepEqual(pick('2026-12-19', ARRIVAL), { start: '2026-12-19', end: null })
  assert.deepEqual(pick('2027-01-02', { start: '2026-12-21', end: '2026-12-24' }), { start: '2027-01-02', end: null })
})

test('le passé et les séjours de plus de 30 nuits sont refusés', () => {
  assert.equal(canPick('2026-12-16', NONE, TODAY), false)
  assert.equal(canPick(TODAY, NONE, TODAY), true)
  assert.equal(canPick('2027-12-17', NONE, TODAY), true)
  assert.equal(canPick('2027-12-18', NONE, TODAY), false)
  assert.equal(canPick('2027-01-20', ARRIVAL, TODAY), true)
  assert.equal(canPick('2027-01-21', ARRIVAL, TODAY), false)
})

test('les mois commencent le bon jour, années bissextiles comprises', () => {
  assert.deepEqual([monthDays('2026-12').firstColumn, monthDays('2026-12').days.length], [2, 31])
  assert.deepEqual([monthDays('2027-02').firstColumn, monthDays('2027-02').days.length], [1, 28])
  assert.equal(monthDays('2028-02').days.length, 29)
  assert.equal(addMonths('2026-12', 1), '2027-01')
})

test('l’écart de juin affiché est celui du modèle livré', async () => {
  const fiche = JSON.parse(await readFile(new URL('../../models/v3/fiche.json', import.meta.url), 'utf8'))
  for (const [level, gap] of Object.entries(fiche.ecart_median_juin)) {
    assert.ok(Math.abs(JUNE_GAP[level] - gap * 100) <= 0.5 + 1e-9, level)
  }
})
