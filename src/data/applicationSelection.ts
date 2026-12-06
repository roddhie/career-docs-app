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

export function isApplicationCaseId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-z0-9-]{1,80}$/.test(value)
}

export async function linkApplication(document: ApplicationDocument): Promise<LinkedApplication> {
  if (document.applicationCaseId) return { ...document, applicationCaseId: document.applicationCaseId }

  // 旧書類を変更せずに再び開いても、同じ選考記録を参照する。
  const legacyKey = new TextEncoder().encode(JSON.stringify([document.id, document.createdAt]))
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', legacyKey))
  const hash = Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return { ...document, applicationCaseId: `legacy-${hash}` }
}

export function emptySelectionRecord(applicationCaseId: string): SelectionRecord {
  return { schemaVersion: 1, applicationCaseId, stage: 'unset', questions: [], notes: [] }
}
