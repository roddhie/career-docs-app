/** @file 履歴書の最大行数と空行設定を、編集中の書類ごとに調整する。 */
import { useId } from 'react'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import type { DocumentLayout, ResumeRowLimits } from '../types/documents'
import { getResumeRowLimits, getResumeRowMaximum, isResumeRowLimits, RESUME_ROW_LABELS } from '../utils/resumeLayout'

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

  /** 現在の設定を基準に1項目を変更し、無効な行数の組み合わせは保存しない。 */
  function changeLimit(field: keyof ResumeRowLimits, value: number) {
    onChange((current) => {
      const next = { ...getResumeRowLimits(current), [field]: value }
      return isResumeRowLimits(next) ? { ...current, resumeRowLimits: next } : current
    })
  }

  return (
    <fieldset disabled={disabled}>
      <legend>履歴書のレイアウト</legend>
      <h3>最大行数</h3>
      <p>A4・2ページの範囲で設定できます。行数を増やすには、必要に応じて他の項目の行数を減らしてください。</p>
      <p>学歴・職歴の行数は自動見出しを除き、学歴と職歴の間に入れる空行を含みます。志望動機と本人希望記入欄は改行・帳票幅での折り返しを含みます。</p>
      <div className="resume-layout-row-limits">
        {fields.map((field) => (
          <TextField
            key={field}
            id={`${id}-${field}`}
            select
            size="small"
            label={RESUME_ROW_LABELS[field]}
            value={limits[field]}
            disabled={disabled}
            onChange={(event) => changeLimit(field, Number(event.target.value))}
          >
            {Array.from({ length: getResumeRowMaximum(limits, field) }, (_, index) => (
              <MenuItem key={index + 1} value={index + 1}>{index + 1}行</MenuItem>
            ))}
          </TextField>
        ))}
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
