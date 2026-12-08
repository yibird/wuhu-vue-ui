interface MonacoWorkerEnvironment {
  getWorker: (moduleId: string, label: string) => Worker
}

if (typeof self !== 'undefined') {
  ;(self as unknown as { MonacoEnvironment?: MonacoWorkerEnvironment }).MonacoEnvironment = {
    getWorker(_moduleId, label) {
      if (label === 'json') {
        return new Worker(new URL('monaco-editor/language/json/json.worker.js', import.meta.url), {
          type: 'module',
        })
      }
      if (label === 'typescript' || label === 'javascript') {
        return new Worker(
          new URL('monaco-editor/language/typescript/ts.worker.js', import.meta.url),
          { type: 'module' },
        )
      }
      return new Worker(new URL('monaco-editor/editor/editor.worker.js', import.meta.url), {
        type: 'module',
      })
    },
  }
}
