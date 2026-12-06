import type { ApplicationDocument, CareerEntry, CareerSectionId, DocumentLayout } from '../types/documents'

export const defaultCareerSectionOrder: readonly CareerSectionId[] = ['summary', 'skills', 'careers', 'selfPromotion']

export function getCareerSectionOrder(layout: DocumentLayout, includeSelfPromotion = true) {
  const order = layout.careerSectionOrder ?? defaultCareerSectionOrder
  return includeSelfPromotion ? order : order.filter((section) => section !== 'selfPromotion')
}

export function keepCareerPageBreaks(layout: DocumentLayout, careers: readonly CareerEntry[]): DocumentLayout {
  const careerIds = new Set(careers.map(({ id }) => id))
  const projectIds = new Set(careers.flatMap(({ projects }) => projects.map(({ id }) => id)))
  return {
    ...layout,
    pageBreakBeforeCareerIds: layout.pageBreakBeforeCareerIds.filter((id) => careerIds.has(id)),
    pageBreakBeforeProjectIds: layout.pageBreakBeforeProjectIds.filter((id) => projectIds.has(id)),
  }
}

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

export function getResumeContent({ layout, resume }: Pick<ApplicationDocument, 'layout' | 'resume'>) {
  return {
    ...resume,
    blankLineBetweenEducationAndEmployment:
      layout.blankLineBetweenEducationAndEmployment ?? resume.blankLineBetweenEducationAndEmployment,
  }
}
