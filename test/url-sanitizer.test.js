'use strict'

const { test } = require('node:test')
const FindMyWay = require('..')

test('sanitizeUrlPath should decode reserved characters inside params and strip querystring', t => {
  t.plan(1)

  const url = '/%65ncod%65d?foo=bar'
  const sanitized = FindMyWay.sanitizeUrlPath(url)

  t.assert.equal(sanitized, '/encoded')
})

test('sanitizeUrlPath should decode non-reserved characters but keep reserved encoded when not in params', t => {
  t.plan(1)

  const url = '/hello/%20world?foo=bar'
  const sanitized = FindMyWay.sanitizeUrlPath(url)

  t.assert.equal(sanitized, '/hello/ world')
})

test('sanitizeUrlPath should treat semicolon as queryparameter delimiter when enabled', t => {
  t.plan(2)

  const url = '/hello/%23world;foo=bar'

  const sanitizedWithDelimiter = FindMyWay.sanitizeUrlPath(url, true)
  t.assert.equal(sanitizedWithDelimiter, '/hello/#world')

  const sanitizedWithoutDelimiter = FindMyWay.sanitizeUrlPath(url, false)
  t.assert.equal(sanitizedWithoutDelimiter, '/hello/#world;foo=bar')
})

test('sanitizeUrlPath trigger an error if the url is invalid', t => {
  t.plan(1)

  const url = '/Hello%3xWorld/world'
  t.assert.throws(() => {
    FindMyWay.sanitizeUrlPath(url)
  }, 'URIError: URI malformed')
})

test('sanitizeUrlPath decodes a literal percent encoded as %25 exactly once', t => {
  t.plan(3)

  // %25 is the percent-encoded '%' char: it must survive the single decode as
  // a bare '%' and never be double decoded.
  t.assert.equal(FindMyWay.sanitizeUrlPath('/a%25b'), '/a%b')
  t.assert.equal(FindMyWay.sanitizeUrlPath('/100%25'), '/100%')
  // %25 followed by more percent-encoding still decodes only once.
  t.assert.equal(FindMyWay.sanitizeUrlPath('/a%25%20b'), '/a% b')
})

test('encoded percents survive path matching and decode once in params, not the raw query', t => {
  const router = FindMyWay({ useSemicolonDelimiter: true, querystringParser: query => query })
  router.on('GET', '/100%/:value', () => {})

  const reserved = router.find('GET', '/100%25/a%252Fb%2Fc?x=%25')
  t.assert.equal(reserved.params.value, 'a%2Fb/c')
  t.assert.equal(reserved.searchParams, 'x=%25')

  const mixed = router.find('GET', '/100%25/%C3%A9%20%25%2520;x=%25%20')
  t.assert.equal(mixed.params.value, 'é %%20')
  t.assert.equal(mixed.searchParams, 'x=%25%20')
  t.assert.throws(() => FindMyWay.sanitizeUrlPath('/%25%'), URIError)
})

test('encoded percents match parametric static suffixes once without double-encoding', t => {
  const router = FindMyWay({ maxParamLength: 5 })
  const suffixHandler = () => 'suffix'
  const midHandler = () => 'mid'
  router.on('GET', '/items/:id-100%', suffixHandler)
  router.on('GET', '/pair/:a-100%-:b', midHandler)

  const checkAll = () => {
    const m = router.find('GET', '/items/foo-100%25')
    t.assert.deepEqual(m?.params, { id: 'foo' })
    t.assert.equal(m?.handler, suffixHandler)

    // Double-encoded %2525 decodes once to 'foo-100%25', which must not match '-100%'.
    t.assert.equal(router.find('GET', '/items/foo-100%2525'), null)

    const pair = router.find('GET', '/pair/ab-100%25-cd')
    t.assert.deepEqual(pair?.params, { a: 'ab', b: 'cd' })
    t.assert.equal(pair?.handler, midHandler)

    // maxParamLength (5) must apply to decoded param length without %25 length inflation.
    t.assert.deepEqual(router.find('GET', '/items/12345-100%25')?.params, { id: '12345' })
    t.assert.equal(router.find('GET', '/items/123456-100%25'), null)

    // Route lookup / removal stays consistent with registration.
    t.assert.equal(router.hasRoute('GET', '/items/:id-100%'), true)
    t.assert.equal(router.findRoute('GET', '/items/:id-100%')?.handler, suffixHandler)
  }

  checkAll()
  router.compile()
  checkAll()

  router.off('GET', '/items/:id-100%')
  t.assert.equal(router.hasRoute('GET', '/items/:id-100%'), false)
  t.assert.equal(router.find('GET', '/items/foo-100%25'), null)
})

test('sanitizing a path full of %25 sequences stays linear', t => {
  t.plan(3)

  // Before the fix every %25 rebuilt the whole string, making the cost O(n^2):
  // a request target of thousands of %25 sequences exhausted CPU before
  // routing. With the single-pass rebuild this stays fast regardless of count.
  const url = '/' + '%25'.repeat(50000)
  const start = process.hrtime.bigint()
  const decoded = FindMyWay.sanitizeUrlPath(url)
  const mixed = FindMyWay.sanitizeUrlPath(url + '%20')
  const elapsedMs = Number(process.hrtime.bigint() - start) / 1e6

  t.assert.ok(decoded.length === 50001 && decoded.startsWith('/%'))
  t.assert.equal(mixed, decoded + ' ')
  // The quadratic implementation took ~4s for this input; the fixed one takes
  // a few ms. The generous bound catches a regression without being flaky.
  t.assert.ok(elapsedMs < 1000, `sanitize took ${elapsedMs.toFixed(1)}ms`)
})

test('routing a path full of %25 sequences is not quadratic', t => {
  t.plan(2)

  const findMyWay = FindMyWay()
  findMyWay.on('GET', '/x', () => {})

  const target = '/' + '%25'.repeat(50000)
  const start = process.hrtime.bigint()
  const result = findMyWay.find('GET', target)
  const elapsedMs = Number(process.hrtime.bigint() - start) / 1e6

  t.assert.equal(result, null)
  // The O(n^2) re-encode took seconds for this target; the fixed one is ms.
  t.assert.ok(elapsedMs < 1000, `find took ${elapsedMs.toFixed(1)}ms`)
})
