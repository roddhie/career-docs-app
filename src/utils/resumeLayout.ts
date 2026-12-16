import type { DocumentLayout, ResumeContent, ResumeRowLimits } from '../types/documents'

/** 学歴・職歴には自動見出し2行を含めない。 */
export const DEFAULT_RESUME_ROW_LIMITS: Readonly<ResumeRowLimits> = {
  history: 18,
  qualifications: 7,
  motivation: 11,
  personalRequests: 10,
}

export const RESUME_ROW_LABELS: Record<keyof ResumeRowLimits, string> = {
  history: '学歴・職歴',
  qualifications: '免許・資格',
  motivation: '志望動機',
  personalRequests: '本人希望記入欄',
}

/** 10pt × 行高1.5 をmmに換算する（index.cssの帳票設定と同じ値）。 */
const TEXT_LINE_HEIGHT_MM = 15 * 25.4 / 72
const FIRST_PAGE_HISTORY_ROWS = 15
const TABLE_ROW_HEIGHT_MM = 7
const SECTION_GAP_MM = 5
// 258mmの本文領域から罫線・丸め誤差などの余裕3mmを差し引く。
const SECOND_PAGE_BUDGET_MM = 255

/** 旧設定の枠の高さに対応する新しい行数へ換算する。 */
function upgradeResumeRowLimits(limits: Readonly<ResumeRowLimits>): ResumeRowLimits {
  return { ...limits, motivation: limits.motivation + 1, personalRequests: limits.personalRequests + 1 }
}

export function getResumeRowLimits(layout: Pick<DocumentLayout, 'resumeRowLimits' | 'resumeTemplateVersion'>): Readonly<ResumeRowLimits> {
  if (!layout.resumeRowLimits) return DEFAULT_RESUME_ROW_LIMITS
  return layout.resumeTemplateVersion === 1 ? upgradeResumeRowLimits(layout.resumeRowLimits) : layout.resumeRowLimits
}

/** 自動見出し2行と従来の予備空行1行を加えて2ページに配分する。 */
export function getResumeHistoryPageRows(history: number): [number, number] {
  const total = history + 3
  const firstPage = Math.min(FIRST_PAGE_HISTORY_ROWS, total)
  return [firstPage, total - firstPage]
}

/** 既定の欄の高さを維持しながら、設定行数に応じて複数行欄の高さを計算する。 */
export function getResumeTextBoxHeight(field: 'motivation' | 'personalRequests', lines: number): number {
  const defaultHeight = field === 'motivation' ? 68 : 63
  return defaultHeight + (lines - DEFAULT_RESUME_ROW_LIMITS[field]) * TEXT_LINE_HEIGHT_MM
}

/** 2ページ目の表（見出し込み）・本文欄・余白に必要な高さを見積もる。 */
export function getResumeSecondPageHeight(limits: Readonly<ResumeRowLimits>): number {
  const [, continuationRows] = getResumeHistoryPageRows(limits.history)
  const historyHeight = continuationRows > 0 ? (continuationRows + 1) * TABLE_ROW_HEIGHT_MM + SECTION_GAP_MM : 0
  return historyHeight + (limits.qualifications + 1) * TABLE_ROW_HEIGHT_MM
    + getResumeTextBoxHeight('motivation', limits.motivation)
    + getResumeTextBoxHeight('personalRequests', limits.personalRequests)
    + 2 * SECTION_GAP_MM
}

/** 正整数かつ既存のA4 2ページの高さに収まる設定だけを許可する。 */
export function isResumeRowLimits(value: unknown, version: DocumentLayout['resumeTemplateVersion'] = 2): value is ResumeRowLimits {
  if (typeof value !== 'object' || value === null) return false
  const limits = value as ResumeRowLimits
  const hasValidCounts = (Object.keys(DEFAULT_RESUME_ROW_LIMITS) as (keyof ResumeRowLimits)[])
    .every((key) => Number.isSafeInteger(limits[key]) && limits[key] >= 1)
  return hasValidCounts && getResumeSecondPageHeight(version === 1 ? upgradeResumeRowLimits(limits) : limits) <= SECOND_PAGE_BUDGET_MM
}

/** 帳票と同じ幅・フォントで改行と自動折り返しを含む行数を測定する。 */
export function countResumeTextLines(value: string): number {
  if (!value) return 0

  const measure = document.createElement('div')
  measure.className = 'resume-text-content resume-text-measure'
  measure.setAttribute('aria-hidden', 'true')
  // 改行で終わる場合も、入力欄に現れる最後の空行を数える。
  measure.textContent = value.endsWith('\n') ? `${value}\u200b` : value
  document.body.append(measure)
  try {
    const lineHeight = Number.parseFloat(getComputedStyle(measure).lineHeight)
    return Math.round(measure.getBoundingClientRect().height / lineHeight)
  } finally {
    measure.remove()
  }
}

/** 実際の帳票の高さと複数行欄の行数を印刷前に確認する。 */
export function checkResumeLayout(resume: ResumeContent, layout: DocumentLayout, preview: HTMLElement | null): string[] {
  const limits = getResumeRowLimits(layout)
  const errors = (['motivation', 'personalRequests'] as const)
    .flatMap((field) => {
      const label = RESUME_ROW_LABELS[field]
      const lines = limits[field]
      return countResumeTextLines(resume[field]) > lines
        ? [`${label}は改行と折り返しを含めて${lines}行以内にしてください。`]
        : []
    })

  const pageOverflows = Array.from(preview?.querySelectorAll('.resume-page-body') ?? []).some((page) => {
    const end = page.lastElementChild?.getBoundingClientRect().bottom ?? 0
    return end > page.getBoundingClientRect().bottom + 1
  })
  if (errors.length === 0 && pageOverflows) {
    errors.push('履歴書の内容がページの高さを超えています。住所や学歴・職歴、免許・資格の長い記述を調整してください。')
  }
  return errors
}
