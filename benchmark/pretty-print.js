'use strict'

// node --expose-gc benchmark/pretty-print.js
// Time printing alone, with registration and output checks outside the timer.
const assert = require('node:assert/strict')
const FindMyWay = require('..')

const handler = () => true
const methods = ['GET', 'POST', 'PUT']

function measure (name, router, options = {}) {
  const expected = router.prettyPrint(options)
  const samples = []
  for (let round = 0; round < 20; round++) {
    global.gc?.()
    const start = performance.now()
    const output = router.prettyPrint(options)
    const elapsed = performance.now() - start
    assert.equal(output, expected)
    if (round >= 5) samples.push(elapsed)
  }
  samples.sort((a, b) => a - b)
  const [p25, median, p75] = [0.25, 0.5, 0.75].map(p => samples[Math.floor(samples.length * p)].toFixed(2))
  console.log(`${name} (${router.routes.length} routes): ${median} ms (p25–p75: ${p25}–${p75} ms)`)
}

const mixed = FindMyWay({ buildPrettyMeta: route => ({ name: route.store.name, op: route.method }) })
for (let i = 0; i < 150; i++) {
  const path = `/api/res${i}`
  const store = { name: `widget ${i}` }
  mixed.on(methods, path, handler, store)
  mixed.on(methods, `${path}/:id`, handler, store)
  mixed.on('GET', `${path}/:id/sub/:childId`, handler, store)
  mixed.on('GET', `${path}/static/*`, handler, store)
}
measure('mixed', mixed)
measure('compressed', mixed, { commonPrefix: false })
measure('metadata', mixed, { includeMeta: true })
measure('GET only', mixed, { method: 'GET' })

const disjoint = FindMyWay()
for (let i = 0; i < 400; i++) {
  for (const method of methods) {
    disjoint.on(method, `/api/res${i}/${method}/:id`, handler)
  }
}
measure('distinct paths', disjoint)

const constrained = FindMyWay()
for (let i = 0; i < 50; i++) {
  for (let j = 0; j < 8; j++) {
    constrained.on(methods, `/api/res${i}/:id`, { constraints: { host: `host${j}.com` } }, handler)
  }
}
measure('host constraints', constrained)

const shared = FindMyWay()
for (let i = 0; i < 35; i++) shared.all(`/api/res${i}/:id`, handler)
measure('all methods', shared)
