/** @file 技術・スキル表の列幅の既定値、最小幅、保存データの互換性を定義する。 */
import type { SkillColumnWidths } from '../types/documents'

export const defaultSkillColumnWidths: SkillColumnWidths = [15, 15, 10, 60]
const originalMinSkillColumnWidth = 8
// A4の本文幅で「対応できる内容」7文字と左右6pxずつのセル余白を1行に収める。
export const minSkillColumnWidths: SkillColumnWidths = [8, 8, 8, 16]

/** 従来の最小幅で保存された書類も読み込めるように、保存形式を検証する。 */
export function isSkillColumnWidths(value: unknown): value is SkillColumnWidths {
  return (
    Array.isArray(value) &&
    value.length === defaultSkillColumnWidths.length &&
    value.every((width) => Number.isInteger(width) && width >= originalMinSkillColumnWidth) &&
    value.reduce((total, width) => total + width, 0) === 100
  )
}

/** 古い設定で最終列が狭い場合は、先頭3列で最も広い列から必要な幅を補う。 */
export function getSkillColumnWidths(widths: SkillColumnWidths = defaultSkillColumnWidths): SkillColumnWidths {
  const descriptionMin = minSkillColumnWidths[3]
  if (widths[3] >= descriptionMin) return widths

  const widestOtherColumn = widths.indexOf(Math.max(widths[0], widths[1], widths[2]))
  const adjusted: SkillColumnWidths = [...widths]
  adjusted[widestOtherColumn] -= descriptionMin - widths[3]
  adjusted[3] = descriptionMin
  return adjusted
}
