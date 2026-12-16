/** @file 履歴書の最大行数と空行設定を、編集中の書類ごとに調整する。 */
import { useId } from 'react'
import Button from '@mui/material/Button'
import ToggleButton from '@mui/material/ToggleButton'
import type { DocumentLayout, ResumeRowLimits } from '../types/documents'
import { getResumeRowLimits, isResumeRowLimits, RESUME_ROW_LABELS } from '../utils/resumeLayout'

type Props = {
  layout: DocumentLayout
  blankLineEnabled: boolean
  disabled: boolean
  onChange: (update: (current: DocumentLayout) => DocumentLayout) => void
}

const fields = Object.keys(RESUME_ROW_LABELS) as (keyof ResumeRowLimits)[]

/** 他の項目の行数を踏まえ、2ページに収まる組み合わせだけを設定できるようにする。 */
export function ResumeLayoutEditor({ layout, blankLineEnabled, disabled, onChange }: Props) {
  const id = useId()
  const limits = getResumeRowLimits(layout)

  /** 最新の設定を基準に1行増減し、A4・2ページに収まる変更を反映する。 */
  function stepLimit(field: keyof ResumeRowLimits, step: -1 | 1) {
    onChange((current) => {
      const currentLimits = getResumeRowLimits(current)
      const next = { ...currentLimits, [field]: currentLimits[field] + step }
      return isResumeRowLimits(next) ? { ...current, resumeTemplateVersion: 2, resumeRowLimits: next } : current
    })
  }

  return (
    <fieldset disabled={disabled}>
      <legend>履歴書のレイアウト</legend>
      <h3>最大行数</h3>
      <p>A4・2ページの範囲で設定できます。行数を増やすには、必要に応じて他の項目の行数を減らしてください。</p>
      <p>学歴・職歴の行数は自動見出しを除き、学歴と職歴の間に入れる空行を含みます。志望動機と本人希望記入欄は改行・帳票幅での折り返しを含みます。</p>
      <div className="resume-layout-row-limits">
        {fields.map((field) => {
          const label = RESUME_ROW_LABELS[field]
          const count = limits[field]
          const labelId = `${id}-${field}`
          return (
            <div key={field} role="group" aria-labelledby={labelId}>
              <div id={labelId}>{label}</div>
              <div className="resume-layout-row-stepper">
                <Button
                  type="button"
                  variant="outlined"
                  aria-label={`${label}を1行減らす`}
                  disabled={disabled || count === 1}
                  onClick={() => stepLimit(field, -1)}
                >
                  −
                </Button>
                <output aria-label={`${label}の最大行数`}>{count}行</output>
                <Button
                  type="button"
                  variant="outlined"
                  aria-label={`${label}を1行増やす`}
                  disabled={disabled || !isResumeRowLimits({ ...limits, [field]: count + 1 })}
                  onClick={() => stepLimit(field, 1)}
                >
                  ＋
                </Button>
              </div>
            </div>
          )
        })}
      </div>
      <h3>学歴・職歴の空行</h3>
      <ToggleButton
        value="history-blank-line"
        selected={blankLineEnabled}
        size="small"
        color="primary"
        disabled={disabled}
        onChange={() => onChange((current) => ({ ...current, blankLineBetweenEducationAndEmployment: !blankLineEnabled }))}
      >
        学歴と職歴の間を1行空ける
      </ToggleButton>
      <p>設定行数を超えても入力内容は消えません。印刷前に赤枠の項目やプレビューのエラーを確認してください。</p>
    </fieldset>
  )
}
