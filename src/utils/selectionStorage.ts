import { emptySelectionRecord, isApplicationCaseId, selectionStages, type SelectionRecord } from '../data/applicationSelection'
import { findFile, writeJson } from './jsonFiles'
import { hasStrings, isArrayOf, isObject } from './validateApplication'

const selectionDirectory = 'selection-records'

function recordFileName(applicationCaseId: string) {
  if (!isApplicationCaseId(applicationCaseId)) throw new Error('応募案件IDが正しくありません。')
  return `${applicationCaseId}.json`
}

function isSelectionRecord(value: unknown, applicationCaseId: string): value is SelectionRecord {
  return isObject(value) && value.schemaVersion === 1 && value.applicationCaseId === applicationCaseId &&
    selectionStages.some((stage) => stage.value === value.stage) &&
    isArrayOf(value.questions, (question) => isObject(question) &&
      hasStrings(question, ['id', 'prompt', 'answer']) && typeof question.reviewed === 'boolean') &&
    isArrayOf(value.notes, (note) => isObject(note) && hasStrings(note, ['id', 'date', 'body']))
}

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

export async function writeSelectionRecord(directory: FileSystemDirectoryHandle, record: SelectionRecord) {
  const fileName = recordFileName(record.applicationCaseId)
  const records = await directory.getDirectoryHandle(selectionDirectory, { create: true })
  const handle = await records.getFileHandle(fileName, { create: true })
  await writeJson(handle, record)
}
