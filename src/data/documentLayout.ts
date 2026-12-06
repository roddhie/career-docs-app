import type { ApplicationDocument, CareerSectionId, DocumentLayout } from '../types/documents'

export const defaultCareerSectionOrder: readonly CareerSectionId[] = ['summary', 'skills', 'careers', 'selfPromotion']

export function createDocumentLayout(): DocumentLayout {
  return {
    resumeTemplate: 'mhlw-a4',
    resumeTemplateVersion: 1,
    careerTemplate: 'standard-a4',
    careerTemplateVersion: 1,
    careerSectionOrder: [...defaultCareerSectionOrder],
    pageBreakBeforeSectionIds: [],
    pageBreakBeforeCareerIds: [],
    pageBreakBeforeProjectIds: [],
  }
}

export function getResumeContent({ layout, resume }: ApplicationDocument) {
  return {
    ...resume,
    blankLineBetweenEducationAndEmployment:
      layout.blankLineBetweenEducationAndEmployment ?? resume.blankLineBetweenEducationAndEmployment,
  }
}
