/** @file 技術・スキル表と、同じ列幅・文字組みを使うレイアウト調整表を表示する。 */
import { useRef } from 'react'
import type { PointerEvent } from 'react'
import type { SkillColumnSample, SkillColumnWidths, SkillEntry } from '../types/documents'
import { getSkillColumnWidths, minSkillColumnWidths } from '../utils/skillColumnWidths'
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

type LayoutAdjustment = {
  sample: SkillColumnSample
  onWidthsChange: (widths: SkillColumnWidths) => void
  onSampleChange: (key: keyof SkillColumnSample, value: string) => void
}

/** 帳票用、編集用、サンプル付きの列幅調整用の表を共通の列定義で描画する。 */
export default function SkillsTable({ skills, columnWidths: savedColumnWidths, editing, layoutAdjustment }: {
  skills: SkillEntry[]
  columnWidths?: SkillColumnWidths
  editing?: Editing
  layoutAdjustment?: LayoutAdjustment
}) {
  const drag = useRef<ColumnDrag | null>(null)
  const columnWidths = getSkillColumnWidths(savedColumnWidths)

  /** 調整バー全体の幅と調整前の列幅を記録して、ドラッグを開始する。 */
  function startResize(event: PointerEvent<HTMLButtonElement>, column: number) {
    if (event.button !== 0 || drag.current || event.currentTarget.matches(':disabled')) return

    const cells = event.currentTarget.closest('tr')?.cells
    if (!cells) return
    const fieldsWidth = cells[cells.length - 1].getBoundingClientRect().right - cells[0].getBoundingClientRect().left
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

  /** 隣り合う列の合計幅と各列の最小幅を保ちながら、境界の移動を反映する。 */
  function resizeColumn(column: number, widths: SkillColumnWidths, requestedWidth: number, previousWidth: number) {
    const pairWidth = widths[column] + widths[column + 1]
    const width = Math.max(minSkillColumnWidths[column], Math.min(requestedWidth, pairWidth - minSkillColumnWidths[column + 1]))
    if (width !== previousWidth) {
      const next: SkillColumnWidths = [...widths]
      next[column] = width
      next[column + 1] = pairWidth - width
      layoutAdjustment?.onWidthsChange(next)
    }
    return width
  }

  /** ドラッグの移動量を表全体に対する割合に換算する。 */
  function moveResize(event: PointerEvent<HTMLButtonElement>, column: number) {
    const active = drag.current
    if (active?.pointerId !== event.pointerId) return

    const delta = Math.round((event.clientX - active.startX) * 100 / active.fieldsWidth)
    active.width = resizeColumn(column, active.startWidths, active.startWidths[column] + delta, active.width)
  }

  return (
    <EditableTable<SkillEntry>
      label={layoutAdjustment ? '技術・スキル表の列幅調整' : '技術・スキル'}
      className={layoutAdjustment ? 'career-skills-table skills-table-adjustment'
        : editing ? 'career-skills-table skills-table-editable' : 'career-skills-table'}
      rows={layoutAdjustment ? [{ id: 'layout-sample', ...layoutAdjustment.sample }] : skills}
      columns={fields.map(({ key, label }, index) => ({
        key,
        width: `calc(var(--skill-fields-width) * ${columnWidths[index] / 100})`,
        heading: label,
        cellClassName: editing || layoutAdjustment ? 'skill-input-cell' : undefined,
        render: (skill, rowIndex) => editing || layoutAdjustment ? (
          <>
            <DocumentMultilineField
              value={skill[key]}
              label={layoutAdjustment ? `${label}のサンプル文字` : `技術・スキル${rowIndex + 1}：${label}`}
              hideLabel
              onChange={(value) => {
                if (layoutAdjustment) layoutAdjustment.onSampleChange(key, value)
                else editing?.onChange(skill.id, { [key]: value })
              }}
            />
            {layoutAdjustment && index < fields.length - 1 && (
              <button
                type="button"
                className="skill-column-resize"
                role="separator"
                aria-orientation="vertical"
                aria-label={`${label}と${fields[index + 1].label}の列幅を調整`}
                aria-valuemin={minSkillColumnWidths[index]}
                aria-valuemax={columnWidths[index] + columnWidths[index + 1] - minSkillColumnWidths[index + 1]}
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
