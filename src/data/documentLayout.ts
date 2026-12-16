/** @file 帳票レイアウトの既定値と、表示や書類作成に使う設定の扱いを定義する。 */
import type { ApplicationDocument, CareerEntry, CareerHeaderPosition, CareerSectionId, DocumentLayout } from '../types/documents'

import { DEFAULT_RESUME_ROW_LIMITS } from '../utils/resumeLayout'

export const defaultCareerSectionOrder: readonly CareerSectionId[] = ['summary', 'skills', 'careers', 'selfPromotion']
const defaultCareerHeaderPosition: CareerHeaderPosition = 'beside'

/** 保存データや入力値が、職務経歴書の作成日と氏名に使える配置か確認する。 */
export function isCareerHeaderPosition(value: unknown): value is CareerHeaderPosition {
  return value === 'below' || value === 'beside'
}

/** 項目がない書類でも、設定画面とプレビューの両方でタイトルと同じ行に作成日・氏名を置く。 */
export function getCareerHeaderPosition(layout: DocumentLayout): CareerHeaderPosition {
  return layout.careerHeaderPosition ?? defaultCareerHeaderPosition
}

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

/** 新しい書類で使うレイアウトと、作成日・氏名の初期配置を作る。 */
export function createDocumentLayout(): DocumentLayout {
  return {
    resumeTemplate: 'mhlw-a4',
    resumeTemplateVersion: 1,
    resumeRowLimits: { ...DEFAULT_RESUME_ROW_LIMITS },
    careerTemplate: 'standard-a4',
    careerTemplateVersion: 1,
    careerHeaderPosition: defaultCareerHeaderPosition,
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
