// Les chiffres de la page Notre modèle doivent être ceux des expériences. Lancer avec npm test.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error' })
after(() => vite.close())
const story = await vite.ssrLoadModule('/src/apropos/story.ts')

const open = (path) => readFile(new URL(`../../${path}`, import.meta.url), 'utf8')

/** Les champs entre guillemets peuvent contenir une virgule. */
async function table(name) {
  const [head, ...rows] = (await open(`documents/modelisation/${name}`)).trim().split(/\r?\n/)
  const split = (line) => [...line.matchAll(/("([^"]*)"|[^,]*)(,|$)/g)].map((cell) => cell[2] ?? cell[1])
  const names = split(head)
  return rows.map((row) => Object.fromEntries(split(row).map((value, index) => [names[index], value])))
}

const close = (shown, real, margin = 0.006) => assert.ok(Math.abs(shown - Number(real)) <= margin, `${shown} au lieu de ${real}`)

const june = await table('validation_juin_v3.csv')
const september = await table('test_septembre_v3.csv')
const score = (rows, model, column = 'MAE') => rows.find((row) => row.modele === model && row.groupe === 'Ensemble')[column]

test('chaque modèle affiche sa meilleure erreur de juin', () => {
  const names = [
    'Médiane', 'Régression linéaire simple', 'Régression linéaire multiple', 'Arbre de décision', 'Random Forest',
    'Régression linéaire multiple (log)', 'CatBoost optimisé', 'XGBoost optimisé',
  ]
  assert.equal(story.MODELS.length, names.length)
  story.MODELS.forEach(({ mae }, index) => close(mae, score(june, names[index])))
})

test('la comparaison finale reprend les mesures des deux modèles', () => {
  const columns = ['MAE', 'secondes_entrainement', 'ms_pour_1000_predictions']
  story.DUEL.forEach(({ xgboost, catboost }, index) => {
    close(xgboost, score(june, 'XGBoost optimisé', columns[index]))
    close(catboost, score(june, 'CatBoost optimisé', columns[index]))
  })
  close(story.SEPTEMBER.xgboost, score(september, 'XGBoost optimisé'))
  close(story.SEPTEMBER.catboost, score(september, 'CatBoost optimisé'))
  close(story.LEAD.mean, score(june, 'CatBoost optimisé') - score(june, 'XGBoost optimisé'), 0.05)
})

test('les performances du modèle final sont celles de septembre', async () => {
  const final = (column) => score(september, 'XGBoost optimisé', column)
  close(story.FINAL.mae, final('MAE'))
  close(story.FINAL.median, final('erreur_mediane'))
  close(story.FINAL.r2, final('R2'))
  assert.equal(String(story.FINAL.test), final('n'))
  assert.equal(String(story.SAMPLES.june), score(june, 'XGBoost optimisé', 'n'))
  assert.match(await open('documents/modelisation/README.md'), /sans 41 prix extrêmes \| 0,604 \| \*\*0,651\*\*/)
})
