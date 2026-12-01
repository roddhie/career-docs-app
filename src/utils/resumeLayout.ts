import type { ResumeContent } from '../types/documents'

export const RESUME_HISTORY_INPUT_ROWS = 18
export const RESUME_HISTORY_PAGE_ROWS = [15, 6] as const
export const RESUME_QUALIFICATION_ROWS = 7

export const RESUME_TEXT_LIMITS = {
  motivation: { label: '志望動機', lines: 10 },
  personalRequests: { label: '本人希望', lines: 9 },
} as const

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

export function checkResumeLayout(resume: ResumeContent, preview: HTMLElement | null): string[] {
  const errors = (['motivation', 'personalRequests'] as const)
    .flatMap((field) => {
      const { label, lines } = RESUME_TEXT_LIMITS[field]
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
