'use strict'

const { test } = require('node:test')
const FindMyWay = require('../')

test('Test route with optional parameter', (t) => {
  t.plan(2)
  const findMyWay = FindMyWay({
    defaultRoute: (req, res) => {
      t.assert.fail('Should not be defaultRoute')
    }
  })

  findMyWay.on('GET', '/a/:param/b/:optional?', (req, res, params) => {
    if (params.optional) {
      t.assert.equal(params.optional, 'foo')
    } else {
      t.assert.equal(params.optional, undefined)
    }
  })

  findMyWay.lookup({ method: 'GET', url: '/a/foo-bar/b', headers: {} }, null)
  findMyWay.lookup({ method: 'GET', url: '/a/foo-bar/b/foo', headers: {} }, null)
})

test('Test for duplicate route with optional param', (t) => {
  t.plan(1)
  const findMyWay = FindMyWay({
    defaultRoute: (req, res) => {
      t.assert.fail('Should not be defaultRoute')
    }
  })

  findMyWay.on('GET', '/foo/:bar?', (req, res, params) => {})

  try {
    findMyWay.on('GET', '/foo', (req, res, params) => {})
    t.assert.fail('method is already declared for route with optional param')
  } catch (e) {
    t.assert.equal(e.message, 'Method \'GET\' already declared for route \'/foo\' with constraints \'{}\'')
  }
})

test('Test for param with ? not at the end', (t) => {
  t.plan(1)
  const findMyWay = FindMyWay({
    defaultRoute: (req, res) => {
      t.assert.fail('Should not be defaultRoute')
    }
  })

  try {
    findMyWay.on('GET', '/foo/:bar?/baz', (req, res, params) => {})
    t.assert.fail('Optional Param in the middle of the path is not allowed')
  } catch (e) {
    t.assert.equal(e.message, 'Optional Parameter needs to be the last parameter of the path')
  }
})

test('Multi parametric route with optional param', (t) => {
  t.plan(2)
  const findMyWay = FindMyWay({
    defaultRoute: (req, res) => {
      t.assert.fail('Should not be defaultRoute')
    }
  })

  findMyWay.on('GET', '/a/:p1-:p2?', (req, res, params) => {
    if (params.p1 && params.p2) {
      t.assert.equal(params.p1, 'foo-bar')
      t.assert.equal(params.p2, 'baz')
    }
  })

  findMyWay.lookup({ method: 'GET', url: '/a/foo-bar-baz', headers: {} }, null)
  findMyWay.lookup({ method: 'GET', url: '/a', headers: {} }, null)
})

test('Optional Parameter with ignoreTrailingSlash = true', (t) => {
  t.plan(4)
  const findMyWay = FindMyWay({
    ignoreTrailingSlash: true,
    defaultRoute: (req, res) => {
      t.assert.fail('Should not be defaultRoute')
    }
  })

  findMyWay.on('GET', '/test/hello/:optional?', (req, res, params) => {
    if (params.optional) {
      t.assert.equal(params.optional, 'foo')
    } else {
      t.assert.equal(params.optional, undefined)
    }
  })

  findMyWay.lookup({ method: 'GET', url: '/test/hello/', headers: {} }, null)
  findMyWay.lookup({ method: 'GET', url: '/test/hello', headers: {} }, null)
  findMyWay.lookup({ method: 'GET', url: '/test/hello/foo', headers: {} }, null)
  findMyWay.lookup({ method: 'GET', url: '/test/hello/foo/', headers: {} }, null)
})

test('Optional Parameter with ignoreTrailingSlash = false', (t) => {
  t.plan(4)
  const findMyWay = FindMyWay({
    ignoreTrailingSlash: false,
    defaultRoute: (req, res) => {
      t.assert.equal(req.url, '/test/hello/foo/')
    }
  })

  findMyWay.on('GET', '/test/hello/:optional?', (req, res, params) => {
    if (req.url === '/test/hello/') {
      t.assert.deepEqual(params, { optional: '' })
    } else if (req.url === '/test/hello') {
      t.assert.deepEqual(params, {})
    } else if (req.url === '/test/hello/foo') {
      t.assert.deepEqual(params, { optional: 'foo' })
    }
  })

  findMyWay.lookup({ method: 'GET', url: '/test/hello/', headers: {} }, null)
  findMyWay.lookup({ method: 'GET', url: '/test/hello', headers: {} }, null)
  findMyWay.lookup({ method: 'GET', url: '/test/hello/foo', headers: {} }, null)
  findMyWay.lookup({ method: 'GET', url: '/test/hello/foo/', headers: {} }, null)
})

test('Optional Parameter with ignoreDuplicateSlashes = true', (t) => {
  t.plan(4)
  const findMyWay = FindMyWay({
    ignoreDuplicateSlashes: true,
    defaultRoute: (req, res) => {
      t.assert.fail('Should not be defaultRoute')
    }
  })

  findMyWay.on('GET', '/test/hello/:optional?', (req, res, params) => {
    if (params.optional) {
      t.assert.equal(params.optional, 'foo')
    } else {
      t.assert.equal(params.optional, undefined)
    }
  })

  findMyWay.lookup({ method: 'GET', url: '/test//hello', headers: {} }, null)
  findMyWay.lookup({ method: 'GET', url: '/test/hello', headers: {} }, null)
  findMyWay.lookup({ method: 'GET', url: '/test/hello/foo', headers: {} }, null)
  findMyWay.lookup({ method: 'GET', url: '/test//hello//foo', headers: {} }, null)
})

test('Optional Parameter with ignoreDuplicateSlashes = false', (t) => {
  t.plan(4)
  const findMyWay = FindMyWay({
    ignoreDuplicateSlashes: false,
    defaultRoute: (req, res) => {
      if (req.url === '/test//hello') {
        t.assert.deepEqual(req.params, undefined)
      } else if (req.url === '/test//hello/foo') {
        t.assert.deepEqual(req.params, undefined)
      }
    }
  })

  findMyWay.on('GET', '/test/hello/:optional?', (req, res, params) => {
    if (req.url === '/test/hello/') {
      t.assert.deepEqual(params, { optional: '' })
    } else if (req.url === '/test/hello') {
      t.assert.deepEqual(params, {})
    } else if (req.url === '/test/hello/foo') {
      t.assert.deepEqual(params, { optional: 'foo' })
    }
  })

  findMyWay.lookup({ method: 'GET', url: '/test//hello', headers: {} }, null)
  findMyWay.lookup({ method: 'GET', url: '/test/hello', headers: {} }, null)
  findMyWay.lookup({ method: 'GET', url: '/test/hello/foo', headers: {} }, null)
  findMyWay.lookup({ method: 'GET', url: '/test//hello/foo', headers: {} }, null)
})

test('deregister a route with optional param', (t) => {
  t.plan(4)
  const findMyWay = FindMyWay({
    defaultRoute: (req, res) => {
      t.assert.fail('Should not be defaultRoute')
    }
  })

  findMyWay.on('GET', '/a/:param/b/:optional?', (req, res, params) => {})

  t.assert.ok(findMyWay.find('GET', '/a/:param/b'))
  t.assert.ok(findMyWay.find('GET', '/a/:param/b/:optional'))

  findMyWay.off('GET', '/a/:param/b/:optional?')

  t.assert.ok(!findMyWay.find('GET', '/a/:param/b'))
  t.assert.ok(!findMyWay.find('GET', '/a/:param/b/:optional'))
})

test('optional parameter on root', (t) => {
  t.plan(2)
  const findMyWay = FindMyWay({
    defaultRoute: (req, res) => {
      t.assert.fail('Should not be defaultRoute')
    }
  })

  findMyWay.on('GET', '/:optional?', (req, res, params) => {
    if (params.optional) {
      t.assert.equal(params.optional, 'foo')
    } else {
      t.assert.equal(params.optional, undefined)
    }
  })

  findMyWay.lookup({ method: 'GET', url: '/', headers: {} }, null)
  findMyWay.lookup({ method: 'GET', url: '/foo', headers: {} }, null)
})

test('Test route with multiple optional parameters', (t) => {
  t.plan(3)
  const findMyWay = FindMyWay({
    defaultRoute: (req, res) => {
      t.assert.fail('Should not be defaultRoute')
    }
  })

  findMyWay.on('GET', '/example/:foo?/:bar?', (req, res, params) => {
    if (req.url === '/example') {
      t.assert.deepEqual(params, {})
    } else if (req.url === '/example/foo') {
      t.assert.deepEqual(params, { foo: 'foo' })
    } else if (req.url === '/example/foo/bar') {
      t.assert.deepEqual(params, { foo: 'foo', bar: 'bar' })
    }
  })

  findMyWay.lookup({ method: 'GET', url: '/example', headers: {} }, null)
  findMyWay.lookup({ method: 'GET', url: '/example/foo', headers: {} }, null)
  findMyWay.lookup({ method: 'GET', url: '/example/foo/bar', headers: {} }, null)
})

test('Multiple optional parameters after a required parameter', (t) => {
  t.plan(3)
  const findMyWay = FindMyWay({
    defaultRoute: (req, res) => {
      t.assert.fail('Should not be defaultRoute')
    }
  })

  findMyWay.on('GET', '/example/:id/:foo?/:bar?', (req, res, params) => {
    if (req.url === '/example/42') {
      t.assert.deepEqual(params, { id: '42' })
    } else if (req.url === '/example/42/foo') {
      t.assert.deepEqual(params, { id: '42', foo: 'foo' })
    } else if (req.url === '/example/42/foo/bar') {
      t.assert.deepEqual(params, { id: '42', foo: 'foo', bar: 'bar' })
    }
  })

  findMyWay.lookup({ method: 'GET', url: '/example/42', headers: {} }, null)
  findMyWay.lookup({ method: 'GET', url: '/example/42/foo', headers: {} }, null)
  findMyWay.lookup({ method: 'GET', url: '/example/42/foo/bar', headers: {} }, null)
})

test('Test route with three optional parameters', (t) => {
  t.plan(4)
  const findMyWay = FindMyWay({
    defaultRoute: (req, res) => {
      t.assert.fail('Should not be defaultRoute')
    }
  })

  findMyWay.on('GET', '/example/:foo?/:bar?/:baz?', (req, res, params) => {
    if (req.url === '/example') {
      t.assert.deepEqual(params, {})
    } else if (req.url === '/example/foo') {
      t.assert.deepEqual(params, { foo: 'foo' })
    } else if (req.url === '/example/foo/bar') {
      t.assert.deepEqual(params, { foo: 'foo', bar: 'bar' })
    } else if (req.url === '/example/foo/bar/baz') {
      t.assert.deepEqual(params, { foo: 'foo', bar: 'bar', baz: 'baz' })
    }
  })

  findMyWay.lookup({ method: 'GET', url: '/example', headers: {} }, null)
  findMyWay.lookup({ method: 'GET', url: '/example/foo', headers: {} }, null)
  findMyWay.lookup({ method: 'GET', url: '/example/foo/bar', headers: {} }, null)
  findMyWay.lookup({ method: 'GET', url: '/example/foo/bar/baz', headers: {} }, null)
})

test('preserve the trailing slash for every optional parameter expansion', (t) => {
  const router = FindMyWay()
  const handler = () => {}
  const pattern = '/example/:foo?/:bar?/'
  const paths = [
    ['/example/', {}],
    ['/example/a/', { foo: 'a' }],
    ['/example/a/b/', { foo: 'a', bar: 'b' }]
  ]

  router.on('GET', pattern, handler)
  for (const [path, params] of paths) {
    const route = router.find('GET', path)
    t.assert.equal(route?.handler, handler, path)
    t.assert.deepEqual({ ...route?.params }, params, path)
    t.assert.equal(router.find('GET', path.slice(0, -1)), null)
  }

  router.off('GET', pattern)
  for (const [path] of paths) {
    t.assert.equal(router.find('GET', path), null)
  }
})

test('Test for duplicate route with multiple optional params', (t) => {
  t.plan(1)
  const findMyWay = FindMyWay({
    defaultRoute: (req, res) => {
      t.assert.fail('Should not be defaultRoute')
    }
  })

  findMyWay.on('GET', '/example/:foo?/:bar?', (req, res, params) => {})

  try {
    findMyWay.on('GET', '/example', (req, res, params) => {})
    t.assert.fail('method is already declared for route with optional params')
  } catch (e) {
    t.assert.equal(e.message, 'Method \'GET\' already declared for route \'/example\' with constraints \'{}\'')
  }
})

test('Test for required param after an optional param', (t) => {
  t.plan(1)
  const findMyWay = FindMyWay({
    defaultRoute: (req, res) => {
      t.assert.fail('Should not be defaultRoute')
    }
  })

  try {
    findMyWay.on('GET', '/example/:foo?/:bar', (req, res, params) => {})
    t.assert.fail('Optional Param followed by a required param is not allowed')
  } catch (e) {
    t.assert.equal(e.message, 'Optional Parameter needs to be the last parameter of the path')
  }
})

test('deregister a route with multiple optional params', (t) => {
  t.plan(6)
  const findMyWay = FindMyWay({
    defaultRoute: (req, res) => {
      t.assert.fail('Should not be defaultRoute')
    }
  })

  findMyWay.on('GET', '/example/:foo?/:bar?', (req, res, params) => {})

  t.assert.ok(findMyWay.find('GET', '/example'))
  t.assert.ok(findMyWay.find('GET', '/example/:foo'))
  t.assert.ok(findMyWay.find('GET', '/example/:foo/:bar'))

  findMyWay.off('GET', '/example/:foo?/:bar?')

  t.assert.ok(!findMyWay.find('GET', '/example'))
  t.assert.ok(!findMyWay.find('GET', '/example/:foo'))
  t.assert.ok(!findMyWay.find('GET', '/example/:foo/:bar'))
})

test('off should remove root optional param route', (t) => {
  const findMyWay = FindMyWay()
  const noop = () => {}

  findMyWay.on('GET', '/:id?', noop)

  t.assert.notEqual(findMyWay.find('GET', '/'), null)
  t.assert.notEqual(findMyWay.find('GET', '/123'), null)

  findMyWay.off('GET', '/:id?')

  t.assert.equal(findMyWay.find('GET', '/'), null)
  t.assert.equal(findMyWay.find('GET', '/123'), null)
})

test('off removes only optional variants for the requested methods', (t) => {
  const router = FindMyWay()
  const handler = () => {}
  const pattern = '/example/:foo?/:bar?'
  router.on(['GET', 'POST'], pattern, handler)
  router.on('GET', '/unrelated', handler)
  router.off('GET', pattern)
  for (const path of ['/example', '/example/a', '/example/a/b']) {
    t.assert.equal(router.find('GET', path), null)
    t.assert.equal(router.find('POST', path)?.handler, handler)
  }
  t.assert.equal(router.find('GET', '/unrelated')?.handler, handler)
})
