module.exports = function vueDemoBaseLoader(source) {
  const options = typeof this.getOptions === 'function' ? this.getOptions() : {}
  const base = typeof options.base === 'string' ? options.base : '/'
  if (!base || base === '/') return source
  return source.replace(/(['"`])\/samples\//g, `$1${base}samples/`)
}
