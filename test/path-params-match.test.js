'use strict'

const { test } = require('node:test')
const FindMyWay = require('../')

test('braces allow hyphens in parameter names', (t) => {
  const router = FindMyWay()
  const handler = () => {}
  const routes = [
    ['/braces/:{some-param}', '/braces/value', { 'some-param': 'value' }],
    ['/mixed/:{left-id}(\\d+)-:{right-id}.json', '/mixed/123-name.json', { 'left-id': '123', 'right-id': 'name' }],
    ['/suffix/:name-tail', '/suffix/value-tail', { name: 'value' }],
    ['/plain/:{name}', '/plain/value', { '{name}': 'value' }],
    ['/optional/:{post-id}?', '/optional/value', { 'post-id': 'value' }]
  ]

  for (const [route] of routes) router.on('GET', route, handler)

  for (const find of [FindMyWay.prototype.find, router.compile().find]) {
    for (const [route, url, params] of routes) {
      t.assert.deepStrictEqual({ ...find.call(router, 'GET', url).params }, params)
      t.assert.deepStrictEqual(router.findRoute('GET', route).params, Object.keys(params))
    }
    t.assert.equal(find.call(router, 'GET', '/mixed/no-name.json'), null)
    t.assert.equal(find.call(router, 'GET', '/suffix/value'), null)
    t.assert.equal(find.call(router, 'GET', '/optional').handler, handler)
  }

  for (const [route, url] of routes) {
    router.off('GET', route)
    t.assert.equal(router.find('GET', url), null)
    t.assert.equal(router.findRoute('GET', route), null)
  }
  t.assert.equal(router.find('GET', '/optional'), null)
})

test('path params match', (t) => {
  t.plan(24)

  const findMyWay = FindMyWay({ ignoreTrailingSlash: true, ignoreDuplicateSlashes: true })

  const b1Path = function b1StaticPath () {}
  const b2Path = function b2StaticPath () {}
  const cPath = function cStaticPath () {}
  const paramPath = function parameterPath () {}

  findMyWay.on('GET', '/ab1', b1Path)
  findMyWay.on('GET', '/ab2', b2Path)
  findMyWay.on('GET', '/ac', cPath)
  findMyWay.on('GET', '/:pam', paramPath)

  t.assert.equal(findMyWay.find('GET', '/ab1').handler, b1Path)
  t.assert.equal(findMyWay.find('GET', '/ab1/').handler, b1Path)
  t.assert.equal(findMyWay.find('GET', '//ab1').handler, b1Path)
  t.assert.equal(findMyWay.find('GET', '//ab1//').handler, b1Path)
  t.assert.equal(findMyWay.find('GET', '/ab2').handler, b2Path)
  t.assert.equal(findMyWay.find('GET', '/ab2/').handler, b2Path)
  t.assert.equal(findMyWay.find('GET', '//ab2').handler, b2Path)
  t.assert.equal(findMyWay.find('GET', '//ab2//').handler, b2Path)
  t.assert.equal(findMyWay.find('GET', '/ac').handler, cPath)
  t.assert.equal(findMyWay.find('GET', '/ac/').handler, cPath)
  t.assert.equal(findMyWay.find('GET', '//ac').handler, cPath)
  t.assert.equal(findMyWay.find('GET', '//ac//').handler, cPath)
  t.assert.equal(findMyWay.find('GET', '/foo').handler, paramPath)
  t.assert.equal(findMyWay.find('GET', '/foo/').handler, paramPath)
  t.assert.equal(findMyWay.find('GET', '//foo').handler, paramPath)
  t.assert.equal(findMyWay.find('GET', '//foo//').handler, paramPath)

  const noTrailingSlashRet = findMyWay.find('GET', '/abcdef')
  t.assert.equal(noTrailingSlashRet.handler, paramPath)
  t.assert.deepEqual(noTrailingSlashRet.params, { pam: 'abcdef' })

  const trailingSlashRet = findMyWay.find('GET', '/abcdef/')
  t.assert.equal(trailingSlashRet.handler, paramPath)
  t.assert.deepEqual(trailingSlashRet.params, { pam: 'abcdef' })

  const noDuplicateSlashRet = findMyWay.find('GET', '/abcdef')
  t.assert.equal(noDuplicateSlashRet.handler, paramPath)
  t.assert.deepEqual(noDuplicateSlashRet.params, { pam: 'abcdef' })

  const duplicateSlashRet = findMyWay.find('GET', '//abcdef')
  t.assert.equal(duplicateSlashRet.handler, paramPath)
  t.assert.deepEqual(duplicateSlashRet.params, { pam: 'abcdef' })
})
