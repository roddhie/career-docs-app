import type {
  ApplicationDocument,
  DocumentLayout,
  PersonalProfile,
  ProfileCareerHistory,
} from '../types/documents'
import { createDocumentLayout, keepCareerPageBreaks } from './documentLayout'

export function getProfileDocumentContent(
  profile: PersonalProfile,
  careerHistory: ProfileCareerHistory,
  layout: DocumentLayout,
  now = new Date(),
): Pick<ApplicationDocument, 'profile' | 'documentDate' | 'resume' | 'careerHistory' | 'layout'> {
  const documentDate = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-')

  return {
    documentDate,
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

export function createApplicationFromProfile(
  profile: PersonalProfile,
  companyName: string,
  careerHistory: ProfileCareerHistory = { summary: '', skills: [], careers: [] },
  layout: DocumentLayout = createDocumentLayout(),
): ApplicationDocument {
  const now = new Date()
  const timestamp = now.toISOString()
  return {
    schemaVersion: 1,
    id: crypto.randomUUID(),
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
