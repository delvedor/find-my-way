'use strict'

// node --expose-gc benchmark/constraint-registration.js
// Time on() alone. Each group registers several handlers at one path.
const assert = require('node:assert/strict')
const FindMyWay = require('..')
const handler = () => true

function measure (label, width, constraintsFor) {
  const routes = []
  for (let i = 0; i < Math.floor(248 / width); i++) {
    const path = `/api/group${i}/:id`
    for (let j = 0; j < width; j++) {
      const constraints = constraintsFor(j, `host${j}.example.com`, `${j + 1}.2.3`)
      routes.push([path, { constraints }, j + 1])
    }
  }

  const samples = []
  let router
  for (let round = 0; round < 20; round++) {
    router = null
    global.gc?.()
    const start = performance.now()
    router = FindMyWay()
    for (const [path, opts, store] of routes) router.on('GET', path, opts, handler, store)
    const elapsed = performance.now() - start
    assert.equal(router.routes.length, routes.length)
    if (round >= 5) samples.push(elapsed)
  }
  // Check that each handler is still reachable, outside the timed rounds.
  for (const [path, { constraints }, store] of routes) {
    const query = constraints.host instanceof RegExp ? { host: `host${store - 1}.example.com` } : constraints
    assert.equal(router.find('GET', path.replace(':id', '42'), query)?.store, store)
  }
  samples.sort((a, b) => a - b)
  const [p25, median, p75] = [0.25, 0.5, 0.75].map(p => samples[Math.floor(samples.length * p)].toFixed(2))
  console.log(`${label}, ${width} per path (${routes.length} routes): ${median} ms (p25–p75: ${p25}–${p75} ms)`)
}

measure('unconstrained', 1, () => ({}))
for (const width of [1, 4, 31]) {
  measure('version', width, (i, host, version) => ({ version }))
}
measure('host', 8, (i, host) => ({ host }))
measure('regex host', 31, i => ({ host: new RegExp(`^host${i}\\.example\\.com$`) }))
measure('host and version', 8, (i, host, version) => ({ host, version }))
measure('mixed, ordered', 12, (i, host, version) => {
  if (i === 0) return {}
  if (i < 4) return { host }
  if (i < 8) return { version }
  return { host, version }
})
measure('mixed, interleaved', 12, (i, host, version) => {
  if (i === 0) return {}
  if (i % 3 === 1) return { host }
  if (i % 3 === 2) return { version }
  return { host, version }
})
