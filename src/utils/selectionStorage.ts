/**
 * @file 作業フォルダのselection-recordsに応募案件ごとの選考記録を保存し、検証して読み込む。
 */
import { emptySelectionRecord, isApplicationCaseId, selectionStages, type SelectionRecord } from '../data/applicationSelection'
import { findFile, writeJson } from './jsonFiles'
import { hasStrings, isArrayOf, isObject } from './validateApplication'

const selectionDirectory = 'selection-records'

/** 案件IDを検証してから、選考記録のJSONファイル名を組み立てる。 */
function recordFileName(applicationCaseId: string) {
  if (!isApplicationCaseId(applicationCaseId)) throw new Error('応募案件IDが正しくありません。')
  return `${applicationCaseId}.json`
}

/** 記録の形式と、読み込もうとしている応募案件との一致を確認する。 */
function isSelectionRecord(value: unknown, applicationCaseId: string): value is SelectionRecord {
  return isObject(value) && value.schemaVersion === 1 && value.applicationCaseId === applicationCaseId &&
    selectionStages.some((stage) => stage.value === value.stage) &&
    isArrayOf(value.questions, (question) => isObject(question) &&
      hasStrings(question, ['id', 'prompt', 'answer']) && typeof question.reviewed === 'boolean') &&
    isArrayOf(value.notes, (note) => isObject(note) && hasStrings(note, ['id', 'date', 'body']))
}

/** 案件の記録を読み込み、保存済みの記録がまだなければ空の記録を返す。 */
export async function readSelectionRecord(directory: FileSystemDirectoryHandle, applicationCaseId: string) {
  const fileName = recordFileName(applicationCaseId)
  let records: FileSystemDirectoryHandle
  try {
    records = await directory.getDirectoryHandle(selectionDirectory)
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotFoundError') return emptySelectionRecord(applicationCaseId)
    throw error
  }
  const handle = await findFile(records, fileName)
  if (!handle) return emptySelectionRecord(applicationCaseId)

  const file = await handle.getFile()
  const record: unknown = JSON.parse(await file.text())
  if (!isSelectionRecord(record, applicationCaseId)) {
    throw new Error('選考記録の形式または応募案件IDが正しくありません。')
  }
  return record
}

/** 選考記録のフォルダを必要に応じて作り、該当する案件のJSONへ保存する。 */
export async function writeSelectionRecord(directory: FileSystemDirectoryHandle, record: SelectionRecord) {
  const fileName = recordFileName(record.applicationCaseId)
  const records = await directory.getDirectoryHandle(selectionDirectory, { create: true })
  const handle = await records.getFileHandle(fileName, { create: true })
  await writeJson(handle, record)
}
