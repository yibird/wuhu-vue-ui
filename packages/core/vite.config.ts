import { createLibraryConfig } from '../../scripts/vite.library'

export default createLibraryConfig(import.meta.dirname, {
  preservePureAnnotations: true,
})
