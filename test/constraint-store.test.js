'use strict'

const { test } = require('node:test')
const FindMyWay = require('..')
const versionStrategy = require('../lib/strategies/accept-version')

const handler = () => {}

test('appending versions indexes each handler once, including the 31st bit', t => {
  t.plan(4)
  const router = FindMyWay()
  const set = t.mock.method(versionStrategy.storage.prototype, 'set')
  for (let i = 1; i <= 31; i++) {
    router.on('GET', '/', { constraints: { version: `${i}.0.0` } }, handler, i)
  }
  t.assert.equal(set.mock.callCount(), 31)
  t.assert.equal(router.find('GET', '/', { version: '1.x' }).store, 1)
  t.assert.equal(router.find('GET', '/', { version: '*' }).store, 31)
  t.assert.equal(router.find('GET', '/', { version: '32.x' }), null)
})

test('reindex handlers after changing constraint order and adding a fallback', t => {
  t.plan(6)
  const router = FindMyWay()
  const host = 'api.example.com'
  router.on('GET', '/', { constraints: { host, version: '1.0.0' } }, handler, 'first')
  router.on('GET', '/', { constraints: { host, version: '2.0.0' } }, handler, 'second')
  router.compile()
  t.assert.equal(router.find('GET', '/', { host, version: '2.x' }).store, 'second')
  router.on('GET', '/', { constraints: { host } }, handler, 'host')
  router.on('GET', '/', {}, handler, 'fallback')
  router.on('GET', '/', { constraints: { host, version: '3.0.0' } }, handler, 'third')
  t.assert.equal(router.find('GET', '/', { host, version: '1.x' }).store, 'first')
  t.assert.equal(router.find('GET', '/', { host, version: '2.x' }).store, 'second')
  t.assert.equal(router.find('GET', '/', { host, version: '3.x' }).store, 'third')
  t.assert.equal(router.find('GET', '/', { host }).store, 'host')
  t.assert.equal(router.find('GET', '/', { host: 'other.example.com' }).store, 'fallback')
})

test('reindex changed constraints and invalidate cached host misses', t => {
  t.plan(5)
  const router = FindMyWay()
  const constraints = { host: /^old\./ }
  router.on('GET', '/', { constraints }, handler, 'original')
  t.assert.equal(router.find('GET', '/', { host: 'new.example.com' }), null)
  constraints.host = /^changed\./
  router.on('GET', '/', { constraints: { host: /^next\./ } }, handler, 'next')
  t.assert.equal(router.find('GET', '/', { host: 'old.example.com' }), null)
  t.assert.equal(router.find('GET', '/', { host: 'changed.example.com' }).store, 'original')
  t.assert.equal(router.find('GET', '/', { host: 'new.example.com' }), null)
  router.on('GET', '/', { constraints: { host: /^new\./ } }, handler, 'new')
  t.assert.equal(router.find('GET', '/', { host: 'new.example.com' }).store, 'new')
})

test('custom strategies overriding a built-in still get fresh stores', t => {
  t.plan(3)
  const stores = []
  const router = FindMyWay({
    constraints: {
      host: {
        name: 'host',
        deriveConstraint: req => req.headers.host,
        storage () {
          const store = new Map()
          stores.push(store)
          return store
        }
      }
    }
  })
  router.on('GET', '/', { constraints: { host: 'a' } }, handler)
  router.on('GET', '/', { constraints: { host: 'b' } }, handler)
  t.assert.equal(stores.length, 2)
  t.assert.deepStrictEqual([...stores[0].keys()], ['a'])
  t.assert.deepStrictEqual([...stores[1].keys()], ['a', 'b'])
})
