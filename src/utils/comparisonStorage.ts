/**
 * @file 応募先比較のJSONを作業フォルダで読み書きし、案件別の選考段階を既存の選考記録から取得する。
 */
import { comparisonAnswerKey, emptyComparison, type ApplicationComparison, type ComparisonCase } from '../data/applicationComparison'
import { isApplicationCaseId, type SelectionStage } from '../data/applicationSelection'
import { findFile, writeJson } from './jsonFiles'
import { readSelectionRecord } from './selectionStorage'
import { isObject } from './validateApplication'

const comparisonFileName = 'comparison.json'

export type ComparisonStage = SelectionStage | 'unavailable'

/** 比較項目のIDと、各案件・項目の回答の対応が一意な保存形式か確認する。 */
function isApplicationComparison(value: unknown): value is ApplicationComparison {
  if (!isObject(value) || value.schemaVersion !== 1 || !Array.isArray(value.items) || !Array.isArray(value.answers)) return false

  const itemIds = new Set<string>()
  for (const item of value.items) {
    if (!isObject(item) || typeof item.id !== 'string' || !item.id || typeof item.name !== 'string' || itemIds.has(item.id)) return false
    itemIds.add(item.id)
  }

  const answerKeys = new Set<string>()
  for (const answer of value.answers) {
    if (!isObject(answer) || !isApplicationCaseId(answer.applicationCaseId) || typeof answer.itemId !== 'string' ||
      !itemIds.has(answer.itemId) || typeof answer.value !== 'string') return false
    const key = comparisonAnswerKey(answer.applicationCaseId, answer.itemId)
    if (answerKeys.has(key)) return false
    answerKeys.add(key)
  }
  return true
}

/** 保存済みの比較データを検証して読み込み、ファイルがないときは初期値を返す。 */
export async function readApplicationComparison(directory: FileSystemDirectoryHandle) {
  const handle = await findFile(directory, comparisonFileName)
  if (!handle) return emptyComparison()

  const file = await handle.getFile()
  const data: unknown = JSON.parse(await file.text())
  if (!isApplicationComparison(data)) throw new Error('応募先比較の保存データの形式が正しくありません。')
  return data
}

/** 比較項目の順序と空欄以外の回答を、書類や選考記録とは別のファイルに保存する。 */
export async function writeApplicationComparison(directory: FileSystemDirectoryHandle, data: ApplicationComparison) {
  const handle = await directory.getFileHandle(comparisonFileName, { create: true })
  const answers = data.answers.filter(/** 入力された回答だけを保存対象にする。 */ (answer) => answer.value.trim())
  await writeJson(handle, { ...data, answers })
}

/** 既存の選考記録を案件ごとに読み込み、段階をIDで引けるようにする。 */
export async function readComparisonStages(directory: FileSystemDirectoryHandle, cases: readonly ComparisonCase[]) {
  const entries = await Promise.all(cases.map(
    /** 1件の読込失敗をその案件の表示だけに反映する。 */
    async ({ applicationCaseId }): Promise<[string, ComparisonStage]> => {
      try {
        const { stage } = await readSelectionRecord(directory, applicationCaseId)
        return [applicationCaseId, stage]
      } catch {
        return [applicationCaseId, 'unavailable']
      }
    },
  ))
  return new Map(entries)
}
