import type { FileViewerKind, FileViewerMeta } from '../types'
import { baseNameOf, extensionOf } from './format'

type FormatTuple = [kind: FileViewerKind, label: string, exts: string, mimes?: string]

const MS_OOXML = 'application/vnd.openxmlformats-officedocument.'
const MS_MACRO = 'application/vnd.ms-'
const ODF_MIME = 'application/vnd.oasis.opendocument.'

const FORMAT_SPECS: FormatTuple[] = [
  [
    'image',
    'Image',
    'png jpg jpeg jfif pjpeg gif webp avif bmp ico svg apng',
    'image/png image/jpeg image/gif image/webp image/avif image/bmp image/x-icon image/vnd.microsoft.icon image/svg+xml image/apng',
  ],
  [
    'video',
    'Video',
    'mp4 m4v webm ogv mov 3gp',
    'video/mp4 video/webm video/ogg video/quicktime video/3gpp',
  ],
  [
    'audio',
    'Audio',
    'mp3 wav ogg oga m4a aac flac opus weba',
    'audio/mpeg audio/wav audio/x-wav audio/ogg audio/mp4 audio/aac audio/flac audio/opus audio/webm',
  ],
  ['pdf', 'PDF', 'pdf', 'application/pdf application/x-pdf'],
  [
    'document',
    'Word',
    'docx docm dotx dotm odt',
    `${MS_OOXML}wordprocessingml.document ${MS_MACRO}word.document.macroenabled.12 ${MS_OOXML}wordprocessingml.template ${MS_MACRO}word.template.macroenabled.12 ${ODF_MIME}text`,
  ],
  [
    'spreadsheet',
    'Excel',
    'xlsx xlsm xltx xltm ods',
    `${MS_OOXML}spreadsheetml.sheet ${MS_MACRO}excel.sheet.macroenabled.12 ${MS_OOXML}spreadsheetml.template ${MS_MACRO}excel.template.macroenabled.12 ${ODF_MIME}spreadsheet`,
  ],
  [
    'presentation',
    'PowerPoint',
    'pptx pptm ppsx ppsm potx potm odp',
    `${MS_OOXML}presentationml.presentation ${MS_MACRO}powerpoint.presentation.macroenabled.12 ${MS_OOXML}presentationml.slideshow ${MS_MACRO}powerpoint.slideshow.macroenabled.12 ${MS_OOXML}presentationml.template ${MS_MACRO}powerpoint.template.macroenabled.12 ${ODF_MIME}presentation`,
  ],
  ['document', 'Rich Text', 'rtf', 'application/rtf text/rtf'],
  ['markdown', 'Markdown', 'md markdown mdx mkd mkdn mdown', 'text/markdown text/x-markdown'],
  [
    'json',
    'JSON',
    'json jsonc json5 geojson topojson har webmanifest ipynb map',
    'application/json text/json application/manifest+json application/geo+json',
  ],
  [
    'xml',
    'XML',
    'xml xsl xslt xsd rss atom plist fb2 csproj vbproj fsproj props targets resx storyboard xib config',
    'application/xml text/xml',
  ],
  ['html', 'HTML', 'html htm xhtml', 'text/html application/xhtml+xml'],
  ['csv', 'CSV', 'csv tsv', 'text/csv text/tab-separated-values'],
  ['subtitle', 'Subtitles', 'srt vtt ass ssa lrc', 'text/vtt application/x-subrip'],
  [
    'archive',
    'Archive',
    'zip jar war ear apk xpi crx tar gz tgz',
    'application/zip application/x-zip-compressed application/java-archive application/x-tar application/gzip application/x-gzip application/vnd.android.package-archive',
  ],
  ['epub', 'EPUB', 'epub', 'application/epub+zip'],
  [
    'font',
    'Font',
    'ttf otf woff woff2',
    'font/ttf font/otf font/woff font/woff2 application/font-woff',
  ],
  [
    'code',
    'Code',
    'js mjs cjs jsx ts mts cts tsx vue svelte astro css less scss sass styl py pyw java kt kts scala groovy gradle c h cc cpp cxx hpp hh hxx cs fs fsx go rs swift m mm php phtml rb erb rake pl pm lua r dart ex exs erl hrl clj cljs cljc edn hs lhs ml mli zig nim jl sol vb vbs bat cmd ps1 psm1 sh bash zsh fish ksh awk sed sql graphql gql prisma proto thrift tpl hbs handlebars ejs pug jade haml twig liquid mustache coffee diff patch toml yaml yml tf tfvars hcl nginx ini cfg conf properties env cmake lock',
    'application/javascript text/javascript application/typescript text/x-python text/x-java text/x-c text/x-c++ text/x-go text/x-rust text/x-php text/x-ruby text/x-shellscript text/x-sql text/yaml application/yaml text/x-toml',
  ],
  [
    'text',
    'Text',
    'txt log text nfo eml ics vcf readme',
    'text/plain message/rfc822 text/calendar text/vcard',
  ],
  ['unsupported', 'Word 97-2003', 'doc dot'],
  ['unsupported', 'Excel 97-2003', 'xls xlsb xlt'],
  ['unsupported', 'PowerPoint 97-2003', 'ppt pps pot'],
  ['unsupported', 'Archive', 'rar 7z bz2 xz zst lz lzma cab iso'],
  ['unsupported', 'E-book', 'mobi azw azw3 djvu'],
  ['unsupported', 'Design file', 'psd ai sketch fig xd indd ep'],
  ['unsupported', 'CAD drawing', 'dwg dxf dgn step stp iges igs'],
  ['unsupported', 'Image', 'tif tiff heic heif raw cr2 nef arw dng'],
  ['unsupported', 'Font', 'eot'],
]

const SPECIAL_FILES: Record<string, [FileViewerKind, string]> = {
  dockerfile: ['code', 'Dockerfile'],
  makefile: ['code', 'Makefile'],
  cmakelists: ['code', 'CMake'],
  gemfile: ['code', 'Ruby'],
  rakefile: ['code', 'Ruby'],
  procfile: ['text', 'Text'],
  license: ['text', 'Text'],
  notice: ['text', 'Text'],
  authors: ['text', 'Text'],
  changelog: ['text', 'Text'],
  '.gitignore': ['code', 'Git config'],
  '.gitattributes': ['code', 'Git config'],
  '.editorconfig': ['code', 'EditorConfig'],
  '.npmrc': ['code', 'Config'],
  '.yarnrc': ['code', 'Config'],
  '.prettierrc': ['json', 'JSON'],
  '.eslintrc': ['json', 'JSON'],
  '.babelrc': ['json', 'JSON'],
  '.env': ['code', 'Config'],
  '.env.local': ['code', 'Config'],
  '.htaccess': ['code', 'Config'],
}

const MIME_GROUPS: Array<[string, string]> = [
  ['image/png', 'png'],
  ['image/jpeg', 'jpg jpeg jfif pjpeg'],
  ['image/gif', 'gif'],
  ['image/webp', 'webp'],
  ['image/avif', 'avif'],
  ['image/bmp', 'bmp'],
  ['image/x-icon', 'ico'],
  ['image/svg+xml', 'svg'],
  ['image/apng', 'apng'],
  ['video/mp4', 'mp4 m4v'],
  ['video/webm', 'webm'],
  ['video/ogg', 'ogv'],
  ['video/quicktime', 'mov'],
  ['video/x-matroska', 'mkv'],
  ['video/x-msvideo', 'avi'],
  ['video/x-ms-wmv', 'wmv'],
  ['video/x-flv', 'flv'],
  ['video/mpeg', 'mpg mpeg'],
  ['video/3gpp', '3gp'],
  ['audio/mpeg', 'mp3'],
  ['audio/wav', 'wav'],
  ['audio/ogg', 'ogg oga'],
  ['audio/mp4', 'm4a'],
  ['audio/aac', 'aac'],
  ['audio/flac', 'flac'],
  ['audio/opus', 'opus'],
  ['audio/webm', 'weba'],
  ['audio/midi', 'mid midi'],
  ['audio/x-ms-wma', 'wma'],
  ['audio/amr', 'amr'],
  ['audio/aiff', 'aiff aif'],
  ['application/pdf', 'pdf'],
  [`${MS_OOXML}wordprocessingml.document`, 'docx'],
  [`${MS_MACRO}word.document.macroenabled.12`, 'docm'],
  [`${MS_OOXML}wordprocessingml.template`, 'dotx'],
  [`${MS_MACRO}word.template.macroenabled.12`, 'dotm'],
  [`${ODF_MIME}text`, 'odt'],
  ['application/rtf', 'rtf'],
  [`${MS_OOXML}spreadsheetml.sheet`, 'xlsx'],
  [`${MS_MACRO}excel.sheet.macroenabled.12`, 'xlsm'],
  [`${MS_OOXML}spreadsheetml.template`, 'xltx'],
  [`${MS_MACRO}excel.template.macroenabled.12`, 'xltm'],
  [`${ODF_MIME}spreadsheet`, 'ods'],
  [`${MS_OOXML}presentationml.presentation`, 'pptx'],
  [`${MS_MACRO}powerpoint.presentation.macroenabled.12`, 'pptm'],
  [`${MS_OOXML}presentationml.slideshow`, 'ppsx'],
  [`${MS_MACRO}powerpoint.slideshow.macroenabled.12`, 'ppsm'],
  [`${MS_OOXML}presentationml.template`, 'potx'],
  [`${MS_MACRO}powerpoint.template.macroenabled.12`, 'potm'],
  [`${ODF_MIME}presentation`, 'odp'],
  ['text/markdown', 'md markdown mdx'],
  ['application/json', 'json jsonc json5'],
  ['application/geo+json', 'geojson'],
  ['application/manifest+json', 'webmanifest'],
  ['application/xml', 'xml xsl xslt xsd'],
  ['application/gzip', 'svgz gz tgz'],
  ['text/html', 'html htm'],
  ['application/xhtml+xml', 'xhtml'],
  ['text/csv', 'csv'],
  ['text/tab-separated-values', 'tsv'],
  ['application/x-subrip', 'srt'],
  ['text/vtt', 'vtt'],
  ['application/zip', 'zip'],
  ['application/java-archive', 'jar'],
  ['application/epub+zip', 'epub'],
  ['application/x-tar', 'tar'],
  ['font/ttf', 'ttf'],
  ['font/otf', 'otf'],
  ['font/woff', 'woff'],
  ['font/woff2', 'woff2'],
  ['text/plain', 'txt log'],
]

const extensionMap = new Map<string, { kind: FileViewerKind; label: string }>()
const extensionMimeMap = new Map<string, string>()
const mimeKindMap = new Map<string, { kind: FileViewerKind; label: string }>()
const kindMimeDefaults = new Map<FileViewerKind, string>()

for (const [mime, exts] of MIME_GROUPS) {
  for (const ext of exts.split(' ')) extensionMimeMap.set(ext, mime)
}

/** Public catalog of supported extensions, grouped by kind. */
export const fileViewerFormatCatalog = FORMAT_SPECS.map(([kind, label, exts, mimes]) => {
  const extensions = exts.split(' ')
  const mimeList = mimes ? mimes.split(' ') : []
  const info = { kind, label }

  for (const ext of extensions) {
    if (!extensionMap.has(ext)) extensionMap.set(ext, info)
  }
  for (const mime of mimeList) {
    if (!mimeKindMap.has(mime)) mimeKindMap.set(mime, info)
    for (const ext of extensions) {
      if (!extensionMimeMap.has(ext)) extensionMimeMap.set(ext, mime)
    }
  }
  if (mimeList[0] && !kindMimeDefaults.has(kind)) {
    kindMimeDefaults.set(kind, mimeList[0])
  }

  return { kind, label, extensions, mimes: mimeList }
})

// Formats whose MIME type is more precise than the extension.
const AMBIGUOUS_EXTENSIONS = new Set(['ogg', 'ts', 'm', 'r', 'pl'])

function kindFromMime(mime: string): { kind: FileViewerKind; label: string } | undefined {
  const normalized = mime.split(';', 1)[0]?.trim().toLowerCase() ?? ''
  const exact = mimeKindMap.get(normalized)
  if (exact) return exact

  if (normalized.startsWith('image/')) return { kind: 'image', label: 'Image' }
  if (normalized.startsWith('video/')) return { kind: 'video', label: 'Video' }
  if (normalized.startsWith('audio/')) return { kind: 'audio', label: 'Audio' }
  if (normalized.startsWith('font/')) return { kind: 'font', label: 'Font' }
  if (normalized === 'application/vnd.apple.mpegurl') return { kind: 'video', label: 'Video' }
  if (normalized.startsWith('text/')) return { kind: 'text', label: 'Text' }
  if (normalized.endsWith('+json')) return { kind: 'json', label: 'JSON' }
  if (normalized.endsWith('+xml')) return { kind: 'xml', label: 'XML' }
  return undefined
}

export interface DetectedFormat {
  name: string
  extension: string
  mime: string
  kind: FileViewerKind
  label: string
  supported: boolean
}

function specialFilename(base: string): { kind: FileViewerKind; label: string } | undefined {
  const hit = SPECIAL_FILES[base] ?? SPECIAL_FILES[base.replace(/^\./, '')]
  return hit ? { kind: hit[0], label: hit[1] } : undefined
}

export function detectFormat(name: string, mime?: string): DetectedFormat {
  const safeName = (name || 'file').trim() || 'file'
  const base = baseNameOf(safeName).toLowerCase()
  const extension = extensionOf(safeName)
  const normalizedMime = (mime ?? '').split(';', 1)[0]?.trim().toLowerCase() ?? ''

  let info = specialFilename(base) ?? extensionMap.get(extension)
  if (!info && normalizedMime) info = kindFromMime(normalizedMime)

  if (info && extension && AMBIGUOUS_EXTENSIONS.has(extension) && normalizedMime) {
    const fromMime = kindFromMime(normalizedMime)
    // Generic text MIME must not turn `.ts` / `.m` source files into plain text.
    if (fromMime && fromMime.kind !== 'text' && fromMime.kind !== info.kind) {
      info = fromMime
    }
  }

  const resolvedMime =
    normalizedMime ||
    extensionMimeMap.get(extension) ||
    (info ? kindMimeDefaults.get(info.kind) : undefined) ||
    'application/octet-stream'
  const kind = info?.kind ?? 'unsupported'

  return {
    name: safeName,
    extension,
    mime: resolvedMime,
    kind,
    label: info?.label ?? (extension ? extension.toUpperCase() : 'File'),
    supported: kind !== 'unsupported',
  }
}

export function toFileViewerMeta(
  name: string,
  mime: string | undefined,
  size: number | undefined,
): FileViewerMeta {
  const detected = detectFormat(name, mime)
  return {
    name: detected.name,
    extension: detected.extension,
    mime: mime?.trim() || detected.mime,
    size,
    kind: detected.kind,
    label: detected.label,
    supported: detected.supported,
  }
}

export function detectFileViewerKind(name: string, mime?: string): FileViewerKind {
  return detectFormat(name, mime).kind
}

export function detectMimeType(name: string): string | undefined {
  return extensionMimeMap.get(extensionOf(name))
}
