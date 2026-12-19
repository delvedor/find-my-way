'use strict'

const { test } = require('node:test')
const FindMyWay = require('..')

test('params are fresh for each match and preserve the order and boundaries of names', t => {
  const router = FindMyWay()
  const handler = () => {}
  router.on('GET', '/a/:x/:y', handler)
  router.on('GET', '/b/:x/:y', handler)
  router.on('GET', '/c/:y/:x', handler)
  router.on('GET', '/d/:x,y', handler)
  router.on('GET', '/static', handler)

  const first = router.find('GET', '/a/1/2').params
  t.assert.deepStrictEqual({ ...router.find('GET', '/b/3/4').params }, { x: '3', y: '4' })
  t.assert.deepStrictEqual({ ...first }, { x: '1', y: '2' })
  t.assert.deepStrictEqual({ ...router.find('GET', '/c/5/6').params }, { y: '5', x: '6' })
  t.assert.deepStrictEqual({ ...router.find('GET', '/d/7').params }, { 'x,y': '7' })
  t.assert.notStrictEqual(router.find('GET', '/static').params, router.find('GET', '/static').params)
})

test('find calls can pass no constraints', t => {
  t.plan(3)
  const findMyWay = FindMyWay()

  findMyWay.on('GET', '/a', () => {})
  findMyWay.on('GET', '/a/b', () => {})

  t.assert.ok(findMyWay.find('GET', '/a'))
  t.assert.ok(findMyWay.find('GET', '/a/b'))
  t.assert.ok(!findMyWay.find('GET', '/a/b/c'))
})
