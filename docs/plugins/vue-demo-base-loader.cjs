function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

module.exports = function vueDemoBaseLoader(source) {
  const options = typeof this.getOptions === 'function' ? this.getOptions() : {}
  const base = typeof options.base === 'string' ? options.base : '/'
  if (!base || base === '/') return source

  const dirs = Array.isArray(options.publicDirs) ? options.publicDirs : ['samples']
  const files = Array.isArray(options.publicFiles) ? options.publicFiles : []

  let output = source

  if (dirs.length > 0) {
    const dirPattern = dirs.map(escapeRegExp).join('|')
    const dirRe = new RegExp(`(['"\`])\\/(${dirPattern})\\/`, 'g')
    output = output.replace(dirRe, `$1${base}$2/`)
  }

  if (files.length > 0) {
    const filePattern = files.map(escapeRegExp).join('|')
    const fileRe = new RegExp(`(['"\`])\\/(${filePattern})(?=['"\`?#])`, 'g')
    output = output.replace(fileRe, `$1${base}$2`)
  }

  return output
}
