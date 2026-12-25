import type { Editor } from '@tiptap/core'

export interface TableCellHit {
  table: HTMLTableElement
  cell: HTMLTableCellElement
  rowIndex: number
  colIndex: number
  rowCount: number
  colCount: number
}

export interface GridEntry {
  cell: HTMLTableCellElement
  rowIndex: number
  colIndex: number
  rowSpan: number
  colSpan: number
}

export interface TableGrid {
  matrix: (HTMLTableCellElement | null)[][]
  entries: GridEntry[]
  rowCount: number
  colCount: number
}

/**
 * Builds a visual matrix mapping every `(row, col)` coordinate of a table to
 * its DOM cell element while accounting for `rowSpan` and `colSpan`.
 */
export function buildTableGrid(table: HTMLTableElement): TableGrid {
  const rows = Array.from(table.rows)
  const matrix: (HTMLTableCellElement | null)[][] = rows.map(() => [])
  const entries: GridEntry[] = []
  let colCount = 0

  for (let r = 0; r < rows.length; r += 1) {
    let c = 0
    const cells = Array.from(rows[r]!.cells)
    for (const cell of cells) {
      while (matrix[r]![c]) c += 1
      const rowSpan = Math.max(1, cell.rowSpan || 1)
      const colSpan = Math.max(1, cell.colSpan || 1)
      entries.push({ cell, rowIndex: r, colIndex: c, rowSpan, colSpan })
      for (let dr = 0; dr < rowSpan; dr += 1) {
        const targetRow = matrix[r + dr]
        if (!targetRow) continue
        for (let dc = 0; dc < colSpan; dc += 1) {
          targetRow[c + dc] = cell
        }
      }
      c += colSpan
      if (c > colCount) colCount = c
    }
  }

  return { matrix, entries, rowCount: rows.length, colCount }
}

/** Finds the enclosing table cell inside `editorDom` for a DOM element. */
export function findTableCellHit(
  target: Element | null,
  editorDom: HTMLElement,
): TableCellHit | null {
  if (!target || !editorDom.contains(target)) return null
  const cell = target.closest('td, th')
  if (!(cell instanceof HTMLTableCellElement) || !editorDom.contains(cell)) return null
  const table = cell.closest('table')
  if (!(table instanceof HTMLTableElement) || !editorDom.contains(table)) return null

  const { entries, rowCount, colCount } = buildTableGrid(table)
  const hit = entries.find((entry) => entry.cell === cell)
  if (!hit) return null

  return {
    table,
    cell,
    rowIndex: hit.rowIndex,
    colIndex: hit.colIndex,
    rowCount,
    colCount,
  }
}

/** Returns the bounding box spanning a visual row or column in viewport coords. */
export function getTableSliceRect(
  table: HTMLTableElement,
  kind: 'row' | 'col',
  index: number,
  prebuiltGrid?: TableGrid,
): DOMRect | null {
  const { matrix } = prebuiltGrid ?? buildTableGrid(table)
  const cells = new Set<HTMLTableCellElement>()

  if (kind === 'row') {
    const row = matrix[index]
    if (!row) return null
    for (const cell of row) {
      if (cell) cells.add(cell)
    }
  } else {
    for (const row of matrix) {
      const cell = row[index]
      if (cell) cells.add(cell)
    }
  }

  if (cells.size === 0) return null

  let left = Infinity
  let top = Infinity
  let right = -Infinity
  let bottom = -Infinity
  for (const cell of cells) {
    const rect = cell.getBoundingClientRect()
    if (rect.left < left) left = rect.left
    if (rect.top < top) top = rect.top
    if (rect.right > right) right = rect.right
    if (rect.bottom > bottom) bottom = rect.bottom
  }

  return new DOMRect(left, top, Math.max(0, right - left), Math.max(0, bottom - top))
}

/** Resolves the ProseMirror document position of a table cell node. */
function findCellNodePos(editor: Editor, cell: HTMLTableCellElement): number | null {
  if (editor.isDestroyed) return null
  try {
    const rawPos = editor.view.posAtDOM(cell, 0)
    const $pos = editor.state.doc.resolve(rawPos)
    for (let depth = $pos.depth; depth >= 0; depth -= 1) {
      const name = $pos.node(depth).type.name
      if (name === 'tableCell' || name === 'tableHeader') {
        return $pos.before(depth)
      }
    }
    const after = $pos.nodeAfter
    if (after && (after.type.name === 'tableCell' || after.type.name === 'tableHeader')) {
      return $pos.pos
    }
  } catch {
    return null
  }
  return null
}

/** Resolves the ProseMirror document position of a table node. */
function findTableNodePos(editor: Editor, table: HTMLTableElement): number | null {
  if (editor.isDestroyed) return null
  try {
    const rawPos = editor.view.posAtDOM(table, 0)
    const $pos = editor.state.doc.resolve(rawPos)
    for (let depth = $pos.depth; depth >= 0; depth -= 1) {
      if ($pos.node(depth).type.name === 'table') {
        return $pos.before(depth)
      }
    }
  } catch {
    return null
  }
  return null
}

/** Collects unique DOM cells for the given visual row or column index. */
export function getTableSliceCells(
  table: HTMLTableElement,
  kind: 'row' | 'col',
  index: number,
): HTMLTableCellElement[] {
  const { matrix } = buildTableGrid(table)
  const seen = new Set<HTMLTableCellElement>()
  const result: HTMLTableCellElement[] = []

  if (kind === 'row') {
    const row = matrix[index] ?? []
    for (const cell of row) {
      if (cell && !seen.has(cell)) {
        seen.add(cell)
        result.push(cell)
      }
    }
  } else {
    for (const row of matrix) {
      const cell = row[index]
      if (cell && !seen.has(cell)) {
        seen.add(cell)
        result.push(cell)
      }
    }
  }

  return result
}

/** Selects every cell in the specified visual row or column. */
export function selectTableSlice(
  editor: Editor,
  table: HTMLTableElement,
  kind: 'row' | 'col',
  index: number,
): boolean {
  const cells = getTableSliceCells(table, kind, index)
  if (cells.length === 0) return false

  const anchorCell = findCellNodePos(editor, cells[0]!)
  const headCell = findCellNodePos(editor, cells[cells.length - 1]!)
  if (anchorCell === null || headCell === null) return false

  return editor.commands.setCellSelection({ anchorCell, headCell })
}

/** Clears text content of every unique cell in a row or column in one undo step. */
export function clearTableSliceContents(
  editor: Editor,
  table: HTMLTableElement,
  kind: 'row' | 'col',
  index: number,
): boolean {
  const cells = getTableSliceCells(table, kind, index)
  if (cells.length === 0) return false

  const positions: number[] = []
  const seen = new Set<number>()
  for (const cell of cells) {
    const pos = findCellNodePos(editor, cell)
    if (pos !== null && !seen.has(pos)) {
      seen.add(pos)
      positions.push(pos)
    }
  }
  if (positions.length === 0) return false

  positions.sort((a, b) => b - a)
  const { state } = editor
  const tr = state.tr
  const paragraphType = state.schema.nodes.paragraph

  for (const pos of positions) {
    const cellNode = tr.doc.nodeAt(pos)
    if (!cellNode) continue
    const emptyNode = paragraphType?.createAndFill()
    if (!emptyNode) continue
    tr.replaceWith(pos + 1, pos + cellNode.nodeSize - 1, emptyNode)
  }

  if (!tr.docChanged) return false
  editor.view.dispatch(tr)
  return true
}

/** Reorders a table row to `insertIndex` (0..rowCount) when no row spans block it. */
export function moveTableRow(
  editor: Editor,
  table: HTMLTableElement,
  fromRow: number,
  insertIndex: number,
): boolean {
  const tablePos = findTableNodePos(editor, table)
  if (tablePos === null) return false

  const { state } = editor
  const tableNode = state.doc.nodeAt(tablePos)
  if (!tableNode || tableNode.childCount === 0) return false

  const rows = tableNode.content.content.slice()
  if (fromRow < 0 || fromRow >= rows.length) return false

  const clampedInsert = Math.max(0, Math.min(rows.length, insertIndex))
  const targetIndex = clampedInsert > fromRow ? clampedInsert - 1 : clampedInsert
  if (targetIndex === fromRow) return false

  // Refuse to reorder tables with multi-row merged cells so spans stay valid.
  for (const row of rows) {
    for (const cell of row.content.content) {
      if (Number(cell.attrs.rowspan ?? 1) > 1) return false
    }
  }

  const [moved] = rows.splice(fromRow, 1)
  rows.splice(targetIndex, 0, moved!)

  const nextTable = tableNode.type.create(tableNode.attrs, rows, tableNode.marks)
  const tr = state.tr.replaceWith(tablePos, tablePos + tableNode.nodeSize, nextTable)
  editor.view.dispatch(tr)
  return true
}

/** Reorders a table column to `insertIndex` (0..colCount) when cells align cleanly. */
export function moveTableColumn(
  editor: Editor,
  table: HTMLTableElement,
  fromCol: number,
  insertIndex: number,
): boolean {
  const tablePos = findTableNodePos(editor, table)
  if (tablePos === null) return false

  const { state } = editor
  const tableNode = state.doc.nodeAt(tablePos)
  if (!tableNode || tableNode.childCount === 0) return false

  const rows = tableNode.content.content
  const colCount = rows[0]?.childCount ?? 0
  if (colCount === 0 || fromCol < 0 || fromCol >= colCount) return false

  const clampedInsert = Math.max(0, Math.min(colCount, insertIndex))
  const targetIndex = clampedInsert > fromCol ? clampedInsert - 1 : clampedInsert
  if (targetIndex === fromCol) return false

  // Require uniform unmerged cells across every row before reordering columns.
  for (const row of rows) {
    if (row.childCount !== colCount) return false
    for (const cell of row.content.content) {
      if (Number(cell.attrs.colspan ?? 1) > 1 || Number(cell.attrs.rowspan ?? 1) > 1) {
        return false
      }
    }
  }

  const nextRows = rows.map((row) => {
    const cells = row.content.content.slice()
    const [moved] = cells.splice(fromCol, 1)
    cells.splice(targetIndex, 0, moved!)
    return row.type.create(row.attrs, cells, row.marks)
  })

  const nextTable = tableNode.type.create(tableNode.attrs, nextRows, tableNode.marks)
  const tr = state.tr.replaceWith(tablePos, tablePos + tableNode.nodeSize, nextTable)
  editor.view.dispatch(tr)
  return true
}

/** Computes visual row/column boundary positions for drag drop indicators. */
export function getTableBoundaries(
  table: HTMLTableElement,
  kind: 'row' | 'col',
): { index: number; pos: number }[] {
  const grid = buildTableGrid(table)
  const count = kind === 'row' ? grid.rowCount : grid.colCount
  const result: { index: number; pos: number }[] = []

  for (let i = 0; i < count; i += 1) {
    const rect = getTableSliceRect(table, kind, i, grid)
    if (!rect) continue
    if (i === 0) {
      result.push({ index: 0, pos: kind === 'row' ? rect.top : rect.left })
    }
    result.push({ index: i + 1, pos: kind === 'row' ? rect.bottom : rect.right })
  }

  return result
}

/** Checks whether the editor's table currently holds any merged cell spans. */
export function canReorderTableSlice(table: HTMLTableElement, kind: 'row' | 'col'): boolean {
  const { entries, rowCount, colCount } = buildTableGrid(table)
  if (kind === 'row') {
    if (rowCount <= 1) return false
    return entries.every((entry) => entry.rowSpan === 1)
  }
  if (colCount <= 1) return false
  return entries.every((entry) => entry.rowSpan === 1 && entry.colSpan === 1)
}
