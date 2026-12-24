'use strict'
const assert = require('node:assert')

const REGEX_CACHE_MAX_SIZE = 1000
const REGEX_CACHE_EVICTION_SIZE = REGEX_CACHE_MAX_SIZE / 2

function HostStorage () {
  const hosts = new Map()
  const regexHosts = []
  const regexCache = new Map()

  function cacheRegexResult (host, value) {
    if (regexCache.size >= REGEX_CACHE_MAX_SIZE) {
      const keys = regexCache.keys()
      for (let i = 0; i < REGEX_CACHE_EVICTION_SIZE; i++) {
        regexCache.delete(keys.next().value)
      }
    }
    regexCache.set(host, value)
  }
  return {
    get: (host) => {
      if (typeof host === 'string') host = host.toLowerCase()
      const exact = hosts.get(host)
      if (exact) {
        return exact
      }
      // A Host header carries the port whenever the server does not listen on the
      // scheme's default one, and the constraint names a hostname, so a request to
      // `example.com:8080` has to reach a `example.com` constraint. An exact match
      // above still wins, which keeps a constraint that names a port working.
      const hostname = typeof host === 'string' ? stripPort(host) : host
      if (hostname !== host) {
        const portless = hosts.get(hostname)
        if (portless) {
          return portless
        }
      }
      if (regexHosts.length === 0) return undefined
      if (regexCache.has(host)) return regexCache.get(host)
      for (const regex of regexHosts) {
        if (regex.host.test(host) || (hostname !== host && regex.host.test(hostname))) {
          cacheRegexResult(host, regex.value)
          return regex.value
        }
      }
      cacheRegexResult(host, undefined)
    },
    set: (host, value) => {
      if (host instanceof RegExp) {
        const safeRegex = new RegExp(host.source, host.flags.replace(/[gyi]/g, '') + 'i')
        regexHosts.push({ host: safeRegex, value })
        regexCache.clear()
      } else {
        hosts.set(host.toLowerCase(), value)
      }
    }
  }
}

// `example.com:8080`, `127.0.0.1:8080` and `[::1]:8080` are host plus port.
// Anything else (a bare IPv6 address, a non-numeric suffix) is left alone.
function stripPort (host) {
  const colon = host.lastIndexOf(':')
  if (colon === -1 || !/^\d+$/.test(host.slice(colon + 1))) {
    return host
  }
  const hostname = host.slice(0, colon)
  if (hostname.includes(':') && !hostname.endsWith(']')) {
    return host
  }
  return hostname
}

module.exports = {
  name: 'host',
  mustMatchWhenDerived: false,
  storage: HostStorage,
  validate (value) {
    assert(typeof value === 'string' || Object.prototype.toString.call(value) === '[object RegExp]', 'Host should be a string or a RegExp')
  }
}
