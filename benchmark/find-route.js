'use strict'

// node benchmark/find-route.js
// Time route-definition queries, not registration or request matching.
const FindMyWay = require('..')
const router = FindMyWay()
const handler = () => {}
const paths = { static: [], miss: [], param: [], nested: [], wildcard: [], suffix: [], regex: [], mixed: [] }

for (let i = 0; i < 100; i++) {
  const base = `/api/v1/res${i}`
  const routes = [
    base + '/details', base + '/:id', base + '/:id/sub/:subId',
    base + '/static/*', base + '/:file.png', base + '/:version(\\d+)/docs'
  ]
  for (const route of routes) router.on('GET', route, handler)
  paths.static.push(routes[0])
  paths.miss.push(base + '/absent')
  paths.param.push(base + '/:other')
  paths.nested.push(base + '/:arg/sub/:param')
  paths.wildcard.push(routes[3])
  paths.suffix.push(routes[4])
  paths.regex.push(routes[5])
  paths.mixed.push(...routes, base + '/absent', base + '/:arg/sub/:param')
}

for (const [name, queries] of Object.entries(paths)) {
  const codes = queries.map(path => Array.from(path, c => c.charCodeAt(0)))
  const inputs = new Array(8000)
  const hitsPerCycle = queries.filter(path => !path.endsWith('/absent')).length
  const expected = hitsPerCycle * (inputs.length / queries.length)
  const samples = []
  for (let round = 0; round < 20; round++) {
    // Create fresh strings outside the timed loop so their hashes aren't cached.
    for (let i = 0; i < inputs.length; i++) {
      inputs[i] = String.fromCharCode(...codes[(i * 73) % codes.length])
    }
    let hits = 0
    const start = performance.now()
    for (const path of inputs) {
      if (router.findRoute('GET', path)?.handler === handler) hits++
    }
    const elapsed = performance.now() - start
    if (hits !== expected) throw new Error(`Unexpected match count for ${name}: ${hits}`)
    if (round >= 5) samples.push(elapsed * 1e6 / inputs.length)
  }
  samples.sort((a, b) => a - b)
  const [p25, median, p75] = [0.25, 0.5, 0.75].map(p => samples[Math.floor(samples.length * p)].toFixed(1))
  console.log(`${name}: ${median} ns per findRoute (p25–p75: ${p25}–${p75} ns)`)
}
