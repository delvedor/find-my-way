'use strict'

// node --expose-gc benchmark/registration.js
// Time router construction and registration separately from a batched off().
const FindMyWay = require('..')

const handler = () => {}
const methods = ['GET', 'POST']
const optional = '/search/:term?'
const paths = []
for (let i = 0; i < 1000; i++) {
  const base = `/api/group${i}`
  paths.push(base, `${base}/:id`, `${base}/:id/child/:childId`, `${base}/static/*`)
}

const registration = []
const removal = []
for (let i = 0; i < 35; i++) {
  global.gc?.()
  const start = performance.now()
  const router = FindMyWay()
  for (const path of paths) router.on('GET', path, handler)
  const registered = performance.now()

  router.on(methods, optional, handler)
  const beforeOff = performance.now()
  router.off(methods, optional)
  const afterOff = performance.now()

  if (router.routes.length !== paths.length) throw new Error('Unexpected route count')
  if (i >= 10) {
    registration.push(registered - start)
    removal.push(afterOff - beforeOff)
  }
}

function report (label, samples) {
  samples.sort((a, b) => a - b)
  const [p25, median, p75] = [6, 12, 18].map(i => samples[i].toFixed(2))
  console.log(`${label}: ${median} ms (p25–p75: ${p25}–${p75} ms)`)
}

report(`Register ${paths.length} routes`, registration)
report(`Remove ${optional} for ${methods.join(' and ')}`, removal)
