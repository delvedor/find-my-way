'use strict'

const assert = require('node:assert')

function SemVerStore () {
  if (!(this instanceof SemVerStore)) {
    return new SemVerStore()
  }

  this.store = new Map()
  this.maxMajor = 0
  this.maxMinors = {}
  this.maxPatches = {}
}

SemVerStore.prototype.set = function (version, store) {
  if (typeof version !== 'string') {
    throw new TypeError('Version should be a string')
  }
  let [major, minor, patch] = version.split('.', 3)

  if (isNaN(major)) {
    throw new TypeError('Major version must be a numeric value')
  }

  major = Number(major)
  minor = Number(minor) || 0
  patch = Number(patch) || 0

  const minorKey = `${major}.${minor}`
  const maxPatch = this.maxPatches[minorKey]
  const isHighestPatch = maxPatch === undefined || patch >= maxPatch
  if (isHighestPatch) {
    this.maxPatches[minorKey] = patch
    this.store.set(`${minorKey}.x`, store)
  }

  const maxMinor = this.maxMinors[major]
  const isHighestMinor = maxMinor === undefined || minor > maxMinor || (minor === maxMinor && isHighestPatch)
  if (isHighestMinor) {
    this.maxMinors[major] = minor
    this.store.set(`${major}.x`, store)
    this.store.set(`${major}.x.x`, store)
  }

  const isHighestMajor = major > this.maxMajor || (major === this.maxMajor && isHighestMinor)
  if (isHighestMajor) {
    this.maxMajor = major
    this.store.set('x', store)
    this.store.set('*', store)
    this.store.set('x.x', store)
    this.store.set('x.x.x', store)
  }

  this.store.set(`${major}.${minor}.${patch}`, store)
  return this
}

SemVerStore.prototype.get = function (version) {
  return this.store.get(version)
}

module.exports = {
  name: 'version',
  mustMatchWhenDerived: true,
  storage: SemVerStore,
  validate (value) {
    assert(typeof value === 'string', 'Version should be a string')
  }
}
