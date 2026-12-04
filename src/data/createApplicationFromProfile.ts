import type {
  ApplicationDocument,
  CareerEntry,
  PersonalProfile,
} from '../types/documents'

export function getProfileDocumentContent(
  profile: PersonalProfile,
  careers: CareerEntry[],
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
      summary: '',
      skills: [],
      careers,
      selfPromotion: '',
    },

    layout: {
      resumeTemplate: 'mhlw-a4',
      resumeTemplateVersion: 1,
      careerTemplate: 'standard-a4',
      careerTemplateVersion: 1,
      careerSectionOrder: [
        'summary',
        'skills',
        'careers',
        'selfPromotion',
      ],
      pageBreakBeforeSectionIds: [],
      pageBreakBeforeCareerIds: [],
      pageBreakBeforeProjectIds: [],
    },
  }
}

export function createApplicationFromProfile(
  profile: PersonalProfile,
  companyName: string,
  careers: CareerEntry[] = [],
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
    ...getProfileDocumentContent(structuredClone(profile), structuredClone(careers), now),
  }
}
