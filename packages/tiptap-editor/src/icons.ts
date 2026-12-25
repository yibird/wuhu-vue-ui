export type ToolbarIconName =
  | 'undo'
  | 'redo'
  | 'bold'
  | 'italic'
  | 'underline'
  | 'strike'
  | 'code'
  | 'heading1'
  | 'heading2'
  | 'heading3'
  | 'blockquote'
  | 'font'
  | 'bullet-list'
  | 'ordered-list'
  | 'task-list'
  | 'code-block'
  | 'link'
  | 'image'
  | 'table'
  | 'highlight'
  | 'horizontal-rule'
  | 'emoji'
  | 'indent'
  | 'outdent'
  | 'align-left'
  | 'align-center'
  | 'align-right'
  | 'align-justify'
  | 'fullscreen'
  | 'fullscreen-exit'
  | 'preview'
  | 'clear-formatting'
  | 'format-painter'
  | 'video'
  | 'attachment'
  | 'print'
  | 'chevron-down'
  | 'check'
  | 'row-before'
  | 'row-after'
  | 'row-delete'
  | 'col-before'
  | 'col-after'
  | 'col-delete'
  | 'merge-cells'
  | 'split-cell'
  | 'header-row'
  | 'header-col'
  | 'trash'
  | 'unlink'

export const TOOLBAR_ICON_PATHS: Record<ToolbarIconName, string[]> = {
  undo: ['M9 14 4 9l5-5', 'M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11'],
  redo: ['m15 14 5-5-5-5', 'M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13'],
  bold: ['M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8'],
  italic: ['M19 4h-9', 'M14 20H5', 'M15 4 9 20'],
  underline: ['M6 4v6a6 6 0 0 0 12 0V4', 'M4 20h16'],
  strike: ['M16 4H9a3 3 0 0 0-2.83 4', 'M14 12a4 4 0 0 1 0 8H6', 'M4 12h16'],
  code: ['m16 18 6-6-6-6', 'm8 6-6 6 6 6'],
  heading1: ['M4 12h8', 'M4 18V6', 'M12 18V6', 'm17 12 3-2v8'],
  heading2: ['M4 12h8', 'M4 18V6', 'M12 18V6', 'M21 18h-4c0-4 4-3 4-6 0-1.5-2-2.5-4-1'],
  heading3: [
    'M4 12h8',
    'M4 18V6',
    'M12 18V6',
    'M17.5 10.5c1.7-1 3.5 0 3.5 1.5a2 2 0 0 1-2 2',
    'M17 17.5c2 1.5 4 .3 4-1.5a2 2 0 0 0-2-2',
  ],
  blockquote: ['M17 5H3', 'M21 12H8', 'M21 18H8', 'M3 12v6'],
  font: ['M4 7V4h16v3', 'M9 20h6', 'M12 4v16'],
  'bullet-list': ['M3 12h.01', 'M3 18h.01', 'M3 6h.01', 'M8 12h13', 'M8 18h13', 'M8 6h13'],
  'ordered-list': [
    'M10 12h11',
    'M10 18h11',
    'M10 6h11',
    'M4 10h2',
    'M4 6h1v4',
    'M6 18H4c0-1 2-2 2-3s-1-1.5-2-1',
  ],
  'task-list': ['m3 17 2 2 4-4', 'm3 7 2 2 4-4', 'M13 6h8', 'M13 12h8', 'M13 18h8'],
  'code-block': [
    'M10 9.5 8 12l2 2.5',
    'm14 9.5 2 2.5-2 2.5',
    'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z',
  ],
  link: [
    'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71',
    'M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71',
  ],
  image: [
    'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z',
    'M9 7a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
    'm21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21',
  ],
  table: [
    'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z',
    'M3 9h18',
    'M3 15h18',
    'M12 3v18',
  ],
  highlight: ['m9 11-6 6v3h9l3-3', 'm22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4'],
  'horizontal-rule': ['M5 12h14'],
  emoji: [
    'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
    'M8.5 14a4 4 0 0 0 7 0',
    'M9 9h.01',
    'M15 9h.01',
  ],
  indent: ['M21 12H11', 'M21 18H11', 'M21 6H11', 'm3 8 4 4-4 4'],
  outdent: ['M21 12H11', 'M21 18H11', 'M21 6H11', 'm7 8-4 4 4 4'],
  'align-left': ['M21 6H3', 'M15 12H3', 'M17 18H3'],
  'align-center': ['M21 6H3', 'M17 12H7', 'M19 18H5'],
  'align-right': ['M21 6H3', 'M21 12H9', 'M21 18H7'],
  'align-justify': ['M21 6H3', 'M21 12H3', 'M21 18H3'],
  fullscreen: [
    'M8 3H5a2 2 0 0 0-2 2v3',
    'M21 8V5a2 2 0 0 0-2-2h-3',
    'M3 16v3a2 2 0 0 0 2 2h3',
    'M16 21h3a2 2 0 0 0 2-2v-3',
  ],
  'fullscreen-exit': [
    'M8 3v3a2 2 0 0 1-2 2H3',
    'M21 8h-3a2 2 0 0 1-2-2V3',
    'M3 16h3a2 2 0 0 1 2 2v3',
    'M16 21v-3a2 2 0 0 1 2-2h3',
  ],
  preview: [
    'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z',
    'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  ],
  'clear-formatting': ['M4 7V4h16v3', 'M5 20h6', 'M13 4 8 20', 'm15 15 6 6', 'm21 15-6 6'],
  'format-painter': ['m14 3 7 7-9 9H5v-7l9-9Z', 'm12 5 7 7', 'M3 21h18'],
  video: [
    'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z',
    'm10 9 5 3-5 3V9z',
  ],
  attachment: [
    'm21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48',
  ],
  print: [
    'M6 9V2h12v7',
    'M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2',
    'M6 14h12v8H6z',
  ],
  'chevron-down': ['m6 9 6 6 6-6'],
  check: ['M5 13l4 4L19 7'],
  'row-before': [
    'M4 15h16a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1z',
    'M12 4v7',
    'M8.5 7.5h7',
  ],
  'row-after': [
    'M4 3h16a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z',
    'M12 13v7',
    'M8.5 16.5h7',
  ],
  'row-delete': [
    'M4 8h16a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z',
    'M9.5 10.5l5 5',
    'M14.5 10.5l-5 5',
  ],
  'col-before': [
    'M15 4v16a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1z',
    'M4 12h7',
    'M7.5 8.5v7',
  ],
  'col-after': [
    'M3 4v16a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1z',
    'M13 12h7',
    'M16.5 8.5v7',
  ],
  'col-delete': [
    'M8 4v16a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1z',
    'M10.5 9.5l5 5',
    'M15.5 9.5l-5 5',
  ],
  'merge-cells': ['M4 4h16v16H4z', 'M4 12h4m8 0h4', 'm9 9 3 3-3 3', 'm15 9-3 3 3 3'],
  'split-cell': ['M4 4h16v16H4z', 'M12 4v16', 'm8 9-3 3 3 3', 'm16 9 3 3-3 3'],
  'header-row': ['M4 4h16v16H4z', 'M4 10h16', 'M4 7h16'],
  'header-col': ['M4 4h16v16H4z', 'M10 4v16', 'M7 4v16'],
  trash: [
    'M3 6h18',
    'M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2',
    'M6 6l1 14a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-14',
    'M10 11v6',
    'M14 11v6',
  ],
  unlink: [
    'm18.84 12.25 1.72-1.71a5 5 0 0 0-7.07-7.07l-1.72 1.71',
    'm5.17 11.75-1.71 1.71a5 5 0 0 0 7.07 7.07l1.71-1.71',
    'M8 2v3',
    'M2 8h3',
    'M16 19v3',
    'M19 16h3',
  ],
}
