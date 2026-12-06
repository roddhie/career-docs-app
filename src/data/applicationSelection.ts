/**
 * @file 選考記録のデータ構造と選考段階を定義し、企業別書類から応募案件を識別する。
 */
import type { ApplicationDocument } from '../types/documents'

export const selectionStages = [
  { value: 'unset', label: '未設定' },
  { value: 'preparing', label: '応募準備中' },
  { value: 'applied', label: '応募済み' },
  { value: 'screening', label: '書類選考' },
  { value: 'interview', label: '面談・面接' },
  { value: 'finalInterview', label: '最終面接' },
  { value: 'offer', label: '内定' },
  { value: 'rejected', label: '見送り' },
  { value: 'withdrawn', label: '辞退' },
] as const

export type SelectionStage = typeof selectionStages[number]['value']

export type SelectionQuestion = {
  id: string
  prompt: string
  answer: string
  reviewed: boolean
}

export type SelectionNote = {
  id: string
  date: string
  body: string
}

export type SelectionRecord = {
  schemaVersion: 1
  applicationCaseId: string
  stage: SelectionStage
  questions: SelectionQuestion[]
  notes: SelectionNote[]
}

export type LinkedApplication = ApplicationDocument & { applicationCaseId: string }

/** 値が選考記録のファイル名に使える形式の案件IDか確認する。 */
export function isApplicationCaseId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-z0-9-]{1,80}$/.test(value)
}

/** 案件IDを引き継ぎ、旧書類では書類IDと作成日時から毎回同じ案件IDを生成する。 */
export async function linkApplication(document: ApplicationDocument): Promise<LinkedApplication> {
  if (document.applicationCaseId) return { ...document, applicationCaseId: document.applicationCaseId }

  // 旧書類を変更せずに再び開いても、同じ選考記録を参照する。
  const legacyKey = new TextEncoder().encode(JSON.stringify([document.id, document.createdAt]))
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', legacyKey))
  const hash = Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return { ...document, applicationCaseId: `legacy-${hash}` }
}

/** 選考記録が未作成の案件を編集するための初期値を返す。 */
export function emptySelectionRecord(applicationCaseId: string): SelectionRecord {
  return { schemaVersion: 1, applicationCaseId, stage: 'unset', questions: [], notes: [] }
}
