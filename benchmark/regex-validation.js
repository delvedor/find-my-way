'use strict'

// node --expose-gc benchmark/regex-validation.js
// Time registration and route-definition queries separately. Neither invokes
// the HTTP request matcher.
const assert = require('node:assert/strict')
const FindMyWay = require('..')
const handler = () => true
const expressions = [
  '(\\d+)', '(^[a-z]+$)', '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})',
  '(ab|cd|ef|gh)', '([a-z0-9_]+)', '([A-Z]{2}\\d{4})'
]
const mixed = ['/details', '/:id', '/:id/sub/:child', '/static/*', '/:file.png', '/:id(\\d+)', '/:id/:num', '/status']

function register (paths) {
  const router = FindMyWay()
  for (const path of paths) router.on('GET', path, handler)
  return router
}

function measure (label, run) {
  const samples = []
  for (let i = 0; i < 20; i++) {
    const elapsed = run()
    if (i >= 5) samples.push(elapsed)
  }
  samples.sort((a, b) => a - b)
  const [p25, median, p75] = [0.25, 0.5, 0.75].map(p => samples[Math.floor(samples.length * p)].toFixed(2))
  console.log(`${label}: ${median} (p25–p75: ${p25}–${p75})`)
}

for (const [name, suffix] of Object.entries({
  repeated: i => '/:id' + expressions[i % expressions.length],
  multiple: () => '/:year(\\d{4})-:slug([a-z0-9_]+)/:id(\\d+)',
  mixed: i => mixed[i % mixed.length],
  unique: i => `/:id([a-z]+${i})`,
  plain: i => mixed[i % 4]
})) {
  const paths = Array.from({ length: 800 }, (_, i) => `/api/res${i}` + suffix(i))
  measure(`${name}, register 800 routes (ms)`, () => {
    global.gc?.()
    const start = performance.now()
    const router = register(paths)
    const elapsed = performance.now() - start
    assert.equal(router.routes.length, paths.length)
    return elapsed
  })

  const definitions = paths.slice(0, 200)
  const router = register(definitions)
  measureQueries(name, router, definitions)
  if (name === 'unique') measureQueries('beyond cache capacity', router, definitions.slice(128))
  if (name === 'repeated') {
    const misses = definitions.map((_, i) => `/api/res${i}/:id([a-z]+${i})`)
    measureQueries('unregistered regexes', router, misses, false)
  }
}

function measureQueries (name, router, definitions, expectMatch = true) {
  const codes = definitions.map(path => Array.from(path.replace(':id', ':arg'), c => c.charCodeAt(0)))
  const queries = new Array(4000)
  measure(`${name}, findRoute (ns/query)`, () => {
    // Build fresh input strings outside the timer.
    for (let i = 0; i < queries.length; i++) queries[i] = String.fromCharCode(...codes[(i * 73) % codes.length])
    let matches = 0
    const start = performance.now()
    for (const path of queries) matches += router.findRoute('GET', path)?.handler === handler
    const elapsed = performance.now() - start
    assert.equal(matches, expectMatch ? queries.length : 0)
    return elapsed * 1e6 / queries.length
  })
}
