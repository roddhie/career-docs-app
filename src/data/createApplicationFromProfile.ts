/**
 * @file 共通プロフィールを帳票表示用のデータに整形し、企業別書類の初期値を作る。
 */
import type {
  ApplicationDocument,
  DocumentLayout,
  PersonalProfile,
  ProfileCareerHistory,
} from '../types/documents'
import { createDocumentLayout, keepCareerPageBreaks } from './documentLayout'
import type { LinkedApplication } from './applicationSelection'
import { formatLocalDate } from '../utils/localDate'

/** 帳票の日付と、共通プロフィールにない書類固有項目の初期値を補う。 */
export function getProfileDocumentContent(
  profile: PersonalProfile,
  careerHistory: ProfileCareerHistory,
  layout: DocumentLayout,
  now = new Date(),
): Pick<ApplicationDocument, 'profile' | 'documentDate' | 'resume' | 'careerHistory' | 'layout'> {
  return {
    documentDate: formatLocalDate(now),
    profile,

    resume: {
      motivation: '',
      personalRequests: '',
    },

    careerHistory: {
      ...careerHistory,
      selfPromotion: '',
    },

    layout,
  }
}

/** 共通プロフィールから独立した書類を作り、書類IDと新しい応募案件IDを発行する。 */
export function createApplicationFromProfile(
  profile: PersonalProfile,
  companyName: string,
  careerHistory: ProfileCareerHistory = { summary: '', skills: [], careers: [] },
  layout: DocumentLayout = createDocumentLayout(),
): LinkedApplication {
  const now = new Date()
  const timestamp = now.toISOString()
  return {
    schemaVersion: 1,
    id: crypto.randomUUID(),
    applicationCaseId: crypto.randomUUID(),
    companyName,
    jobTitle: '',
    createdAt: timestamp,
    updatedAt: timestamp,
    status: 'draft',
    // 経歴のIDは同じまま複製し、掲載した職歴・案件の改ページだけを引き継ぐ。
    ...getProfileDocumentContent(
      structuredClone(profile),
      structuredClone(careerHistory),
      structuredClone(keepCareerPageBreaks(layout, careerHistory.careers)),
      now,
    ),
  }
}
