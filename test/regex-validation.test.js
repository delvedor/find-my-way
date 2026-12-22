'use strict'

const { test } = require('node:test')
const proxyquire = require('proxyquire')
const isRegexSafe = require('safe-regex2')

const handler = () => {}

function trackValidation () {
  const checks = []
  const Router = proxyquire('..', {
    'safe-regex2': regex => {
      checks.push(regex.source)
      return isRegexSafe(regex)
    }
  })
  // Ignore the router's own expressions checked at module load.
  checks.length = 0
  return { Router, checks }
}

test('reuse validated expressions across routes and definition queries until reset', t => {
  t.plan(6)
  const { Router, checks } = trackValidation()
  const router = Router()
  router.on(['GET', 'POST'], '/users/:id(\\d+)', handler)
  router.on('GET', '/items/:item(\\d+)', handler)
  t.assert.equal(router.findRoute('GET', '/users/:user(\\d+)').handler, handler)
  t.assert.ok(router.hasRoute('POST', '/users/:user(\\d+)'))
  t.assert.deepStrictEqual(checks, ['(\\d+)'])

  // Anchors are stripped for matching, but validation uses the original source.
  router.on('GET', '/orders/:id(^\\d+$)', handler)
  t.assert.deepStrictEqual(checks, ['(\\d+)', '(^\\d+$)'])
  Router().on('GET', '/users/:id(\\d+)', handler)
  t.assert.equal(checks.length, 3)
  router.reset()
  router.on('GET', '/users/:id(\\d+)', handler)
  t.assert.equal(checks.length, 4)
})

test('off rebuilds the validation cache from the remaining routes', t => {
  t.plan(3)
  const { Router, checks } = trackValidation()
  const router = Router()
  router.on('GET', '/items/:id(abc)', handler)
  router.on('POST', '/items/:id(def)', handler)
  checks.length = 0

  router.off('POST', '/items/:id(def)')
  t.assert.deepStrictEqual(checks, ['(abc)'])
  t.assert.ok(router.hasRoute('GET', '/items/:id(abc)'))
  router.on('POST', '/items/:id(def)', handler)
  t.assert.deepStrictEqual(checks, ['(abc)', '(def)'])
})

test('definition queries do not populate the validation cache', t => {
  t.plan(3)
  const { Router, checks } = trackValidation()
  const router = Router()
  router.on('GET', '/items/:id', handler)
  t.assert.equal(router.findRoute('GET', '/items/:id(abc)'), null)
  t.assert.equal(router.hasRoute('GET', '/items/:id(abc)'), false)
  router.on('POST', '/items/:id(abc)', handler)
  t.assert.deepStrictEqual(checks, ['(abc)', '(abc)', '(abc)'])
})

test('unchecked, rejected and malformed expressions are never treated as validated', t => {
  t.plan(5)
  const { Router, checks } = trackValidation()
  const router = Router({ allowUnsafeRegex: true })
  const path = '/items/:id((a+){2}y)'
  router.on('GET', path, handler)
  t.assert.equal(checks.length, 0)
  router.allowUnsafeRegex = false
  t.assert.throws(() => router.on('POST', path, handler), /is not safe/)
  t.assert.throws(() => router.findRoute('GET', path), /is not safe/)
  t.assert.throws(() => router.on('POST', '/items/:id([)', handler), SyntaxError)
  t.assert.throws(() => router.hasRoute('GET', '/items/:id([)'), SyntaxError)
})

test('a full validation cache still checks new expressions', t => {
  t.plan(3)
  const { Router, checks } = trackValidation()
  const router = Router()
  for (let i = 0; i < 128; i++) router.on('GET', `/items${i}/:id(a${i})`, handler)
  router.on('GET', '/extra/:id(abc)', handler)
  t.assert.ok(router.hasRoute('GET', '/extra/:id(abc)'))
  t.assert.deepStrictEqual(checks.slice(128), ['(abc)', '(abc)'])
  t.assert.throws(() => router.on('POST', '/extra/:id((a+){2}y)', handler), /is not safe/)
})
