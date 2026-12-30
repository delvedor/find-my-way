'use strict'

// node --expose-gc benchmark/compile.js
// Time compile() alone, excluding route registration and request handling.
const FindMyWay = require('..')

const handler = () => true

for (const groups of [1, 100, 300]) {
  const samples = []
  for (let round = 0; round < 25; round++) {
    const router = FindMyWay()
    // Vary a fixed-width prefix so V8 cannot reuse the previous round's code.
    for (let i = 0; i < groups; i++) {
      const base = `/api/${10000 + round}/res${i}`
      router.on('GET', base, handler)
      router.on('GET', `${base}/:id`, handler)
      router.on('GET', `${base}/:id/sub/:subId`, handler)
      router.on('GET', `${base}/static/*`, handler)
    }

    global.gc?.()
    const start = performance.now()
    router.compile()
    const elapsed = performance.now() - start
    if (round >= 4) samples.push(elapsed)
  }

  samples.sort((a, b) => a - b)
  const [p25, median, p75] = [0.25, 0.5, 0.75].map(p => samples[Math.floor(samples.length * p)].toFixed(2))
  console.log(`Compile ${groups * 4} routes: ${median} ms (p25–p75: ${p25}–${p75} ms)`)
}
