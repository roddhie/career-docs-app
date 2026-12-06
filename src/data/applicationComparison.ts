/**
 * @file 比較項目と回答の保存形式を定義し、項目や案件をIDで対応付ける。
 */
import type { DocumentCase, DocumentFileItem } from '../utils/workspaceStorage'

export type ComparisonItem = { id: string; name: string }

export type ComparisonAnswer = {
  applicationCaseId: string
  itemId: string
  value: string
}

export type ApplicationComparison = {
  schemaVersion: 1
  items: ComparisonItem[]
  answers: ComparisonAnswer[]
}

export type ComparisonCase = DocumentCase & { fileName: string }

/** 比較データが未作成のフォルダで使う初期値を返す。 */
export function emptyComparison(): ApplicationComparison {
  return { schemaVersion: 1, items: [], answers: [] }
}

/** 応募案件IDと比較項目IDを組み合わせ、セルの回答を引くキーを返す。 */
export function comparisonAnswerKey(applicationCaseId: string, itemId: string) {
  return JSON.stringify([applicationCaseId, itemId])
}

/** 案件ごとに表示する書類を一つ選び、同じ案件に複数の書類があれば更新日時が新しい方を使う。 */
export function getComparisonCases(files: readonly DocumentFileItem[]): ComparisonCase[] {
  const cases = new Map<string, ComparisonCase>()
  for (const { fileName, caseDetails } of files) {
    if (!caseDetails) continue
    const current = cases.get(caseDetails.applicationCaseId)
    if (!current || caseDetails.updatedAt > current.updatedAt) {
      cases.set(caseDetails.applicationCaseId, { ...caseDetails, fileName })
    }
  }
  return [...cases.values()]
}

/** 指定した項目を1行分移動し、IDと回答を保った新しい並びを返す。 */
export function moveComparisonItem(items: ComparisonItem[], index: number, direction: -1 | 1) {
  const nextIndex = index + direction
  if (index < 0 || index >= items.length || nextIndex < 0 || nextIndex >= items.length) return items
  const ordered = [...items]
  const [item] = ordered.splice(index, 1)
  ordered.splice(nextIndex, 0, item)
  return ordered
}

/** 一つのセルの回答を更新し、空欄に戻された場合は該当する回答を除く。 */
export function updateComparisonAnswer(
  answers: ComparisonAnswer[], applicationCaseId: string, itemId: string, value: string,
) {
  const remaining = answers.filter(/** 対象セルの旧回答だけを除く。 */ (answer) =>
    answer.applicationCaseId !== applicationCaseId || answer.itemId !== itemId)
  return value.trim() ? [...remaining, { applicationCaseId, itemId, value }] : remaining
}
