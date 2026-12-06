import type {
  ApplicationDocument,
  PersonalProfile,
  ProfileCareerHistory,
} from '../types/documents'
import { createDocumentLayout } from './documentLayout'

export function getProfileDocumentContent(
  profile: PersonalProfile,
  careerHistory: ProfileCareerHistory,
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

    layout: createDocumentLayout(),
  }
}

export function createApplicationFromProfile(
  profile: PersonalProfile,
  companyName: string,
  careerHistory: ProfileCareerHistory = { summary: '', skills: [], careers: [] },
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
    ...getProfileDocumentContent(structuredClone(profile), structuredClone(careerHistory), now),
  }
}
