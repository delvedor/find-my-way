'use strict'

const { test } = require('node:test')
const rfdc = require('rfdc')({ proto: true })
const FindMyWay = require('..')

function equalRouters (t, router1, router2) {
  t.assert.deepStrictEqual(router1._opts, router2._opts)
  t.assert.deepEqual(router1.routes, router2.routes)
  t.assert.deepEqual(JSON.stringify(router1.trees), JSON.stringify(router2.trees))

  t.assert.deepStrictEqual(router1.constrainer.strategies, router2.constrainer.strategies)
  t.assert.deepStrictEqual(
    router1.constrainer.strategiesInUse,
    router2.constrainer.strategiesInUse
  )
  t.assert.deepStrictEqual(
    router1.constrainer.asyncStrategiesInUse,
    router2.constrainer.asyncStrategiesInUse
  )
}

test('findRoute returns null if there is no routes', (t) => {
  t.plan(7)

  const findMyWay = FindMyWay()
  const fundMyWayClone = rfdc(findMyWay)

  const route = findMyWay.findRoute('GET', '/example')
  t.assert.equal(route, null)

  equalRouters(t, findMyWay, fundMyWayClone)
})

test('findRoute returns handler and store for a static route', (t) => {
  t.plan(9)

  const findMyWay = FindMyWay()

  const handler = () => {}
  const store = { hello: 'world' }
  findMyWay.on('GET', '/example', handler, store)

  const fundMyWayClone = rfdc(findMyWay)

  const route = findMyWay.findRoute('GET', '/example')
  t.assert.equal(route.handler, handler)
  t.assert.equal(route.store, store)
  t.assert.deepEqual(route.params, [])

  equalRouters(t, findMyWay, fundMyWayClone)
})

test('indexed lookups preserve registered names, constraints and normalized paths', t => {
  const router = FindMyWay({ caseSensitive: false, ignoreDuplicateSlashes: true, ignoreTrailingSlash: true })
  const plain = () => {}
  const hosted = () => {}
  const store = { name: 'files' }
  const constraints = { host: 'example.com' }
  const path = '/v1.0/Org/:org/Users/:user/*'
  router.on('GET', path, plain)
  router.on('GET', '/v1.0/Org/:team/Users/:id/*', { constraints }, hosted, store)

  const query = '/v1.0//org/:x/users/:y/*/'
  t.assert.deepStrictEqual(router.findRoute('GET', query, constraints), {
    handler: hosted, store, params: ['team', 'id', '*']
  })
  t.assert.strictEqual(router.findRoute('GET', query, {}).handler, plain)
  t.assert.strictEqual(router.hasRoute('GET', query, { host: 'other.com' }), false)
  t.assert.strictEqual(router.hasRoute('GET', '/v1.0/org/acme/users/42/*'), false)
  router.off('GET', path)
  t.assert.strictEqual(router.hasRoute('GET', query), false)
  t.assert.strictEqual(router.hasRoute('GET', query, constraints), true)
})

test('findRoute keeps literal colons, plain parameters and regex suffixes distinct', t => {
  const router = FindMyWay()
  const literal = () => {}
  const plain = () => {}
  const suffix = () => {}
  router.on('GET', '/items/::id', literal)
  router.on('GET', '/items/:id', plain)
  router.on('GET', '/items/:id.json', suffix)

  t.assert.strictEqual(router.findRoute('GET', '/items/::id').handler, literal)
  t.assert.strictEqual(router.findRoute('GET', '/items/:name').handler, plain)
  t.assert.strictEqual(router.findRoute('GET', '/items/:name.json').handler, suffix)
  t.assert.strictEqual(router.findRoute('GET', '/items/:name.csv'), null)
  t.assert.throws(() => router.hasRoute('GET', '/items/*/detail'), /Wildcard must be the last/)
})

test('findRoute returns null for a static route', (t) => {
  t.plan(7)

  const findMyWay = FindMyWay()

  const handler = () => {}
  findMyWay.on('GET', '/example', handler)

  const fundMyWayClone = rfdc(findMyWay)

  const route = findMyWay.findRoute('GET', '/example1')
  t.assert.equal(route, null)

  equalRouters(t, findMyWay, fundMyWayClone)
})

test('findRoute returns handler and params for a parametric route', (t) => {
  t.plan(8)

  const findMyWay = FindMyWay()

  const handler = () => {}
  findMyWay.on('GET', '/:param', handler)

  const fundMyWayClone = rfdc(findMyWay)

  const route = findMyWay.findRoute('GET', '/:param')
  t.assert.equal(route.handler, handler)
  t.assert.deepEqual(route.params, ['param'])

  equalRouters(t, findMyWay, fundMyWayClone)
})

test('findRoute returns null for a parametric route', (t) => {
  t.plan(7)

  const findMyWay = FindMyWay()

  const handler = () => {}
  findMyWay.on('GET', '/foo/:param', handler)

  const fundMyWayClone = rfdc(findMyWay)

  const route = findMyWay.findRoute('GET', '/bar/:param')
  t.assert.equal(route, null)

  equalRouters(t, findMyWay, fundMyWayClone)
})

test('findRoute returns handler and params for a parametric route with static suffix', (t) => {
  t.plan(8)

  const findMyWay = FindMyWay()

  const handler = () => {}
  findMyWay.on('GET', '/:param-static', handler)

  const fundMyWayClone = rfdc(findMyWay)

  const route = findMyWay.findRoute('GET', '/:param-static')
  t.assert.equal(route.handler, handler)
  t.assert.deepEqual(route.params, ['param'])

  equalRouters(t, findMyWay, fundMyWayClone)
})

test('findRoute returns null for a parametric route with static suffix', (t) => {
  t.plan(7)

  const findMyWay = FindMyWay()
  findMyWay.on('GET', '/:param-static1', () => {})

  const fundMyWayClone = rfdc(findMyWay)

  const route = findMyWay.findRoute('GET', '/:param-static2')
  t.assert.equal(route, null)

  equalRouters(t, findMyWay, fundMyWayClone)
})

test('findRoute returns handler and original params even if a param name different', (t) => {
  t.plan(8)

  const findMyWay = FindMyWay()

  const handler = () => {}
  findMyWay.on('GET', '/:param1', handler)

  const fundMyWayClone = rfdc(findMyWay)

  const route = findMyWay.findRoute('GET', '/:param2')
  t.assert.equal(route.handler, handler)
  t.assert.deepEqual(route.params, ['param1'])

  equalRouters(t, findMyWay, fundMyWayClone)
})

test('findRoute returns handler and params for a multi-parametric route', (t) => {
  t.plan(8)

  const findMyWay = FindMyWay()

  const handler = () => {}
  findMyWay.on('GET', '/:param1-:param2', handler)

  const fundMyWayClone = rfdc(findMyWay)

  const route = findMyWay.findRoute('GET', '/:param1-:param2')
  t.assert.equal(route.handler, handler)
  t.assert.deepEqual(route.params, ['param1', 'param2'])

  equalRouters(t, findMyWay, fundMyWayClone)
})

test('findRoute returns null for a multi-parametric route', (t) => {
  t.plan(7)

  const findMyWay = FindMyWay()
  findMyWay.on('GET', '/foo/:param1-:param2/bar1', () => {})

  const fundMyWayClone = rfdc(findMyWay)

  const route = findMyWay.findRoute('GET', '/foo/:param1-:param2/bar2')
  t.assert.equal(route, null)

  equalRouters(t, findMyWay, fundMyWayClone)
})

test('findRoute returns handler for a regex + non-regex multi-param route', (t) => {
  t.plan(8)

  const findMyWay = FindMyWay()

  const handler = () => {}
  findMyWay.on('GET', '/:name(\\d+)-:other', handler)

  const fundMyWayClone = rfdc(findMyWay)

  const route = findMyWay.findRoute('GET', '/:name(\\d+)-:other')
  t.assert.equal(route.handler, handler)
  t.assert.deepEqual(route.params, ['name', 'other'])

  equalRouters(t, findMyWay, fundMyWayClone)
})

test('findRoute returns handler and regexp param for a regexp route', (t) => {
  t.plan(8)

  const findMyWay = FindMyWay()

  const handler = () => {}
  findMyWay.on('GET', '/:param(^\\d+$)', handler)

  const fundMyWayClone = rfdc(findMyWay)

  const route = findMyWay.findRoute('GET', '/:param(^\\d+$)')
  t.assert.equal(route.handler, handler)
  t.assert.deepEqual(route.params, ['param'])

  equalRouters(t, findMyWay, fundMyWayClone)
})

test('findRoute returns null for a regexp route', (t) => {
  t.plan(7)

  const findMyWay = FindMyWay()
  findMyWay.on('GET', '/:file(^\\S+).png', () => {})

  const fundMyWayClone = rfdc(findMyWay)

  const route = findMyWay.findRoute('GET', '/:file(^\\D+).png')
  t.assert.equal(route, null)

  equalRouters(t, findMyWay, fundMyWayClone)
})

test('findRoute returns handler and wildcard param for a wildcard route', (t) => {
  t.plan(8)

  const findMyWay = FindMyWay()

  const handler = () => {}
  findMyWay.on('GET', '/example/*', handler)

  const fundMyWayClone = rfdc(findMyWay)

  const route = findMyWay.findRoute('GET', '/example/*')
  t.assert.equal(route.handler, handler)
  t.assert.deepEqual(route.params, ['*'])

  equalRouters(t, findMyWay, fundMyWayClone)
})

test('findRoute returns null for a wildcard route', (t) => {
  t.plan(7)

  const findMyWay = FindMyWay()
  findMyWay.on('GET', '/foo1/*', () => {})

  const fundMyWayClone = rfdc(findMyWay)

  const route = findMyWay.findRoute('GET', '/foo2/*')
  t.assert.equal(route, null)

  equalRouters(t, findMyWay, fundMyWayClone)
})

test('findRoute returns handler for a constrained route', (t) => {
  t.plan(9)

  const findMyWay = FindMyWay()

  const handler = () => {}
  findMyWay.on(
    'GET',
    '/example',
    { constraints: { version: '1.0.0' } },
    handler
  )

  const fundMyWayClone = rfdc(findMyWay)

  {
    const route = findMyWay.findRoute('GET', '/example')
    t.assert.equal(route, null)
  }

  {
    const route = findMyWay.findRoute('GET', '/example', { version: '1.0.0' })
    t.assert.equal(route.handler, handler)
  }

  {
    const route = findMyWay.findRoute('GET', '/example', { version: '2.0.0' })
    t.assert.equal(route, null)
  }

  equalRouters(t, findMyWay, fundMyWayClone)
})

test('findRoute and duplicate detection follow off() and reset()', (t) => {
  t.plan(7)

  const findMyWay = FindMyWay()

  const handler1 = () => {}
  const handler2 = () => {}
  findMyWay.on('GET', '/example/:id', handler1)
  findMyWay.on('GET', '/example/:id', { constraints: { version: '1.0.0' } }, handler2)

  findMyWay.off('GET', '/example/:id', {})
  t.assert.equal(findMyWay.findRoute('GET', '/example/:id'), null)
  t.assert.equal(
    findMyWay.findRoute('GET', '/example/:id', { version: '1.0.0' }).handler,
    handler2
  )

  findMyWay.on('GET', '/example/:id', handler1)
  t.assert.equal(findMyWay.findRoute('GET', '/example/:id').handler, handler1)
  t.assert.throws(
    () => findMyWay.on('GET', '/example/:id', handler1),
    /Method 'GET' already declared for route '\/example\/:'/
  )

  findMyWay.reset()
  t.assert.equal(findMyWay.findRoute('GET', '/example/:id'), null)
  t.assert.equal(findMyWay.findRoute('GET', '/example/:id', { version: '1.0.0' }), null)

  findMyWay.on('GET', '/example/:id', handler1)
  t.assert.equal(findMyWay.findRoute('GET', '/example/:id').handler, handler1)
})

test('findRoute normalizes the path like on() when ignoreTrailingSlash is true', (t) => {
  t.plan(3)

  const findMyWay = FindMyWay({ ignoreTrailingSlash: true })

  const handler = () => {}
  findMyWay.on('GET', '/example/', handler)

  t.assert.equal(findMyWay.findRoute('GET', '/example/').handler, handler)
  t.assert.equal(findMyWay.findRoute('GET', '/example').handler, handler)
  t.assert.equal(findMyWay.hasRoute('GET', '/example/'), true)
})

test('findRoute normalizes the path like on() when ignoreDuplicateSlashes is true', (t) => {
  t.plan(3)

  const findMyWay = FindMyWay({ ignoreDuplicateSlashes: true })

  const handler = () => {}
  findMyWay.on('GET', '//example//:id', handler)

  t.assert.equal(findMyWay.findRoute('GET', '//example//:id').handler, handler)
  t.assert.equal(findMyWay.findRoute('GET', '/example/:id').handler, handler)
  t.assert.equal(findMyWay.hasRoute('GET', '//example//:id'), true)
})

test('findRoute and hasRoute find a route registered as a bare wildcard', (t) => {
  t.plan(4)

  const findMyWay = FindMyWay()

  const handler = () => {}
  findMyWay.on('GET', '*', handler)

  t.assert.equal(findMyWay.findRoute('GET', '*').handler, handler)
  t.assert.deepEqual(findMyWay.findRoute('GET', '*').params, ['*'])
  t.assert.equal(findMyWay.hasRoute('GET', '*'), true)
  t.assert.equal(findMyWay.hasRoute('GET', '/*'), true)
})
