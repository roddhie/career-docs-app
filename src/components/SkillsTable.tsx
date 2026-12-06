import { useRef } from 'react'
import type { PointerEvent } from 'react'
import type { SkillColumnWidths, SkillEntry } from '../types/documents'
import { defaultSkillColumnWidths, minSkillColumnWidth } from '../utils/skillColumnWidths'
import RowActionButton from './RowActionButton'
import { DocumentMultilineField } from './molecules/DocumentMultilineField'
import { EditableTable } from './molecules/EditableTable'
import { RowMoveButtons } from './molecules/RowMoveButtons'
import './SkillsTable.css'

const fields = [
  { key: 'category', label: '分類' },
  { key: 'technology', label: '技術' },
  { key: 'experience', label: '経験' },
  { key: 'description', label: '対応できる内容' },
] as const

type Editing = {
  onChange: (id: string, patch: Partial<SkillEntry>) => void
  onMove: (id: string, direction: -1 | 1) => void
  onRemove: (id: string) => void
  onAdd: (afterId?: string) => void
}

type ColumnDrag = {
  pointerId: number
  startX: number
  fieldsWidth: number
  startWidths: SkillColumnWidths
  width: number
}

export default function SkillsTable({ skills, columnWidths = defaultSkillColumnWidths, editing, onColumnWidthsChange }: {
  skills: SkillEntry[]
  columnWidths?: SkillColumnWidths
  editing?: Editing
  onColumnWidthsChange?: (widths: SkillColumnWidths) => void
}) {
  const drag = useRef<ColumnDrag | null>(null)

  function startResize(event: PointerEvent<HTMLButtonElement>, column: number) {
    if (event.button !== 0 || drag.current || event.currentTarget.matches(':disabled')) return

    const cells = event.currentTarget.closest('tr')?.cells
    if (!cells) return
    const actionColumns = editing ? 1 : 0
    const fieldsWidth = cells[cells.length - 1 - actionColumns].getBoundingClientRect().right -
      cells[actionColumns].getBoundingClientRect().left
    if (fieldsWidth <= 0) return

    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      fieldsWidth,
      startWidths: columnWidths,
      width: columnWidths[column],
    }
  }

  function resizeColumn(column: number, widths: SkillColumnWidths, requestedWidth: number, previousWidth: number) {
    const pairWidth = widths[column] + widths[column + 1]
    const width = Math.max(minSkillColumnWidth, Math.min(requestedWidth, pairWidth - minSkillColumnWidth))
    if (width !== previousWidth) {
      const next: SkillColumnWidths = [...widths]
      next[column] = width
      next[column + 1] = pairWidth - width
      onColumnWidthsChange?.(next)
    }
    return width
  }

  function moveResize(event: PointerEvent<HTMLButtonElement>, column: number) {
    const active = drag.current
    if (active?.pointerId !== event.pointerId) return

    const delta = Math.round((event.clientX - active.startX) * 100 / active.fieldsWidth)
    active.width = resizeColumn(column, active.startWidths, active.startWidths[column] + delta, active.width)
  }

  return (
    <EditableTable<SkillEntry>
      label="技術・スキル"
      className={editing ? 'career-skills-table skills-table-editable' : 'career-skills-table'}
      rows={skills}
      columns={fields.map(({ key, label }, index) => ({
        key,
        width: `calc(var(--skill-fields-width) * ${columnWidths[index] / 100})`,
        heading: (
          <>
            {label}
            {onColumnWidthsChange && ` ${columnWidths[index]}%`}
            {onColumnWidthsChange && index < fields.length - 1 && (
              <button
                type="button"
                className="skill-column-resize"
                role="separator"
                aria-orientation="vertical"
                aria-label={`${label}と${fields[index + 1].label}の列幅を調整`}
                aria-valuemin={minSkillColumnWidth}
                aria-valuemax={columnWidths[index] + columnWidths[index + 1] - minSkillColumnWidth}
                aria-valuenow={columnWidths[index]}
                aria-valuetext={`${columnWidths[index]}%`}
                onPointerDown={(event) => startResize(event, index)}
                onPointerMove={(event) => moveResize(event, index)}
                onLostPointerCapture={(event) => {
                  if (drag.current?.pointerId === event.pointerId) drag.current = null
                }}
                onKeyDown={(event) => {
                  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
                  event.preventDefault()
                  const width = columnWidths[index]
                  resizeColumn(index, columnWidths, width + (event.key === 'ArrowLeft' ? -1 : 1), width)
                }}
              />
            )}
          </>
        ),
        cellClassName: editing ? 'skill-input-cell' : undefined,
        render: (skill, rowIndex) => editing ? (
          <DocumentMultilineField
            value={skill[key]}
            label={`技術・スキル${rowIndex + 1}：${label}`}
            hideLabel
            onChange={(value) => editing.onChange(skill.id, { [key]: value })}
          />
        ) : skill[key],
      }))}
      actions={editing && {
        move: (skill, index) => (
          <RowMoveButtons
            rowLabel={`技術・スキル${index + 1}`}
            index={index}
            total={skills.length}
            onMove={(direction) => editing.onMove(skill.id, direction)}
          />
        ),
        edit: (skill, index) => (
          <>
            <RowActionButton action="delete" rowLabel={`技術・スキル${index + 1}`} onClick={() => editing.onRemove(skill.id)} />
            <RowActionButton action="add" rowLabel={`技術・スキル${index + 1}の下`} onClick={() => editing.onAdd(skill.id)} />
          </>
        ),
        addFirst: <RowActionButton action="add" rowLabel="技術・スキル" onClick={() => editing.onAdd()} />,
      }}
    />
  )
}
